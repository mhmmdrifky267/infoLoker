import { CV_ALLOWED_MIME, CV_MAX_BYTES } from "../../types/applicant.ts";

export type CvValidationError =
  | "EMPTY" | "TOO_LARGE" | "BAD_EXTENSION" | "BAD_MIME" | "BAD_MAGIC_BYTES" | "DANGEROUS_PDF_ACTION";

export type CvValidationResult =
  | { ok: true }
  | { ok: false; error: CvValidationError; detail?: string };

const MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const DANGEROUS_NAMES = ["JavaScript", "JS", "Launch", "OpenAction", "EmbeddedFile", "RichMedia", "XFA"] as const;

/** Decode escape nama PDF (/#4Aava…) agar obfuscation sederhana tidak lolos. */
function normalizePdfNames(text: string): string {
  return text.replace(/#([0-9a-fA-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
}

export function validateCvPdf(file: { filename: string; mimeType: string; bytes: Uint8Array }): CvValidationResult {
  const { filename, mimeType, bytes } = file;
  if (bytes.length === 0) return { ok: false, error: "EMPTY" };
  if (bytes.length > CV_MAX_BYTES) return { ok: false, error: "TOO_LARGE" };
  if (!/\.pdf$/i.test(filename)) return { ok: false, error: "BAD_EXTENSION" };
  if (mimeType !== CV_ALLOWED_MIME) return { ok: false, error: "BAD_MIME" };
  if (MAGIC.some((b, i) => bytes[i] !== b)) return { ok: false, error: "BAD_MAGIC_BYTES" };

  const text = normalizePdfNames(Buffer.from(bytes).toString("latin1"));
  for (const name of DANGEROUS_NAMES) {
    // Nama PDF diakhiri delimiter/whitespace, sehingga /JS tidak cocok dengan /JSON dsb.
    if (new RegExp(`/${name}(?![A-Za-z0-9])`).test(text)) {
      return { ok: false, error: "DANGEROUS_PDF_ACTION", detail: `/${name}` };
    }
  }
  return { ok: true };
}
