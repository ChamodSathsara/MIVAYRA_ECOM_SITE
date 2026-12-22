import { db } from "./db";
import type { CurrentUser } from "./auth";

export async function audit(user: Pick<CurrentUser, "id" | "email"> | null, action: string, entity: string, entityId?: string | null, summary?: string, data?: unknown) {
  await db.auditLog.create({
    data: { userId: user?.id, userEmail: user?.email ?? "system", action, entity, entityId: entityId ?? null, summary, data: data === undefined ? undefined : JSON.parse(JSON.stringify(data)) },
  });
}
