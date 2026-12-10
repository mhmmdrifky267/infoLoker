import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  encryptPii, decryptPii, createCvToken, verifyCvToken, validateCvPdf,
  sanitizeJobHtml, sanitizeExternalUrl, validateApplicationInput, hashIp,
  recordAudit, InMemoryAuditSink,
} from "./index.ts";

const key = randomBytes(32);
const SECRET = "x".repeat(40);
const pdf = (body = "") => new TextEncoder().encode(`%PDF-1.7\n${body}\n%%EOF`);

test("PII: round-trip, AAD mengikat konteks, tamper terdeteksi", () => {
  const enc = encryptPii("081234567890", key, "user-1");
  assert.ok(enc.startsWith("v1."));
  assert.equal(decryptPii(enc, key, "user-1"), "081234567890");
  assert.throws(() => decryptPii(enc, key, "user-2"));
  assert.throws(() => decryptPii(enc.slice(0, -2) + "AA", key, "user-1"));
  assert.notEqual(encryptPii("a", key), encryptPii("a", key));
});

test("CV token: valid, kedaluwarsa, TTL > 300 ditolak, signature diubah ditolak", () => {
  const now = 1_000_000;
  const t = createCvToken({ applicationId: "a1", viewerUserId: "u1", now }, SECRET);
  assert.equal(verifyCvToken(t, { now: now + 10 }, SECRET).ok, true);
  const exp = verifyCvToken(t, { now: now + 301 }, SECRET);
  assert.deepEqual(exp.ok ? null : exp.reason, "EXPIRED");
  assert.throws(() => createCvToken({ applicationId: "a", viewerUserId: "u", ttlSeconds: 301 }, SECRET));
  const [body] = t.split(".");
  assert.equal(verifyCvToken(`${body}.AAAA`, { now }, SECRET).ok, false);
});

test("PDF: valid lolos; magic bytes, MIME, ukuran, aksi berbahaya ditolak", () => {
  assert.equal(validateCvPdf({ filename: "cv.pdf", mimeType: "application/pdf", bytes: pdf("/Type /Page") }).ok, true);
  const bad = (r: ReturnType<typeof validateCvPdf>) => (r.ok ? "OK" : r.error);
  assert.equal(bad(validateCvPdf({ filename: "cv.pdf", mimeType: "application/pdf", bytes: new TextEncoder().encode("MZ....") })), "BAD_MAGIC_BYTES");
  assert.equal(bad(validateCvPdf({ filename: "cv.pdf", mimeType: "text/plain", bytes: pdf() })), "BAD_MIME");
  assert.equal(bad(validateCvPdf({ filename: "cv.exe", mimeType: "application/pdf", bytes: pdf() })), "BAD_EXTENSION");
  assert.equal(bad(validateCvPdf({ filename: "cv.pdf", mimeType: "application/pdf", bytes: new Uint8Array(5 * 1024 * 1024 + 1) })), "TOO_LARGE");
  assert.equal(bad(validateCvPdf({ filename: "cv.pdf", mimeType: "application/pdf", bytes: pdf("/OpenAction 1 0 R") })), "DANGEROUS_PDF_ACTION");
  assert.equal(bad(validateCvPdf({ filename: "cv.pdf", mimeType: "application/pdf", bytes: pdf("/#4Aava#53cript") })), "DANGEROUS_PDF_ACTION");
  assert.equal(bad(validateCvPdf({ filename: "cv.pdf", mimeType: "application/pdf", bytes: pdf("/JavaScript (app.alert(1))") })), "DANGEROUS_PDF_ACTION");
  assert.equal(bad(validateCvPdf({ filename: "cv.pdf", mimeType: "application/pdf", bytes: pdf("/JSON") })), "OK");
});

test("HTML: script/handler/javascript: dibuang, tag aman dipertahankan", () => {
  const out = sanitizeJobHtml(
    `<p onclick="x()">Halo <strong>dunia</strong></p><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">klik</a><a href="https://contoh.go.id/x">ok</a>`,
  );
  assert.ok(!/script|onclick|onerror|javascript:|<img/i.test(out), out);
  assert.ok(out.includes("<strong>dunia</strong>"));
  assert.ok(out.includes('href="https://contoh.go.id/x"'));
  assert.equal(sanitizeJobHtml("a < b & c"), "a &lt; b &amp; c");
});

test("URL: hanya http(s) tanpa kredensial", () => {
  assert.equal(sanitizeExternalUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeExternalUrl("https://user:pw@x.id"), null);
  assert.ok(sanitizeExternalUrl("https://kemnaker.go.id/loker"));
});

test("Lamaran: valid; KTP/KK/bank/NIK ditolak", () => {
  const base = { jobId: "j1", fullName: "Siti Aminah", email: "siti@contoh.id", phone: "0812-3456-7890", cityCode: "63.71" };
  const ok = validateApplicationInput(base);
  assert.ok(ok.ok && ok.value.phone === "+6281234567890");
  assert.equal(validateApplicationInput({ ...base, fotoKTP: "x" }).ok, false);
  assert.equal(validateApplicationInput({ ...base, nomor_KK: "1" }).ok, false);
  assert.equal(validateApplicationInput({ ...base, screeningAnswers: { a: "ok" }, extra: { rekening: "1" } }).ok, false);
  assert.equal(validateApplicationInput({ ...base, coverNote: "NIK saya 6371010101010001" }).ok, false);
  assert.equal(validateApplicationInput({ ...base, phone: "12345" }).ok, false);
});

test("Audit: IP di-hash, tidak disimpan mentah", async () => {
  const sink = new InMemoryAuditSink();
  const ev = await recordAudit(sink, { actorUserId: "u1", action: "DOWNLOAD_CV", targetType: "application", targetId: "a1", ip: "203.0.113.9" }, "s".repeat(20));
  assert.equal(sink.events.length, 1);
  assert.ok(!JSON.stringify(ev).includes("203.0.113.9"));
  assert.equal(ev.ipHash, hashIp("203.0.113.9", "s".repeat(20)));
});
