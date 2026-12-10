"use server";

import { createHash, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { encryptPii, loadPiiKey } from "@/lib/security/pii-crypto";
import { validateCvPdf } from "@/lib/security/pdf-validator";
import { recordSupabaseAudit } from "@/lib/security/supabase-audit-sink";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const PAGE = "/dashboard/perusahaan/verifikasi";
const TYPES = new Set(["NIB", "NPWP", "AKTA", "DOMISILI", "OTHER"]);
const MAX_BYTES = 5 * 1024 * 1024;

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

async function getOwnerCompany() {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const ownerUserId = claimsData?.claims?.sub;

  if (claimsError || typeof ownerUserId !== "string") {
    redirect("/masuk");
  }

  const { data: company, error } = await supabase
    .from("companies")
    .select("id")
    .eq("owner_user_id", ownerUserId)
    .maybeSingle();

  if (error) {
    throw new Error("Profil perusahaan gagal dimuat.");
  }
  if (!company) {
    redirect("/perusahaan/daftar");
  }

  return { supabase, ownerUserId, companyId: company.id };
}

export async function uploadCompanyDocument(formData: FormData): Promise<void> {
  const { supabase, ownerUserId, companyId } = await getOwnerCompany();
  const documentType = text(formData, "documentType");
  const file = formData.get("document");

  if (!TYPES.has(documentType) || !(file instanceof File) || file.size === 0) {
    redirect(`${PAGE}?error=invalid-input`);
  }
  if (file.size > MAX_BYTES) {
    redirect(`${PAGE}?error=too-large`);
  }

  let piiKey: Buffer;
  try {
    piiKey = loadPiiKey();
  } catch {
    redirect(`${PAGE}?error=security-config`);
  }

  const originalFilename = file.name.replace(/[\\/]/g, "_").slice(0, 200);
  const bytes = Buffer.from(await file.arrayBuffer());
  const validation = validateCvPdf({
    filename: originalFilename,
    mimeType: file.type,
    bytes,
  });

  if (!validation.ok) {
    redirect(`${PAGE}?error=invalid-pdf`);
  }

  const id = randomUUID();
  const storageKey = `${companyId}/${id}.pdf`;
  const checksum = createHash("sha256").update(bytes).digest("hex");
  const filenameEncrypted = encryptPii(originalFilename, piiKey, ownerUserId);

  const { error: insertError } = await supabase
    .from("company_verification_documents")
    .insert({
      id,
      company_id: companyId,
      document_type: documentType,
      storage_key: storageKey,
      original_filename_encrypted: filenameEncrypted,
      mime_type: "application/pdf",
      file_size: bytes.byteLength,
      checksum_sha256: checksum,
      review_status: "PENDING",
      reviewed_at: null,
    });

  if (insertError) {
    if (insertError.code === "42P01") {
      redirect(`${PAGE}?error=migration-required`);
    }
    redirect(`${PAGE}?error=submit-failed`);
  }

  const { error: uploadError } = await supabase.storage
    .from("company-verification")
    .upload(storageKey, bytes, {
      contentType: "application/pdf",
      cacheControl: "0",
      upsert: false,
    });

  if (uploadError) {
    await supabase
      .from("company_verification_documents")
      .delete()
      .eq("id", id)
      .eq("company_id", companyId);
    redirect(`${PAGE}?error=upload-failed`);
  }

  const requestHeaders = await headers();
  try {
    await recordSupabaseAudit(supabase, {
      actorUserId: ownerUserId,
      action: "UPLOAD_COMPANY_DOCUMENT",
      targetType: "company_verification_document",
      targetId: id,
      ip: requestHeaders.get("x-real-ip") ?? "unknown",
      userAgent: requestHeaders.get("user-agent") ?? "",
    });
  } catch {
    redirect(`${PAGE}?error=audit-failed`);
  }

  redirect(`${PAGE}?uploaded=1`);
}

export async function deleteCompanyDocument(formData: FormData): Promise<void> {
  const { supabase, ownerUserId, companyId } = await getOwnerCompany();
  const id = text(formData, "id");

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    redirect(`${PAGE}?error=invalid-input`);
  }

  const { data: document, error } = await supabase
    .from("company_verification_documents")
    .select("id, storage_key")
    .eq("id", id)
    .eq("company_id", companyId)
    .eq("review_status", "PENDING")
    .maybeSingle();

  if (error || !document) {
    redirect(`${PAGE}?error=not-found`);
  }

  const { error: storageError } = await supabase.storage
    .from("company-verification")
    .remove([document.storage_key]);

  if (storageError) {
    redirect(`${PAGE}?error=delete-failed`);
  }

  const { error: deleteError } = await supabase
    .from("company_verification_documents")
    .delete()
    .eq("id", id)
    .eq("company_id", companyId)
    .eq("review_status", "PENDING");

  if (deleteError) {
    throw new Error("Dokumen sudah dihapus dari storage, tetapi metadata belum terhapus.");
  }

  const requestHeaders = await headers();
  try {
    await recordSupabaseAudit(supabase, {
      actorUserId: ownerUserId,
      action: "DELETE_COMPANY_DOCUMENT",
      targetType: "company_verification_document",
      targetId: id,
      ip: requestHeaders.get("x-real-ip") ?? "unknown",
      userAgent: requestHeaders.get("user-agent") ?? "",
    });
  } catch {
    redirect(`${PAGE}?error=audit-failed`);
  }

  redirect(`${PAGE}?deleted=1`);
}
