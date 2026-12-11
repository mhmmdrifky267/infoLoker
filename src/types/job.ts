export type VerificationTier =
  | "UNVERIFIED" | "VERIFIED_UMKM" | "VERIFIED_PT" | "VERIFIED_GOV" | "SUSPENDED";
export type EntityType = "GOV" | "BUMN" | "PT" | "CV" | "UMKM";
export type WorkMode = "ONSITE" | "HYBRID" | "REMOTE";
export type EmploymentType = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERNSHIP" | "DAILY_FREELANCE";
export type SalaryVisibility = "EXACT" | "RANGE" | "ESTIMATED_UMK";
export type JobStatus = "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "CLOSED" | "FLAGGED";
export type JobSourceType = "DIRECT" | "EXTERNAL_API";

export interface Job {
  readonly id: string;
  readonly companyId: string;
  readonly sourceType: JobSourceType;
  readonly sourceName: string;
  readonly externalUrl?: string;
  readonly title: string;
  readonly slug: string;
  readonly industryCode: string;
  readonly cityCode: string;
  readonly districtCode?: string;
  readonly districtName?: string;
  readonly provinceCode: string;
  readonly workMode: WorkMode;
  readonly employmentType: EmploymentType;
  readonly salaryMin?: number;
  readonly salaryMax?: number;
  readonly salaryVisibility: SalaryVisibility;
  readonly descriptionSanitized: string;
  readonly status: JobStatus;
  readonly expiresAt?: string;
}
