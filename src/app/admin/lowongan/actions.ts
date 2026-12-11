"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { recordSupabaseAudit } from "@/lib/security/supabase-audit-sink";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const PAGE = "/admin/lowongan";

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

export async function reviewJobModeration(formData: FormData): Promise<void> {
  const { supabase, adminUserId } = await requireAdmin();
  const jobId = text(formData, "jobId");
  const decision = text(formData, "decision");
  const note = text(formData, "note").slice(0, 1000);

  if (!/^[0-9a-f-]{36}$/i.test(jobId)) {
    redirect(`${PAGE}?error=invalid-job`);
  }
  if (decision !== "APPROVED" && decision !== "REJECTED") {
    redirect(`${PAGE}?error=invalid-decision`);
  }
  if (decision === "REJECTED" && !note) {
    redirect(`${PAGE}?error=missing-note`);
  }

  const { error } = await supabase.rpc("review_job_moderation", {
    job_id: jobId,
    decision,
    note: note || null,
  });

  if (error) {
    if (error.code === "P0002") {
      redirect(`${PAGE}?error=job-not-found`);
    }
    if (error.code === "22023") {
      redirect(`${PAGE}?error=invalid-decision`);
    }
    redirect(`${PAGE}?error=review-failed`);
  }

  const requestHeaders = await headers();
  try {
    await recordSupabaseAudit(supabase, {
      actorUserId: adminUserId,
      action: "MODERATE_JOB",
      targetType: "job",
      targetId: jobId,
      ip: requestHeaders.get("x-real-ip") ?? "unknown",
      userAgent: requestHeaders.get("user-agent") ?? "",
    });
  } catch {
    redirect(`${PAGE}?error=audit-failed`);
  }

  redirect(`${PAGE}?reviewed=1`);
}
