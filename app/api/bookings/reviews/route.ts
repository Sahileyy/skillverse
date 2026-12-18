import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { awardOnce, lockParticipants } from "@/lib/points";
import {
  BookingError,
  bookingErrorResponse,
  requireBookingUser,
} from "@/lib/bookings";
const schema = z
  .object({
    bookingId: z.string().min(1).max(100),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(10).max(2000),
  })
  .strict();
export async function POST(request: Request) {
  try {
    const user = await requireBookingUser();
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success)
      throw new BookingError(parsed.error.issues[0].message, 400);
    const { bookingId, rating, comment } = parsed.data;
    const found = await prisma.booking.findFirst({
      where: { id: bookingId, studentId: user.id },
    });
    if (!found) throw new BookingError("Session not found", 404);
    const review = await prisma.$transaction(async (tx) => {
      await lockParticipants(tx, [found.studentId, found.mentorId]);
      const booking = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
      });
      if (
        booking.status !== "COMPLETED" ||
        !booking.studentConfirmedAt ||
        !booking.mentorConfirmedAt
      )
        throw new BookingError(
          "Both participants must confirm completion before a review",
          409,
        );
      const existing = await tx.review.findFirst({
        where: { bookingId, authorId: user.id },
      });
      if (existing) {
        if (existing.rating !== rating || existing.comment !== comment)
          throw new BookingError("You already reviewed this session", 409);
        return existing;
      }
      const created = await tx.review.create({
        data: {
          bookingId,
          authorId: user.id,
          targetId: booking.mentorId,
          rating,
          comment,
        },
      });
      const day = booking.endsAt!.toISOString().slice(0, 10);
      const reward = await tx.pointEntry.findUnique({
        where: {
          userId_key: {
            userId: user.id,
            key: `session:${booking.mentorId}:${day}`,
          },
        },
      });
      if (reward)
        await awardOnce(
          tx,
          user.id,
          `review:${booking.mentorId}:${day}`,
          5,
          "Review of a completed session; independent of rating",
        );
      return created;
    });
    return NextResponse.json({ review });
  } catch (error) {
    return bookingErrorResponse(error);
  }
}
