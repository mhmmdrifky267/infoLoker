"use server";

import { createHash, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CV_MAX_BYTES, CV_MAX_FILES } from "@/types/applicant";
import { encryptPii, loadPiiKey } from "@/lib/security/pii-crypto";
import { recordSupabaseAudit } from "@/lib/security/supabase-audit-sink";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { validateCvPdf } from "@/lib/security/pdf-validator";

const CV_PAGE = "/dashboard/pelamar/cv";

function readText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

async function getApplicantId() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (error || typeof userId !== "string") {
    redirect("/masuk");
  }

  return { supabase, userId };
}

async function auditRequestHeaders() {
  const requestHeaders = await headers();
  return {
    ip: requestHeaders.get("x-real-ip") ?? "unknown",
    userAgent: requestHeaders.get("user-agent") ?? "",
  };
}

export async function uploadCv(formData: FormData): Promise<void> {
  const { supabase, userId } = await getApplicantId();
  const formFile = formData.get("cv");

  if (!(formFile instanceof File) || formFile.size === 0) {
    redirect(`${CV_PAGE}?error=invalid-file`);
  }
  if (formFile.size > CV_MAX_BYTES) {
    redirect(`${CV_PAGE}?error=too-large`);
  }

  let piiKey: Buffer;
  try {
    piiKey = loadPiiKey();
  } catch {
    redirect(`${CV_PAGE}?error=security-config`);
  }

  const originalFilename = formFile.name.replace(/[\\/]/g, "_").slice(0, 200);
  const bytes = Buffer.from(await formFile.arrayBuffer());
  const validation = validateCvPdf({
    filename: originalFilename,
    mimeType: formFile.type,
    bytes,
  });

  if (!validation.ok) {
    redirect(`${CV_PAGE}?error=invalid-file`);
  }

  const { count, error: countError } = await supabase
    .from("cv_documents")
    .select("id", { count: "exact", head: true })
    .eq("applicant_id", userId);

  if (countError) {
    redirect(`${CV_PAGE}?error=storage-not-ready`);
  }
  if ((count ?? 0) >= CV_MAX_FILES) {
    redirect(`${CV_PAGE}?error=limit-reached`);
  }

  const id = randomUUID();
  const storageKey = `${userId}/${id}.pdf`;
  const filenameEncrypted = encryptPii(originalFilename, piiKey, userId);
  const checksum = createHash("sha256").update(bytes).digest("hex");
  const { error: insertError } = await supabase.from("cv_documents").insert({
    id,
    applicant_id: userId,
    storage_key: storageKey,
    original_filename_encrypted: filenameEncrypted,
    mime_type: "application/pdf",
    file_size: bytes.byteLength,
    checksum_sha256: checksum,
    virus_scan_status: "PENDING_SCAN",
  });

  if (insertError) {
    if (insertError.message.includes("CV_DOCUMENT_LIMIT_REACHED")) {
      redirect(`${CV_PAGE}?error=limit-reached`);
    }
    redirect(`${CV_PAGE}?error=storage-not-ready`);
  }

  const { error: uploadError } = await supabase.storage
    .from("cv-vault")
    .upload(storageKey, bytes, {
      contentType: "application/pdf",
      cacheControl: "0",
      upsert: false,
    });

  if (uploadError) {
    const { error: cleanupError } = await supabase
      .from("cv_documents")
      .delete()
      .eq("id", id)
      .eq("applicant_id", userId);
    if (cleanupError) {
      throw new Error("Unggahan CV gagal dan metadata karantina perlu dibersihkan.");
    }
    redirect(`${CV_PAGE}?error=upload-failed`);
  }

  const requestInfo = await auditRequestHeaders();
  try {
    await recordSupabaseAudit(supabase, {
      actorUserId: userId,
      action: "UPLOAD_CV",
      targetType: "cv_document",
      targetId: id,
      ...requestInfo,
    });
  } catch {
    redirect(`${CV_PAGE}?error=upload-audit-failed`);
  }

  redirect(`${CV_PAGE}?uploaded=1`);
}

export async function deleteCv(formData: FormData): Promise<void> {
  const { supabase, userId } = await getApplicantId();
  const id = readText(formData, "id");

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    redirect(`${CV_PAGE}?error=not-found`);
  }

  const { data: document, error: lookupError } = await supabase
    .from("cv_documents")
    .select("id, storage_key")
    .eq("id", id)
    .eq("applicant_id", userId)
    .maybeSingle();

  if (lookupError || !document) {
    redirect(`${CV_PAGE}?error=not-found`);
  }

  const { error: storageError } = await supabase.storage
    .from("cv-vault")
    .remove([document.storage_key]);

  if (storageError) {
    redirect(`${CV_PAGE}?error=delete-failed`);
  }

  const { error: deleteError } = await supabase
    .from("cv_documents")
    .delete()
    .eq("id", id)
    .eq("applicant_id", userId);

  if (deleteError) {
    throw new Error("File CV sudah dihapus dari storage, tetapi metadata belum terhapus.");
  }

  const requestInfo = await auditRequestHeaders();
  try {
    await recordSupabaseAudit(supabase, {
      actorUserId: userId,
      action: "DELETE_CV",
      targetType: "cv_document",
      targetId: id,
      ...requestInfo,
    });
  } catch {
    redirect(`${CV_PAGE}?error=delete-audit-failed`);
  }

  redirect(`${CV_PAGE}?deleted=1`);
}
