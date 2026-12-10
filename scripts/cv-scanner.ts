import { createHash } from "node:crypto";
import { createConnection, type Socket } from "node:net";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types.ts";
import { parseClamAvResponse, type CvScanVerdict } from "../src/lib/security/clamav-protocol.ts";
import { validateCvPdf } from "../src/lib/security/pdf-validator.ts";

const CV_MAX_BYTES = 5 * 1024 * 1024;
const POLL_INTERVAL_MS = readPositiveInteger("CV_SCANNER_POLL_INTERVAL_MS", 10_000);
const CLAMAV_HOST = process.env.CLAMAV_HOST || "clamav";
const CLAMAV_PORT = readPositiveInteger("CLAMAV_PORT", 3310);
const CLAMAV_TIMEOUT_MS = readPositiveInteger("CLAMAV_TIMEOUT_MS", 120_000);
const MAX_PENDING_BATCH = 10;

function readPositiveInteger(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.length === 0) return fallback;

  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }
  return value;
}

function requiredEnvironment(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required by the CV scanner.`);
  return value;
}

const supabaseUrl = requiredEnvironment("SUPABASE_URL");
const parsedSupabaseUrl = new URL(supabaseUrl);
if (
  parsedSupabaseUrl.protocol !== "https:" &&
  !(parsedSupabaseUrl.protocol === "http:" && parsedSupabaseUrl.hostname === "localhost")
) {
  throw new Error("SUPABASE_URL must use HTTPS, except for localhost development.");
}

const supabase = createClient<Database>(
  parsedSupabaseUrl.origin,
  requiredEnvironment("SUPABASE_SERVICE_ROLE_KEY"),
  {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  },
);

function writeSocket(socket: Socket, data: Buffer): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.write(data, (error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function scanWithClamAv(bytes: Buffer): Promise<CvScanVerdict> {
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host: CLAMAV_HOST, port: CLAMAV_PORT });
    let response = Buffer.alloc(0);
    let settled = false;

    const finish = (error?: Error, verdict?: CvScanVerdict) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (error) reject(error);
      else if (verdict) resolve(verdict);
      else reject(new Error("ClamAV closed without returning a verdict."));
    };

    socket.setTimeout(CLAMAV_TIMEOUT_MS);
    socket.on("timeout", () => finish(new Error("ClamAV scan timed out.")));
    socket.on("error", (error) => finish(error));
    socket.on("close", () => {
      if (!settled) finish(new Error("ClamAV connection closed without a verdict."));
    });
    socket.on("data", (chunk: Buffer) => {
      response = Buffer.concat([response, chunk]);
      if (response.length > 4096) {
        finish(new Error("ClamAV returned an oversized response."));
        return;
      }

      const terminator = response.indexOf(0);
      if (terminator < 0) return;

      try {
        finish(undefined, parseClamAvResponse(response.subarray(0, terminator).toString("utf8")));
      } catch (error) {
        finish(error instanceof Error ? error : new Error("ClamAV response parsing failed."));
      }
    });
    socket.on("connect", () => {
      void (async () => {
        await writeSocket(socket, Buffer.from("zINSTREAM\0", "ascii"));

        for (let offset = 0; offset < bytes.length; offset += 64 * 1024) {
          const chunk = bytes.subarray(offset, Math.min(offset + 64 * 1024, bytes.length));
          const frame = Buffer.allocUnsafe(4 + chunk.length);
          frame.writeUInt32BE(chunk.length, 0);
          chunk.copy(frame, 4);
          await writeSocket(socket, frame);
        }

        await writeSocket(socket, Buffer.alloc(4));
        socket.end();
      })().catch((error: unknown) => {
        finish(error instanceof Error ? error : new Error("Failed to send file to ClamAV."));
      });
    });
  });
}

type PendingCv = {
  id: string;
  applicant_id: string;
  storage_key: string;
  mime_type: string;
  file_size: number;
  checksum_sha256: string;
};

async function setVerdict(document: PendingCv, verdict: CvScanVerdict, reason?: string): Promise<void> {
  const { error } = await supabase
    .from("cv_documents")
    .update({ virus_scan_status: verdict })
    .eq("id", document.id)
    .eq("virus_scan_status", "PENDING_SCAN");

  if (error) {
    throw new Error(`Could not save CV scan verdict (${error.code}).`);
  }

  if (verdict === "CLEAN") {
    console.info("CV scan completed.", { documentId: document.id, verdict });
  } else {
    console.warn("CV rejected by scan validation.", {
      documentId: document.id,
      reason: reason ?? "malware-detected",
    });
  }
}

async function scanDocument(document: PendingCv): Promise<void> {
  const pathParts = document.storage_key.split("/");
  if (
    pathParts.length !== 2 ||
    pathParts[0] !== document.applicant_id ||
    !/^[0-9a-f-]{36}\.pdf$/i.test(pathParts[1] ?? "") ||
    document.mime_type !== "application/pdf" ||
    document.file_size < 1 ||
    document.file_size > CV_MAX_BYTES
  ) {
    await setVerdict(document, "INFECTED", "invalid-metadata");
    return;
  }

  const { data: file, error: downloadError } = await supabase.storage
    .from("cv-vault")
    .download(document.storage_key);

  if (downloadError || !file) {
    throw new Error(`Could not download pending CV (${downloadError?.name ?? "missing-object"}).`);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length !== document.file_size || bytes.length > CV_MAX_BYTES) {
    await setVerdict(document, "INFECTED", "file-size-mismatch");
    return;
  }

  const checksum = createHash("sha256").update(bytes).digest("hex");
  if (checksum !== document.checksum_sha256) {
    await setVerdict(document, "INFECTED", "checksum-mismatch");
    return;
  }

  const validation = validateCvPdf({
    filename: pathParts[1] ?? "",
    mimeType: document.mime_type,
    bytes,
  });
  if (!validation.ok) {
    await setVerdict(document, "INFECTED", validation.error);
    return;
  }

  const verdict = await scanWithClamAv(bytes);
  await setVerdict(document, verdict);
}

async function scanPendingBatch(): Promise<void> {
  const { data: documents, error } = await supabase
    .from("cv_documents")
    .select("id, applicant_id, storage_key, mime_type, file_size, checksum_sha256")
    .eq("virus_scan_status", "PENDING_SCAN")
    .order("created_at", { ascending: true })
    .limit(MAX_PENDING_BATCH);

  if (error) {
    throw new Error(`Could not load pending CV documents (${error.code}).`);
  }

  for (const document of documents) {
    try {
      await scanDocument(document);
    } catch (error) {
      console.error("CV scan failed; document remains pending.", {
        documentId: document.id,
        message: error instanceof Error ? error.message : "Unknown scanner error.",
      });
    }
  }
}

let stopping = false;
process.once("SIGINT", () => {
  stopping = true;
});
process.once("SIGTERM", () => {
  stopping = true;
});

console.info("Private CV scanner started.", {
  clamavHost: CLAMAV_HOST,
  clamavPort: CLAMAV_PORT,
  pollIntervalMs: POLL_INTERVAL_MS,
});

while (!stopping) {
  try {
    await scanPendingBatch();
  } catch (error) {
    console.error("CV scan batch failed.", error);
  }

  if (!stopping) {
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
}

console.info("Private CV scanner stopped.");
