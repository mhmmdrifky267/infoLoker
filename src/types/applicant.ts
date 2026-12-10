/** Batas dokumen CV (ADR-004). */
export const CV_MAX_BYTES = 5 * 1024 * 1024;
export const CV_ALLOWED_MIME = "application/pdf" as const;

/** PII: hanya disimpan terenkripsi (AES-256-GCM, lihat lib/security/pii-crypto). */
export interface ApplicantPII {
  readonly phone: string;
  readonly coverNote?: string;
  readonly screeningAnswers?: Readonly<Record<string, string>>;
}

/** Data non-sensitif pelamar; tidak boleh memuat field PII. */
export interface ApplicantProfile {
  readonly userId: string;
  readonly fullName: string;
  readonly cityName: string;
  readonly provinceName: string;
  readonly cityCode?: string;
  readonly provinceCode?: string;
  readonly headline?: string;
  readonly summary?: string;
  readonly skills: readonly string[];
}

export type ApplicationStatus =
  | "SUBMITTED" | "VIEWED" | "SHORTLISTED" | "INTERVIEW" | "OFFERED" | "REJECTED";

/** Lamaran menyimpan hanya referensi ke PII terenkripsi, bukan PII mentah. */
export interface JobApplication {
  readonly id: string;
  readonly jobId: string;
  readonly applicantId: string;
  readonly cvDocumentId: string;
  readonly coverNoteEncrypted?: string;
  readonly screeningAnswersEncrypted?: string;
  readonly status: ApplicationStatus;
  readonly appliedAt: string;
  readonly updatedAt: string;
}

export interface CvUpload {
  readonly filename: string;
  readonly mimeType: string;
  readonly bytes: Uint8Array;
}
