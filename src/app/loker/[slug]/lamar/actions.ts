"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { dummyJobs } from "@/lib/data/dummy-jobs";
import { validateApplicationInput } from "@/lib/security/application-validator";
import { encryptPii, loadPiiKey } from "@/lib/security/pii-crypto";
import { recordSupabaseAudit } from "@/lib/security/supabase-audit-sink";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function submitApplication(formData: FormData): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const applicantId = claimsData?.claims?.sub;

  if (claimsError || typeof applicantId !== "string") {
    redirect("/masuk");
  }

  const jobSlug = text(formData, "jobSlug");
  const cvDocumentId = text(formData, "cvDocumentId");
  const job = dummyJobs.find((item) => item.slug === jobSlug);

  if (!job || !/^[0-9a-f-]{36}$/i.test(cvDocumentId)) {
    redirect(jobSlug ? `/loker/${jobSlug}/lamar?error=invalid-input` : "/loker");
  }

  if (job.status === "CLOSED") {
    redirect(`/loker/${job.slug}/lamar?error=closed`);
  }

  const rawInput = {
    jobId: job.id,
    fullName: text(formData, "fullName"),
    email: text(formData, "email"),
    phone: text(formData, "phone"),
    cityCode: text(formData, "cityName"),
    coverNote: text(formData, "coverNote"),
  };
  const validation = validateApplicationInput(rawInput);

  if (!validation.ok) {
    redirect(`/loker/${jobSlug}/lamar?error=invalid-input`);
  }

  const { data: cv, error: cvError } = await supabase
    .from("cv_documents")
    .select("id")
    .eq("id", cvDocumentId)
    .eq("applicant_id", applicantId)
    .eq("virus_scan_status", "CLEAN")
    .maybeSingle();

  if (cvError) {
    redirect(`/loker/${jobSlug}/lamar?error=cv-unavailable`);
  }
  if (!cv) {
    redirect(`/loker/${jobSlug}/lamar?error=cv-not-clean`);
  }

  let phoneEncrypted: string;
  let coverNoteEncrypted: string | null;
  try {
    const key = loadPiiKey();
    phoneEncrypted = encryptPii(validation.value.phone, key, applicantId);
    coverNoteEncrypted = validation.value.coverNote
      ? encryptPii(validation.value.coverNote, key, applicantId)
      : null;
  } catch {
    redirect(`/loker/${jobSlug}/lamar?error=security-config`);
  }

  const applicationId = randomUUID();
  const { data: employerJob } = await supabase
    .from("jobs")
    .select("id, company_id")
    .eq("slug", job.slug)
    .eq("status", "PUBLISHED")
    .maybeSingle();

  const { error: insertError } = await supabase.from("applications").insert({
    id: applicationId,
    applicant_id: applicantId,
    cv_document_id: cvDocumentId,
    job_id: job.id,
    job_slug: job.slug,
    job_title: job.title,
    company_name: job.companyName,
    full_name: validation.value.fullName,
    email: validation.value.email,
    phone_encrypted: phoneEncrypted,
    city_name: text(formData, "cityName"),
    cover_note_encrypted: coverNoteEncrypted,
    screening_answers_encrypted: null,
    status: "SUBMITTED",
    company_id: employerJob?.company_id ?? null,
    employer_job_id: employerJob?.id ?? null,
  });

  if (insertError) {
    if (insertError.code === "23505") {
      redirect(`/loker/${jobSlug}/lamar?error=duplicate`);
    }
    if (insertError.code === "42P01") {
      redirect(`/loker/${jobSlug}/lamar?error=migration-required`);
    }
    redirect(`/loker/${jobSlug}/lamar?error=submit-failed`);
  }

  const requestHeaders = await headers();
  try {
    await recordSupabaseAudit(supabase, {
      actorUserId: applicantId,
      action: "APPLY_JOB",
      targetType: "application",
      targetId: applicationId,
      ip: requestHeaders.get("x-real-ip") ?? "unknown",
      userAgent: requestHeaders.get("user-agent") ?? "",
    });
  } catch {
    redirect(`/loker/${jobSlug}/lamar?error=audit-failed`);
  }

  redirect("/dashboard/pelamar/lamaran?submitted=1");
}
