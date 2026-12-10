export interface ApplicationInput {
  readonly jobId: string;
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly cityCode: string;
  readonly coverNote?: string;
  readonly screeningAnswers?: Readonly<Record<string, string>>;
}

export type ApplicationValidation =
  | { ok: true; value: ApplicationInput }
  | { ok: false; errors: Record<string, string> };

/** Field yang dilarang pada tahap melamar awal (ADR-002). Dibandingkan setelah dinormalisasi. */
const FORBIDDEN_KEYS = [
  "ktp", "nik", "kk", "nomorkk", "nokk", "kartukeluarga", "fotoktp",
  "rekening", "norek", "nomorrekening", "bank", "kartukredit", "cvv", "pin",
  "ibukandung", "namaibu", "mothername",
];

const normalizeKey = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, "");
const NIK_LIKE = /(?<!\d)\d{16}(?!\d)/;
const TEXT_LIMIT = 2000;

function findForbiddenKey(value: unknown, depth = 0): string | null {
  if (depth > 4 || value === null || typeof value !== "object") return null;
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.includes(normalizeKey(k))) return k;
    const nested = findForbiddenKey(v, depth + 1);
    if (nested) return nested;
  }
  return null;
}

export function normalizeIndonesianPhone(raw: string): string | null {
  const digits = raw.replace(/[\s().-]/g, "");
  const m = /^(?:\+62|62|0)(8\d{8,11})$/.exec(digits);
  return m ? `+62${m[1]}` : null;
}

export function validateApplicationInput(input: unknown): ApplicationValidation {
  const errors: Record<string, string> = {};
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, errors: { _form: "Data lamaran tidak valid." } };
  }

  const forbidden = findForbiddenKey(input);
  if (forbidden) {
    return { ok: false, errors: { [forbidden]: "Data identitas sensitif (KTP/KK/perbankan) tidak diminta dan tidak diterima." } };
  }

  const o = input as Record<string, unknown>;
  const str = (k: string) => (typeof o[k] === "string" ? (o[k] as string).trim() : "");

  const jobId = str("jobId");
  if (!jobId || jobId.length > 64) errors.jobId = "Lowongan tidak valid.";

  const fullName = str("fullName");
  if (fullName.length < 2 || fullName.length > 100 || /[<>]/.test(fullName)) errors.fullName = "Nama lengkap 2–100 karakter.";

  const email = str("email");
  if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(email)) errors.email = "Format email tidak valid.";

  const phone = normalizeIndonesianPhone(str("phone"));
  if (!phone) errors.phone = "Gunakan nomor WhatsApp Indonesia, mis. 0812xxxxxxx.";

  const cityCode = str("cityCode");
  if (
    !/^\d{2}\.\d{2}$/.test(cityCode) &&
    (cityCode.length < 2 || cityCode.length > 100)
  ) {
    errors.cityCode = "Nama atau kode kota/kabupaten tidak valid.";
  }

  let coverNote: string | undefined;
  if (o.coverNote !== undefined) {
    if (typeof o.coverNote !== "string" || o.coverNote.length > TEXT_LIMIT) errors.coverNote = `Catatan maksimal ${TEXT_LIMIT} karakter.`;
    else if (NIK_LIKE.test(o.coverNote)) errors.coverNote = "Jangan cantumkan nomor identitas (NIK) di catatan lamaran.";
    else coverNote = o.coverNote.trim();
  }

  let screeningAnswers: Record<string, string> | undefined;
  if (o.screeningAnswers !== undefined) {
    const sa = o.screeningAnswers;
    if (sa === null || typeof sa !== "object" || Array.isArray(sa)) errors.screeningAnswers = "Jawaban skrining tidak valid.";
    else {
      screeningAnswers = {};
      for (const [k, v] of Object.entries(sa as Record<string, unknown>)) {
        if (typeof v !== "string" || v.length > TEXT_LIMIT || k.length > 64) { errors.screeningAnswers = "Jawaban skrining tidak valid."; break; }
        if (NIK_LIKE.test(v)) { errors.screeningAnswers = "Jangan cantumkan nomor identitas (NIK) pada jawaban."; break; }
        screeningAnswers[k] = v.trim();
      }
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { jobId, fullName, email, phone: phone as string, cityCode, coverNote, screeningAnswers } };
}
