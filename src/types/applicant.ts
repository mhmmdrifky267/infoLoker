/** Batas dokumen CV (ADR-004). */
export const CV_MAX_BYTES = 5 * 1024 * 1024;
export const CV_MAX_FILES = 3;
export const CV_ALLOWED_MIME = "application/pdf" as const;
export type CvScanStatus = "PENDING_SCAN" | "CLEAN" | "INFECTED";

export interface CvDocument {
  readonly id: string;
  readonly applicantId: string;
  readonly originalFilenameEncrypted: string;
  readonly storageKey: string;
  readonly mimeType: typeof CV_ALLOWED_MIME;
  readonly fileSize: number;
  readonly checksumSha256: string;
  readonly virusScanStatus: CvScanStatus;
  readonly createdAt: string;
}

export type ApplicationStatus =
  | "SUBMITTED"
  | "VIEWED"
  | "SHORTLISTED"
  | "INTERVIEW"
  | "OFFERED"
  | "REJECTED";

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  SUBMITTED: "Terkirim",
  VIEWED: "Dilihat",
  SHORTLISTED: "Dipilih",
  INTERVIEW: "Wawancara",
  OFFERED: "Penawaran",
  REJECTED: "Ditolak",
};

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
