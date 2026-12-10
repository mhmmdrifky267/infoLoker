import { recordAudit, type AuditAction, type AuditSink } from "@/lib/security/audit-log";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function recordSupabaseAudit(
  supabase: SupabaseServerClient,
  input: {
    actorUserId: string;
    action: AuditAction;
    targetType: string;
    targetId: string;
    ip: string;
    userAgent?: string;
  },
): Promise<void> {
  const sink: AuditSink = {
    async write(event) {
      const { error } = await supabase.from("audit_logs").insert({
        id: event.id,
        actor_user_id: event.actorUserId,
        action: event.action,
        target_type: event.targetType,
        target_id: event.targetId,
        ip_hash: event.ipHash,
        user_agent: event.userAgent,
        created_at: event.createdAt,
      });

      if (error) {
        throw new Error("Audit CV gagal dicatat.");
      }
    },
  };

  await recordAudit(sink, input);
}
