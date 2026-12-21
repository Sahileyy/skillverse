import { after, NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { notifyChatUsers } from "@/lib/chat-realtime";
import { getOrCreateConversation } from "@/lib/chat";
import { lockParticipants, rewardSession } from "@/lib/points";
import {
  BookingError,
  bookingInclude,
  bookingErrorResponse,
  needsMentorReview,
  presentBooking,
  requireBookingUser,
  saveBookingNotice,
  conflictingBooking,
} from "@/lib/bookings";
import {
  createBookingSchema,
  respondBookingSchema,
} from "@/lib/validations/booking";

export async function GET(request: NextRequest) {
  try {
    const user = await requireBookingUser();
    const mentorId = request.nextUrl.searchParams.get("mentorId");
    const bookings = await prisma.booking.findMany({
      where: {
        OR: [{ studentId: user.id }, { mentorId: user.id }],
        ...(mentorId ? { mentorId } : {}),
      },
      include: bookingInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    });
    return NextResponse.json(
      { success: true, bookings: bookings.map(presentBooking) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return bookingErrorResponse(error);
  }
}
export async function POST(request: Request) {
  try {
    const user = await requireBookingUser();
    if (user.role !== "STUDENT" && user.role !== "MENTOR")
      throw new BookingError("Use a learning account to request sessions", 403);
    const parsed = createBookingSchema.safeParse(await request.json());
    if (!parsed.success)
      throw new BookingError(parsed.error.issues[0].message, 400);
    const input = parsed.data;
    const found = await prisma.post.findUnique({ where: { id: input.postId } });
    if (!found || found.userId === user.id)
      throw new BookingError("Offering not available", 404);
    const result = await prisma.$transaction(async (tx) => {
      await lockParticipants(tx, [user.id, found.userId]);
      await tx.$queryRaw`SELECT id FROM "Post" WHERE id = ${found.id} FOR UPDATE`;
      const post = await tx.post.findUniqueOrThrow({
        where: { id: found.id },
        include: { user: { select: { role: true } } },
      });
      if (
        post.status !== "ACTIVE" ||
        post.pricingType !== "FREE" ||
        (post.user.role !== "STUDENT" && post.user.role !== "MENTOR")
      )
        throw new BookingError(
          "Only active free offerings can be requested",
          409,
        );
      const existing = await tx.booking.findUnique({
        where: { id: input.id },
        include: bookingInclude,
      });
      if (existing) {
        if (
          existing.studentId !== user.id ||
          existing.postId !== post.id ||
          existing.slotId !== input.slotId
        )
          throw new BookingError("Request ID already in use", 409);
        const conversation = await getOrCreateConversation(tx, user.id, post.userId);
        return { booking: existing, conversationId: conversation.id };
      }
      const slot = await tx.sessionSlot.findFirst({
        where: {
          id: input.slotId,
          postId: post.id,
          startsAt: { gt: new Date() },
          bookings: { none: { status: { in: ["PENDING", "ACCEPTED"] } } },
        },
      });
      if (!slot)
        throw new BookingError("This time slot is no longer available", 409);
      const duplicate = await tx.booking.findFirst({
        where: {
          studentId: user.id,
          postId: post.id,
          status: { in: ["PENDING", "ACCEPTED"] },
        },
      });
      if (duplicate)
        throw new BookingError(
          "You already have an active request for this offering",
          409,
        );
      const recent = await tx.booking.count({
        where: {
          studentId: user.id,
          createdAt: { gte: new Date(Date.now() - 3600000) },
        },
      });
      if (recent >= 5)
        throw new BookingError(
          "Up to 5 requests per hour. Please try later.",
          429,
        );
      if (
        await conflictingBooking(
          tx,
          [user.id, post.userId],
          slot.startsAt,
          slot.endsAt,
        )
      )
        throw new BookingError(
          "This slot overlaps a reserved session. Choose another time.",
          409,
        );
      const booking = await tx.booking.create({
        data: {
          id: input.id,
          postId: post.id,
          mentorId: post.userId,
          studentId: user.id,
          slotId: slot.id,
          scheduledAt: slot.startsAt,
          endsAt: slot.endsAt,
        },
        include: bookingInclude,
      });
      const conversationId = await saveBookingNotice(tx, booking, user.id, post.title, "requested");
      return { booking, conversationId };
    });
    after(() =>
      notifyChatUsers([user.id, found.userId], result.conversationId),
    );
    return NextResponse.json({
      success: true,
      booking: presentBooking(result.booking),
      message: "Request sent. Awaiting mentor acceptance.",
    });
  } catch (error) {
    return bookingErrorResponse(error);
  }
}
export async function PATCH(request: Request) {
  try {
    const user = await requireBookingUser();
    const parsed = respondBookingSchema.safeParse(await request.json());
    if (!parsed.success)
      throw new BookingError(parsed.error.issues[0].message, 400);
    const input = parsed.data;
    const found = await prisma.booking.findFirst({
      where: {
        id: input.bookingId,
        OR: [{ mentorId: user.id }, { studentId: user.id }],
      },
    });
    if (!found) throw new BookingError("Session request not found", 404);
    const result = await prisma.$transaction(async (tx) => {
      await lockParticipants(tx, [found.studentId, found.mentorId]);
      if (input.status === "ACCEPTED") await tx.$queryRaw`SELECT id FROM "Post" WHERE id = ${found.postId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${found.id} FOR UPDATE`;
      const booking = await tx.booking.findUniqueOrThrow({
        where: { id: found.id },
        include: bookingInclude,
      });
      const conversation = await getOrCreateConversation(
        tx,
        booking.studentId,
        booking.mentorId,
      );
      const owner = booking.mentorId === user.id;
      if (["ACCEPTED", "REJECTED"].includes(input.status) && !owner)
        throw new BookingError("Only the offering owner can respond", 403);
      if (input.status === "COMPLETED") {
        if (booking.status === "COMPLETED")
          return { booking, conversationId: conversation.id };
        if (
          booking.status !== "ACCEPTED" ||
          needsMentorReview(booking) ||
          !booking.endsAt ||
          booking.endsAt > new Date()
        )
          throw new BookingError(
            "Completion can be confirmed after an accepted session ends",
            409,
          );
        const updated = await tx.booking.update({
          where: { id: booking.id },
          data: owner
            ? { mentorConfirmedAt: booking.mentorConfirmedAt ?? new Date() }
            : { studentConfirmedAt: booking.studentConfirmedAt ?? new Date() },
          include: bookingInclude,
        });
        if (!updated.mentorConfirmedAt || !updated.studentConfirmedAt)
          return { booking: updated, conversationId: conversation.id };
        const completed = await tx.booking.update({
          where: { id: booking.id },
          data: { status: "COMPLETED" },
          include: bookingInclude,
        });
        await rewardSession(tx, completed);
        await saveBookingNotice(
          tx,
          completed,
          user.id,
          booking.post.title,
          "completed",
        );
        return { booking: completed, conversationId: conversation.id };
      }
      if (input.status === "CANCELLED") {
        if (booking.status === "CANCELLED")
          return { booking, conversationId: conversation.id };
        if (
          !["PENDING", "ACCEPTED"].includes(booking.status) ||
          booking.studentConfirmedAt ||
          booking.mentorConfirmedAt ||
          (booking.endsAt && booking.endsAt <= new Date())
        )
          throw new BookingError(
            "This session cannot be cancelled at its current stage",
            409,
          );
      } else if (input.status === "REJECTED") {
        if (booking.status === "REJECTED")
          return { booking, conversationId: conversation.id };
        if (!needsMentorReview(booking))
          throw new BookingError("This request has already been resolved", 409);
      } else {
        if (
          booking.status === "ACCEPTED" &&
          booking.meetingUrl === input.meetingUrl &&
          !needsMentorReview(booking)
        )
          return { booking, conversationId: conversation.id };
        if (
          booking.status !== "PENDING" ||
          !booking.slotId ||
          !booking.endsAt ||
          !booking.scheduledAt ||
          booking.scheduledAt <= new Date() ||
          booking.post.pricingType !== "FREE" ||
          booking.post.status === "REMOVED"
        )
          throw new BookingError(
            "This request needs a new free time-slot booking. Decline it and ask the student to rebook.",
            409,
          );
        if (
          await conflictingBooking(
            tx,
            [booking.studentId, booking.mentorId],
            booking.scheduledAt,
            booking.endsAt,
            booking.id,
          )
        )
          throw new BookingError(
            "The selected time overlaps another session",
            409,
          );
      }
      const updated = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: input.status,
          meetingUrl: input.status === "ACCEPTED" ? input.meetingUrl : null,
        },
        include: bookingInclude,
      });
      await saveBookingNotice(
        tx,
        updated,
        user.id,
        booking.post.title,
        input.status === "ACCEPTED"
          ? "accepted"
          : input.status === "REJECTED"
            ? "rejected"
            : "cancelled",
      );
      return { booking: updated, conversationId: conversation.id };
    });
    after(() =>
      notifyChatUsers([found.studentId, found.mentorId], result.conversationId),
    );
    return NextResponse.json({
      success: true,
      booking: presentBooking(result.booking),
      message:
        result.booking.status === "COMPLETED"
          ? "Both participants confirmed completion."
          : input.status === "COMPLETED"
            ? "Your confirmation is saved. Waiting for the other participant."
            : "Session updated. A notice is available in Messages.",
    });
  } catch (error) {
    return bookingErrorResponse(error);
  }
}
