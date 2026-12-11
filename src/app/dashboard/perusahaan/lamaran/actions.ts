"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { recordSupabaseAudit } from "@/lib/security/supabase-audit-sink";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const PAGE = "/dashboard/perusahaan/lamaran";
const ALLOWED = new Set(["VIEWED", "SHORTLISTED", "INTERVIEW", "OFFERED", "REJECTED"]);

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function updateApplicationStatus(formData: FormData): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const ownerUserId = claimsData?.claims?.sub;

  if (claimsError || typeof ownerUserId !== "string") {
    redirect("/masuk");
  }

  const applicationId = text(formData, "applicationId");
  const nextStatus = text(formData, "status");
  if (!/^[0-9a-f-]{36}$/i.test(applicationId) || !ALLOWED.has(nextStatus)) {
    redirect(`${PAGE}?error=invalid-status`);
  }

  const { error } = await supabase.rpc("update_application_status", {
    application_id: applicationId,
    next_status: nextStatus,
  });

  if (error) {
    if (error.code === "P0002") {
      redirect(`${PAGE}?error=not-found`);
    }
    if (error.code === "42501") {
      redirect(`${PAGE}?error=access-denied`);
    }
    redirect(`${PAGE}?error=update-failed`);
  }

  const requestHeaders = await headers();
  await recordSupabaseAudit(supabase, {
    actorUserId: ownerUserId,
    action: "VIEW_CV",
    targetType: "application",
    targetId: applicationId,
    ip: requestHeaders.get("x-real-ip") ?? "unknown",
    userAgent: requestHeaders.get("user-agent") ?? "",
  });

  redirect(`${PAGE}?updated=1`);
}
