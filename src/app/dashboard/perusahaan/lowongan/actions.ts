"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { sanitizeJobHtml, sanitizeExternalUrl } from "@/lib/security/html-sanitizer";
import { recordSupabaseAudit } from "@/lib/security/supabase-audit-sink";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const PAGE = "/dashboard/perusahaan/lowongan";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function integerAmount(formData: FormData, name: string): number | null {
  const raw = text(formData, name);
  if (!raw) return null;
  if (!/^\d+$/.test(raw)) return Number.NaN;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : Number.NaN;
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 170);
}

async function getVerifiedCompany() {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const ownerUserId = claimsData?.claims?.sub;

  if (claimsError || typeof ownerUserId !== "string") {
    redirect("/masuk");
  }

  const { data: company, error } = await supabase
    .from("companies")
    .select("id, name, verification_tier")
    .eq("owner_user_id", ownerUserId)
    .maybeSingle();

  if (error) {
    throw new Error("Profil perusahaan gagal dimuat.");
  }
  if (!company) {
    redirect("/perusahaan/daftar");
  }

  const verified = company.verification_tier.startsWith("VERIFIED_");
  return { supabase, ownerUserId, company, verified };
}

export async function saveJob(formData: FormData): Promise<void> {
  const { supabase, ownerUserId, company, verified } = await getVerifiedCompany();
  if (!verified) {
    redirect(`${PAGE}?error=not-verified`);
  }

  const jobId = text(formData, "jobId");
  if (jobId && !/^[0-9a-f-]{36}$/i.test(jobId)) {
    redirect(`${PAGE}?error=invalid-job`);
  }
  const title = text(formData, "title");
  const industryCode = text(formData, "industryCode");
  const cityName = text(formData, "cityName");
  const provinceName = text(formData, "provinceName");
  const workMode = text(formData, "workMode");
  const employmentType = text(formData, "employmentType");
  const salaryVisibility = text(formData, "salaryVisibility");
  const rawDescription = text(formData, "description");
  const rawExternalUrl = text(formData, "externalUrl");
  const salaryMin = integerAmount(formData, "salaryMin");
  const salaryMax = integerAmount(formData, "salaryMax");
  const slug = slugify(title);
  const description = sanitizeJobHtml(rawDescription);
  const externalUrl = rawExternalUrl ? sanitizeExternalUrl(rawExternalUrl) : null;

  if (
    title.length < 5 ||
    title.length > 160 ||
    industryCode.length < 2 ||
    industryCode.length > 100 ||
    cityName.length < 2 ||
    cityName.length > 100 ||
    provinceName.length < 2 ||
    provinceName.length > 100 ||
    !["ONSITE", "HYBRID", "REMOTE"].includes(workMode) ||
    !["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP", "DAILY_FREELANCE"].includes(employmentType) ||
    !["EXACT", "RANGE", "ESTIMATED_UMK"].includes(salaryVisibility) ||
    rawDescription.length < 20 ||
    rawDescription.length > 10000 ||
    (rawExternalUrl && !externalUrl) ||
    Number.isNaN(salaryMin) ||
    Number.isNaN(salaryMax) ||
    (salaryMin !== null && salaryMax !== null && salaryMax < salaryMin) ||
    slug.length < 5
  ) {
    redirect(`${PAGE}?error=invalid-input`);
  }

  const payload = {
    company_id: company.id,
    title,
    slug,
    industry_code: industryCode,
    city_name: cityName,
    province_name: provinceName,
    work_mode: workMode,
    employment_type: employmentType,
    salary_min: salaryMin,
    salary_max: salaryMax,
    salary_visibility: salaryVisibility,
    description_sanitized: description,
    status: "DRAFT",
    source_type: "DIRECT",
    source_name: company.name,
    external_url: externalUrl,
  };

  let error;
  let updated = false;
  if (jobId) {
    const updatePayload = {
      title: payload.title,
      slug: payload.slug,
      industry_code: payload.industry_code,
      city_name: payload.city_name,
      province_name: payload.province_name,
      work_mode: payload.work_mode,
      employment_type: payload.employment_type,
      salary_min: payload.salary_min,
      salary_max: payload.salary_max,
      salary_visibility: payload.salary_visibility,
      description_sanitized: payload.description_sanitized,
      source_name: payload.source_name,
      external_url: payload.external_url,
    };
    const result = await supabase
      .from("jobs")
      .update(updatePayload)
      .eq("id", jobId)
      .eq("company_id", company.id)
      .select("id")
      .maybeSingle();
    error = result.error;
    if (!result.error && !result.data) {
      redirect(`${PAGE}?error=save-failed`);
    }
    updated = !result.error;
  } else {
    const result = await supabase.from("jobs").insert(payload);
    error = result.error;
  }

  if (error) {
    if (error.code === "23505") {
      redirect(`${PAGE}?error=duplicate-job`);
    }
    if (error.code === "42P01") {
      redirect(`${PAGE}?error=migration-required`);
    }
    redirect(`${PAGE}?error=save-failed`);
  }

  const requestHeaders = await headers();
  await recordSupabaseAudit(supabase, {
    actorUserId: ownerUserId,
    action: updated ? "UPDATE_JOB" : "CREATE_JOB",
    targetType: "job",
    targetId: jobId || slug,
    ip: requestHeaders.get("x-real-ip") ?? "unknown",
    userAgent: requestHeaders.get("user-agent") ?? "",
  });

  redirect(`${PAGE}?saved=1${updated ? "&updated=1" : ""}`);
}

export async function publishJob(formData: FormData): Promise<void> {
  const { supabase, ownerUserId, verified } = await getVerifiedCompany();
  if (!verified) {
    redirect(`${PAGE}?error=not-verified`);
  }

  const jobId = text(formData, "jobId");
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) {
    redirect(`${PAGE}?error=invalid-job`);
  }

  const { error } = await supabase.rpc("submit_job_for_review", {
    job_id: jobId,
  });

  if (error) {
    if (error.code === "22023") {
      redirect(`${PAGE}?error=invalid-job`);
    }
    redirect(`${PAGE}?error=publish-failed`);
  }

  const requestHeaders = await headers();
  await recordSupabaseAudit(supabase, {
    actorUserId: ownerUserId,
    action: "PUBLISH_JOB",
    targetType: "job",
    targetId: jobId,
    ip: requestHeaders.get("x-real-ip") ?? "unknown",
    userAgent: requestHeaders.get("user-agent") ?? "",
  });

  redirect(`${PAGE}?submitted-review=1`);
}

export async function closeJob(formData: FormData): Promise<void> {
  const { supabase, ownerUserId } = await getVerifiedCompany();
  const jobId = text(formData, "jobId");

  if (!/^[0-9a-f-]{36}$/i.test(jobId)) {
    redirect(`${PAGE}?error=invalid-job`);
  }

  const { error } = await supabase.rpc("close_employer_job", {
    job_id: jobId,
  });

  if (error) {
    if (error.code === "22023") {
      redirect(`${PAGE}?error=invalid-job`);
    }
    redirect(`${PAGE}?error=close-failed`);
  }

  const requestHeaders = await headers();
  await recordSupabaseAudit(supabase, {
    actorUserId: ownerUserId,
    action: "CLOSE_JOB",
    targetType: "job",
    targetId: jobId,
    ip: requestHeaders.get("x-real-ip") ?? "unknown",
    userAgent: requestHeaders.get("user-agent") ?? "",
  });

  redirect(`${PAGE}?closed=1`);
}
