import { createSupabaseServerClient } from "@/lib/supabase/server";
import { decryptPii, loadPiiKey } from "@/lib/security/pii-crypto";
import { recordSupabaseAudit } from "@/lib/security/supabase-audit-sink";

function jsonError(message: string, status: number): Response {
  return Response.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function contentDisposition(filename: string): string {
  const asciiFallback = filename
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/["\\;]/g, "_")
    .slice(0, 150) || "cv.pdf";

  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return jsonError("Dokumen tidak ditemukan.", 404);
  }

  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || typeof userId !== "string") {
    return jsonError("Autentikasi diperlukan.", 401);
  }

  const applicationId = new URL(request.url).searchParams.get("applicationId");
  let ownerOnly = true;
  if (applicationId) {
    if (!/^[0-9a-f-]{36}$/i.test(applicationId)) {
      return jsonError("Lamaran tidak valid.", 404);
    }

    const { data: application, error: applicationError } = await supabase
      .from("applications")
      .select("id, company_id, cv_document_id")
      .eq("id", applicationId)
      .eq("cv_document_id", id)
      .maybeSingle();

    if (applicationError) {
      return jsonError("Lamaran gagal dimuat.", 500);
    }
    if (!application?.company_id) {
      return jsonError("Lamaran bukan milik perusahaan terverifikasi.", 403);
    }

    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("owner_user_id, verification_tier")
      .eq("id", application.company_id)
      .maybeSingle();

    if (
      companyError ||
      !company ||
      company.owner_user_id !== userId ||
      !company.verification_tier.startsWith("VERIFIED_")
    ) {
      return jsonError("Akses CV perusahaan tidak diizinkan.", 403);
    }
    ownerOnly = false;
  }

  const { data: document, error: lookupError } = await supabase
    .from("cv_documents")
    .select("id, storage_key, original_filename_encrypted, virus_scan_status")
    .eq("id", id)
    .eq("applicant_id", userId)
    .maybeSingle();

  if (lookupError) {
    return jsonError("Dokumen CV gagal dimuat.", 500);
  }
  if (!document) {
    return jsonError("Dokumen tidak ditemukan.", 404);
  }
  if (document.virus_scan_status !== "CLEAN") {
    return jsonError("Dokumen belum lolos pemindaian keamanan.", 409);
  }

  const { data: file, error: downloadError } = await supabase.storage
    .from("cv-vault")
    .download(document.storage_key);

  if (downloadError || !file) {
    return jsonError("File CV gagal diunduh.", 404);
  }

  const requestInfo = {
    ip: request.headers.get("x-real-ip") ?? "unknown",
    userAgent: request.headers.get("user-agent") ?? "",
  };
  try {
    await recordSupabaseAudit(supabase, {
      actorUserId: userId,
      action: ownerOnly ? "DOWNLOAD_CV" : "VIEW_CV",
      targetType: "cv_document",
      targetId: id,
      ...requestInfo,
    });
  } catch {
    return jsonError("Akses CV tidak dapat dicatat.", 500);
  }

  let filename = "cv.pdf";
  if (ownerOnly) {
    filename = decryptPii(
      document.original_filename_encrypted,
      loadPiiKey(),
      userId,
    );
  }
  const content = new Uint8Array(await file.arrayBuffer());

  return new Response(content, {
    status: 200,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "Content-Disposition": contentDisposition(filename),
      "Content-Length": String(content.byteLength),
      "Content-Type": "application/pdf",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
