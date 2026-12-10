"use server";

import { redirect } from "next/navigation";
import { CryptoError, encryptPii, loadPiiKey } from "@/lib/security/pii-crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  isProfileTextValid,
  normalizeIndonesianPhone,
  parseSkills,
} from "@/lib/validators/applicant-profile";

function readText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function saveApplicantProfile(formData: FormData): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || typeof userId !== "string") {
    redirect("/masuk");
  }

  const fullName = readText(formData, "fullName");
  const rawPhone = readText(formData, "phone");
  const cityName = readText(formData, "cityName");
  const provinceName = readText(formData, "provinceName");
  const headline = readText(formData, "headline");
  const summary = readText(formData, "summary");
  const skills = parseSkills(readText(formData, "skills"));
  const phone = rawPhone ? normalizeIndonesianPhone(rawPhone) : null;

  if (
    !isProfileTextValid(fullName, 2, 120) ||
    !isProfileTextValid(cityName, 2, 100) ||
    !isProfileTextValid(provinceName, 2, 100) ||
    headline.length > 120 ||
    summary.length > 1000 ||
    !skills ||
    (rawPhone.length > 0 && !phone)
  ) {
    redirect("/dashboard/pelamar/profil?error=invalid-profile");
  }

  let encryptedPhone: string | null = null;
  if (phone) {
    try {
      encryptedPhone = encryptPii(phone, loadPiiKey(), userId);
    } catch (error) {
      if (error instanceof CryptoError) {
        redirect("/dashboard/pelamar/profil?error=security-config");
      }
      throw error;
    }
  }

  const { error } = await supabase.from("applicant_profiles").upsert(
    {
      user_id: userId,
      full_name: fullName,
      phone_encrypted: encryptedPhone,
      city_name: cityName,
      province_name: provinceName,
      headline: headline || null,
      summary: summary || null,
      skills,
    },
    { onConflict: "user_id" },
  );

  if (error) {
    redirect("/dashboard/pelamar/profil?error=save-failed");
  }

  redirect("/dashboard/pelamar/profil?saved=1");
}
