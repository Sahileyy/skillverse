import { NextResponse } from "next/server";
import type { Booking, Prisma } from "@prisma/client";
import { getSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getOrCreateConversation } from "@/lib/chat";
import { isSupportedMeetingLink } from "@/lib/validations/booking";

export const bookingInclude = {
  post: {
    select: {
      id: true,
      title: true,
      skillName: true,
      pricingType: true,
      status: true,
      priceAmount: true,
    },
  },
  reviews: {
    select: { id: true, authorId: true, rating: true, comment: true },
  },
  student: { select: { id: true, name: true, image: true } },
  mentor: { select: { id: true, name: true, image: true } },
} as const;

export class BookingError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function requireBookingUser() {
  const session = await getSession();
  if (!session)
    throw new BookingError("Please sign in to manage session requests", 401);
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, role: true },
  });
  if (!user) throw new BookingError("Please sign in again", 401);
  return user;
}

export function needsMentorReview(
  booking: Pick<Booking, "status" | "meetingUrl" | "endsAt" | "slotId">,
) {
  return (
    booking.status === "PENDING" ||
    (booking.status === "ACCEPTED" &&
      (!booking.meetingUrl ||
        !isSupportedMeetingLink(booking.meetingUrl) ||
        !booking.endsAt ||
        !booking.slotId))
  );
}

export function presentBooking<
  T extends Pick<Booking, "status" | "meetingUrl" | "endsAt" | "slotId">,
>(booking: T) {
  return {
    ...booking,
    meetingUrl:
      booking.meetingUrl && isSupportedMeetingLink(booking.meetingUrl)
        ? booking.meetingUrl
        : null,
    needsReview: needsMentorReview(booking),
  };
}

export async function saveBookingNotice(
  tx: Prisma.TransactionClient,
  booking: Booking,
  senderId: string,
  title: string,
  event: "requested" | "accepted" | "rejected" | "cancelled" | "completed",
) {
  const conversation = await getOrCreateConversation(
    tx,
    booking.studentId,
    booking.mentorId,
  );
  const time = booking.scheduledAt?.toISOString();
  const content =
    event === "requested"
      ? `Session request: ${title}\nPreferred time: ${time} (UTC)\nAwaiting mentor acceptance.\nRequest ID: ${booking.id}`
      : event === "accepted"
        ? `Session confirmed: ${title}\nConfirmed time: ${time} (UTC)\nMeeting link: ${booking.meetingUrl}\nRequest ID: ${booking.id}`
        : event === "rejected"
          ? `Session request declined: ${title}\nRequest ID: ${booking.id}`
          : event === "cancelled"
            ? `Session cancelled: ${title}\nRequest ID: ${booking.id}`
            : `Session completion confirmed by both participants: ${title}\nRequest ID: ${booking.id}`;
  await tx.message.upsert({
    where: { id: `booking:${booking.id}:${event}` },
    create: {
      id: `booking:${booking.id}:${event}`,
      conversationId: conversation.id,
      senderId,
      content,
      isSystem: true,
    },
    update: {},
  });
  await tx.conversation.update({
    where: { id: conversation.id },
    data: { updatedAt: new Date() },
  });
  return conversation.id;
}

export function bookingErrorResponse(error: unknown) {
  if (error instanceof BookingError)
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  if (error instanceof SyntaxError)
    return NextResponse.json(
      { error: "Invalid JSON request" },
      { status: 400 },
    );
  console.error("Booking request failed:", error);
  return NextResponse.json(
    { error: "Unable to update the session request. Please try again." },
    { status: 500 },
  );
}

export async function conflictingBooking(
  tx: Prisma.TransactionClient,
  userIds: string[],
  startsAt: Date,
  endsAt: Date,
  excludeId?: string,
) {
  return tx.booking.findFirst({
    where: {
      id: excludeId ? { not: excludeId } : undefined,
      status: { in: ["PENDING", "ACCEPTED"] },
      OR: [{ studentId: { in: userIds } }, { mentorId: { in: userIds } }],
      scheduledAt: { lt: endsAt },
      AND: [
        {
          OR: [
            { endsAt: { gt: startsAt } },
            {
              endsAt: null,
              scheduledAt: { gt: new Date(startsAt.getTime() - 120 * 60000) },
            },
          ],
        },
      ],
    },
  });
}
