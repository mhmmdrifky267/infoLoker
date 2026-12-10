"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { recordSupabaseAudit } from "@/lib/security/supabase-audit-sink";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const PAGE = "/admin/verifikasi";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const adminUserId = claimsData?.claims?.sub;

  if (claimsError || typeof adminUserId !== "string") {
    redirect("/masuk");
  }

  const { data: admin, error } = await supabase
    .from("app_admins")
    .select("user_id")
    .eq("user_id", adminUserId)
    .maybeSingle();

  if (error) {
    throw new Error("Status administrator gagal dimuat.");
  }
  if (!admin) {
    redirect("/");
  }

  return { supabase, adminUserId };
}

export async function reviewCompanyDocument(formData: FormData): Promise<void> {
  const { supabase, adminUserId } = await requireAdmin();
  const documentId = text(formData, "documentId");
  const decision = text(formData, "decision");
  const note = text(formData, "note").slice(0, 1000);

  if (!/^[0-9a-f-]{36}$/i.test(documentId)) {
    redirect(`${PAGE}?error=invalid-document`);
  }
  if (decision !== "APPROVED" && decision !== "REJECTED") {
    redirect(`${PAGE}?error=invalid-decision`);
  }

  const { error } = await supabase.rpc("review_company_verification", {
    document_id: documentId,
    decision,
    note: note || null,
  });

  if (error) {
    if (error.code === "P0002") {
      redirect(`${PAGE}?error=document-not-found`);
    }
    redirect(`${PAGE}?error=review-failed`);
  }

  const requestHeaders = await headers();
  try {
    await recordSupabaseAudit(supabase, {
      actorUserId: adminUserId,
      action: "VERIFY_COMPANY",
      targetType: "company_verification_document",
      targetId: documentId,
      ip: requestHeaders.get("x-real-ip") ?? "unknown",
      userAgent: requestHeaders.get("user-agent") ?? "",
    });
  } catch {
    redirect(`${PAGE}?error=audit-failed`);
  }

  redirect(`${PAGE}?reviewed=1`);
}
