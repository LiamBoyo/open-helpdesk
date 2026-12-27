"use server";

import { revalidatePath } from "next/cache";
import { db, kbFeedback } from "@openhelpdesk/db";
import { and, eq } from "drizzle-orm";
import { requireManager } from "@/lib/session";

/** Removes a reader's note (spam, personal data). The vote stays counted. */
export async function deleteNote(formData: FormData) {
  const { tenant } = await requireManager();
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  await db
    .update(kbFeedback)
    .set({ comment: null })
    .where(and(eq(kbFeedback.tenantId, tenant.id), eq(kbFeedback.id, id)));
  revalidatePath("/app/kb/feedback");
}
