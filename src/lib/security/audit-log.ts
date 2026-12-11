import { createHmac, randomUUID } from "node:crypto";

export type AuditAction =
  | "VIEW_CV"
  | "DOWNLOAD_CV"
  | "UPLOAD_CV"
  | "DELETE_CV"
  | "APPLY_JOB"
  | "UPLOAD_COMPANY_DOCUMENT"
  | "DELETE_COMPANY_DOCUMENT"
  | "CREATE_JOB"
  | "PUBLISH_JOB"
  | "CLOSE_JOB"
  | "VERIFY_COMPANY"
  | "FLAG_JOB"
  | "MODERATE_JOB"
  | "UPDATE_JOB";

export interface AuditEvent {
  readonly id: string;
  readonly actorUserId: string;
  readonly action: AuditAction;
  readonly targetType: string;
  readonly targetId: string;
  /** HMAC dari IP; IP mentah tidak pernah disimpan. */
  readonly ipHash: string;
  readonly userAgent: string;
  readonly createdAt: string;
}

/** Antarmuka penyimpan log; implementasi database ditambahkan pada task database. */
export interface AuditSink {
  write(event: AuditEvent): Promise<void>;
}

export function hashIp(ip: string, secret: string | undefined = process.env.AUDIT_IP_HASH_SECRET): string {
  if (!secret || secret.length < 16) throw new Error("AUDIT_IP_HASH_SECRET minimal 16 karakter.");
  return createHmac("sha256", secret).update(ip).digest("hex");
}

export async function recordAudit(
  sink: AuditSink,
  input: { actorUserId: string; action: AuditAction; targetType: string; targetId: string; ip: string; userAgent?: string },
  secret?: string,
): Promise<AuditEvent> {
  const event: AuditEvent = {
    id: randomUUID(),
    actorUserId: input.actorUserId,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    ipHash: hashIp(input.ip, secret ?? process.env.AUDIT_IP_HASH_SECRET),
    userAgent: (input.userAgent ?? "").slice(0, 256),
    createdAt: new Date().toISOString(),
  };
  await sink.write(event);
  return event;
}

export class InMemoryAuditSink implements AuditSink {
  readonly events: AuditEvent[] = [];
  async write(event: AuditEvent): Promise<void> {
    this.events.push(event);
  }
}
