import { after, NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { BookingStatus } from "@prisma/client";
import { z } from "zod";
import { notifyChatUsers } from "@/lib/chat-realtime";
import { lockParticipants } from "@/lib/points";
import { saveBookingNotice, presentBooking } from "@/lib/bookings";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(["ADMIN"]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status")?.trim() || "ALL";

    const whereClause: { status?: BookingStatus } = {};
    if (
      status !== "ALL" &&
      (status === "PENDING" ||
        status === "ACCEPTED" ||
        status === "REJECTED" ||
        status === "COMPLETED" ||
        status === "CANCELLED")
    ) {
      whereClause.status = status as BookingStatus;
    }

    const bookings = await prisma.booking.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            xp: true,
          },
        },
        mentor: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            xp: true,
          },
        },
        post: {
          select: {
            id: true,
            title: true,
            skillName: true,
            pricingType: true,
            priceAmount: true,
          },
        },
        reviews: {
          select: {
            id: true,
            authorId: true,
            rating: true,
            comment: true,
          },
        },
      },
    });

    return NextResponse.json(
      { bookings: bookings.map(presentBooking) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error: unknown) {
    console.error("Admin Bookings GET Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Internal error fetching bookings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAuth(["ADMIN"]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const parsed = z
      .object({
        bookingId: z.string().min(1).max(100),
        status: z.literal("CANCELLED"),
      })
      .safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            "Admins can cancel requests. Only participants can confirm session completion.",
        },
        { status: 400 },
      );
    }
    const { bookingId } = parsed.data;
    const found = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!found)
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    const result = await prisma.$transaction(async (tx) => {
      await lockParticipants(tx, [found.studentId, found.mentorId]);
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${bookingId} FOR UPDATE`;
      const booking = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: { post: true },
      });
      if (booking.status === "CANCELLED")
        return { booking, conversationId: null };
      if (
        !["PENDING", "ACCEPTED"].includes(booking.status) ||
        booking.studentConfirmedAt ||
        booking.mentorConfirmedAt
      )
        return null;
      const updated = await tx.booking.update({
        where: { id: bookingId },
        data: { status: "CANCELLED", meetingUrl: null },
      });
      const conversationId = await saveBookingNotice(
        tx,
        updated,
        auth.session!.id,
        `${booking.post.title} (administrative cancellation)`,
        "cancelled",
      );
      return { booking: updated, conversationId };
    });
    if (!result)
      return NextResponse.json(
        {
          error:
            "A completed or partially confirmed session cannot be cancelled",
        },
        { status: 409 },
      );
    if (result.conversationId)
      after(() =>
        notifyChatUsers(
          [found.studentId, found.mentorId],
          result.conversationId!,
        ),
      );
    const updated = result.booking;

    return NextResponse.json({
      message: `Booking updated to ${updated.status}`,
      booking: updated,
    });
  } catch (error: unknown) {
    console.error("Admin Bookings PATCH Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Internal error updating booking";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
