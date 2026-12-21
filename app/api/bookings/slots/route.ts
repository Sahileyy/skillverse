import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  BookingError,
  bookingErrorResponse,
  requireBookingUser,
  conflictingBooking,
} from "@/lib/bookings";
import { slotSchema } from "@/lib/validations/booking";

export async function GET(request: NextRequest) {
  try {
    const mine = request.nextUrl.searchParams.get("mine") === "1";
    const user = mine ? await requireBookingUser() : null;
    const postId = request.nextUrl.searchParams.get("postId");
    if (!mine && (!postId || postId.length > 100))
      throw new BookingError("Choose an offering", 400);
    const slots = await prisma.sessionSlot.findMany({
      where: {
        ...(mine
          ? { post: { userId: user!.id } }
          : {
              postId: postId!,
              post: { status: "ACTIVE", pricingType: "FREE" },
            }),
        startsAt: { gt: new Date() },
      },
      include: {
        post: { select: { title: true } },
        bookings: {
          where: { status: { in: ["PENDING", "ACCEPTED"] } },
          select: { id: true },
        },
      },
      orderBy: { startsAt: "asc" },
      take: 100,
    });
    return NextResponse.json(
      {
        slots: slots
          .filter((slot) => mine || !slot.bookings.length)
          .map(({ bookings, ...slot }) => ({
            ...slot,
            reserved: Boolean(bookings.length),
          })),
      },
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
      throw new BookingError("Use a learning account", 403);
    const parsed = slotSchema.safeParse(await request.json());
    if (!parsed.success)
      throw new BookingError(parsed.error.issues[0].message, 400);
    const { postId, startsAt, endsAt } = parsed.data;
    const slot = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR NO KEY UPDATE`;
      const post = await tx.post.findFirst({
        where: {
          id: postId,
          userId: user.id,
          status: "ACTIVE",
          pricingType: "FREE",
        },
      });
      if (!post)
        throw new BookingError("Publish a free active offering first", 404);
      if (
        (await tx.sessionSlot.count({
          where: { post: { userId: user.id }, startsAt: { gt: new Date() } },
        })) >= 100
      )
        throw new BookingError(
          "Manage your existing 100 slots before adding more",
          429,
        );
      const start = new Date(startsAt),
        end = new Date(endsAt);
      const overlap = await tx.sessionSlot.findFirst({
        where: {
          post: { userId: user.id },
          startsAt: { lt: end },
          endsAt: { gt: start },
        },
      });
      if (overlap || (await conflictingBooking(tx, [user.id], start, end)))
        throw new BookingError(
          "This slot overlaps existing availability or a reserved session",
          409,
        );
      return tx.sessionSlot.create({
        data: { postId, startsAt: start, endsAt: end },
      });
    });
    return NextResponse.json({ slot }, { status: 201 });
  } catch (error) {
    return bookingErrorResponse(error);
  }
}
export async function DELETE(request: NextRequest) {
  try {
    const user = await requireBookingUser();
    const id = request.nextUrl.searchParams.get("id");
    if (!id || id.length > 100) throw new BookingError("Choose a slot", 400);
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR NO KEY UPDATE`;
      const slot = await tx.sessionSlot.findFirst({
        where: { id, post: { userId: user.id } },
        include: {
          bookings: { where: { status: { in: ["PENDING", "ACCEPTED"] } } },
        },
      });
      if (!slot) throw new BookingError("Slot not found", 404);
      if (slot.bookings.length)
        throw new BookingError(
          "Cancel or decline the reserved session before removing this slot",
          409,
        );
      await tx.sessionSlot.delete({ where: { id } });
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return bookingErrorResponse(error);
  }
}
