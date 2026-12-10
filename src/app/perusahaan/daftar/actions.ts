"use server";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { sanitizeExternalUrl } from "@/lib/security/html-sanitizer";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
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

function hashIdentifier(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  if (!digits) return null;
  return createHash("sha256").update(digits).digest("hex");
}

export async function saveCompany(formData: FormData): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const ownerUserId = claimsData?.claims?.sub;

  if (claimsError || typeof ownerUserId !== "string") {
    redirect("/masuk");
  }

  const name = text(formData, "name");
  const entityType = text(formData, "entityType");
  const industryCode = text(formData, "industryCode");
  const cityName = text(formData, "cityName");
  const provinceName = text(formData, "provinceName");
  const rawWebsite = text(formData, "websiteUrl");
  const address = text(formData, "address");
  const nib = text(formData, "nib");
  const npwp = text(formData, "npwp");
  const entityTypes = new Set(["GOV", "BUMN", "PT", "CV", "UMKM"]);

  if (
    name.length < 2 ||
    name.length > 160 ||
    !entityTypes.has(entityType) ||
    industryCode.length < 2 ||
    industryCode.length > 100 ||
    cityName.length < 2 ||
    cityName.length > 100 ||
    provinceName.length < 2 ||
    provinceName.length > 100 ||
    address.length > 500
  ) {
    redirect("/perusahaan/daftar?error=invalid-input");
  }

  const websiteUrl = rawWebsite ? sanitizeExternalUrl(rawWebsite) : null;
  if (rawWebsite && !websiteUrl) {
    redirect("/perusahaan/daftar?error=invalid-input");
  }

  const nibDigits = nib.replace(/\D/g, "");
  const npwpDigits = npwp.replace(/\D/g, "");
  if (nibDigits && (nibDigits.length < 13 || nibDigits.length > 15)) {
    redirect("/perusahaan/daftar?error=invalid-input");
  }
  if (npwpDigits && npwpDigits.length !== 15) {
    redirect("/perusahaan/daftar?error=invalid-input");
  }

  const slug = slugify(name);
  if (slug.length < 2) {
    redirect("/perusahaan/daftar?error=invalid-input");
  }

  const payload = {
    owner_user_id: ownerUserId,
    name,
    slug,
    entity_type: entityType,
    industry_code: industryCode,
    city_name: cityName,
    province_name: provinceName,
    website_url: websiteUrl,
    address: address || null,
    nib_hash: hashIdentifier(nib),
    npwp_hash: hashIdentifier(npwp),
    verification_tier: "UNVERIFIED",
    verified_at: null,
  };

  const { error } = await supabase
    .from("companies")
    .upsert(payload, { onConflict: "owner_user_id" });

  if (error) {
    if (error.code === "42P01") {
      redirect("/perusahaan/daftar?error=migration-required");
    }
    if (error.code === "23505") {
      redirect("/perusahaan/daftar?error=duplicate-company");
    }
    redirect("/perusahaan/daftar?error=save-failed");
  }

  redirect("/dashboard/perusahaan?saved=1");
}
