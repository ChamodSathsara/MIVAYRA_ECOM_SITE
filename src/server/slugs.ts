import type { Prisma } from "@/generated/prisma/client";

/** Keeps old links working after a web address changes, without ever creating a chain or a loop. */
export async function moveAddress(tx: Prisma.TransactionClient, from: string, to: string) {
  if (from === to) return;
  await tx.redirect.deleteMany({ where: { fromPath: to } }); // the new address is a real page again
  await tx.redirect.updateMany({ where: { toPath: from }, data: { toPath: to } });
  await tx.redirect.upsert({ where: { fromPath: from }, create: { fromPath: from, toPath: to, automatic: true }, update: { toPath: to, automatic: true } });
}
