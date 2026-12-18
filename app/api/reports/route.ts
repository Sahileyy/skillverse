import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import {
  BookingError,
  bookingErrorResponse,
  requireBookingUser,
} from "@/lib/bookings";
const schema = z
  .object({
    targetType: z.enum(["USER", "POST", "PROJECT_POST", "MESSAGE"]),
    targetId: z.string().min(1).max(100),
    reason: z.string().trim().min(10).max(2000),
  })
  .strict();
export async function POST(request: Request) {
  try {
    const user = await requireBookingUser();
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success)
      throw new BookingError(parsed.error.issues[0].message, 400);
    const { targetType, targetId, reason } = parsed.data;
    const report = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR NO KEY UPDATE`;
      const count = await tx.report.count({
        where: {
          reporterId: user.id,
          createdAt: { gte: new Date(Date.now() - 3600000) },
        },
      });
      if (count >= 5) throw new BookingError("Up to 5 reports per hour", 429);
      let owner: string | null = null;
      if (targetType === "USER")
        owner =
          (await tx.user.findUnique({ where: { id: targetId } }))?.id ?? null;
      if (targetType === "POST")
        owner =
          (await tx.post.findUnique({ where: { id: targetId } }))?.userId ??
          null;
      if (targetType === "PROJECT_POST")
        owner =
          (await tx.projectPost.findUnique({ where: { id: targetId } }))
            ?.userId ?? null;
      if (targetType === "MESSAGE")
        owner =
          (
            await tx.message.findFirst({
              where: {
                id: targetId,
                conversation: {
                  OR: [{ user1Id: user.id }, { user2Id: user.id }],
                },
              },
            })
          )?.senderId ?? null;
      if (!owner || owner === user.id)
        throw new BookingError("Report target not found", 404);
      const target =
        targetType === "USER"
          ? { reportedUserId: targetId }
          : targetType === "POST"
            ? { reportedPostId: targetId }
            : targetType === "PROJECT_POST"
              ? { reportedProjectId: targetId }
              : { reportedMessageId: targetId };
      const existing = await tx.report.findFirst({
        where: {
          reporterId: user.id,
          targetType,
          status: "PENDING",
          ...target,
        },
      });
      if (existing) return existing;
      return tx.report.create({
        data: { reporterId: user.id, targetType, reason, ...target },
      });
    });
    return NextResponse.json({
      success: true,
      reportId: report.id,
      message: "Report sent to the admin moderation queue.",
    });
  } catch (error) {
    return bookingErrorResponse(error);
  }
}
