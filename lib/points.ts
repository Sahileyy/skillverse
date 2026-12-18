import type { Prisma } from "@prisma/client";

/** Call inside the same transaction as the outcome being rewarded. */
export async function awardOnce(
  tx: Prisma.TransactionClient,
  userId: string,
  key: string,
  amount: number,
  reason: string,
) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await tx.pointEntry.count({ where: { userId } })) && user.xp) {
    await tx.pointEntry.create({
      data: {
        userId,
        key: "legacy-opening",
        amount: user.xp,
        reason: "Legacy XP balance; activity was not server verified",
      },
    });
  }
  const existing = await tx.pointEntry.findUnique({
    where: { userId_key: { userId, key } },
  });
  if (existing) return 0;
  if (!Number.isSafeInteger(amount) || user.xp + amount < 0)
    throw new Error("Invalid XP adjustment");
  await tx.pointEntry.create({ data: { userId, key, amount, reason } });
  await tx.user.update({
    where: { id: userId },
    data: { xp: { increment: amount } },
  });
  return amount;
}

export async function lockParticipants(
  tx: Prisma.TransactionClient,
  ids: string[],
) {
  for (const id of [...new Set(ids)].sort()) {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR NO KEY UPDATE`;
  }
}

export async function rewardSession(
  tx: Prisma.TransactionClient,
  booking: {
    id: string;
    studentId: string;
    mentorId: string;
    endsAt: Date | null;
  },
) {
  const day = (booking.endsAt ?? new Date()).toISOString().slice(0, 10);
  for (const [userId, otherId, amount] of [
    [booking.studentId, booking.mentorId, 20],
    [booking.mentorId, booking.studentId, 30],
  ] as const) {
    const daily = await tx.pointEntry.count({
      where: {
        userId,
        key: { startsWith: "session:" },
        createdAt: { gte: new Date(new Date().toISOString().slice(0, 10)) },
      },
    });
    if (daily < 5)
      await awardOnce(
        tx,
        userId,
        `session:${otherId}:${day}`,
        amount,
        "Both participants confirmed session completion",
      );
  }
}
