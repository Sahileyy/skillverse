import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import {
  BookingError,
  bookingErrorResponse,
  requireBookingUser,
  needsMentorReview,
} from "@/lib/bookings";
const date = (value: Date) =>
  value
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
const escape = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/[,;]/g, (char) => `\\${char}`)
    .replace(/\r/g, "");
export async function GET(request: NextRequest) {
  try {
    const user = await requireBookingUser();
    const id = request.nextUrl.searchParams.get("id") || "";
    if (id.length > 100) throw new BookingError("Invalid session", 400);
    const booking = await prisma.booking.findFirst({
      where: {
        id,
        OR: [{ studentId: user.id }, { mentorId: user.id }],
        status: { in: ["ACCEPTED", "COMPLETED"] },
      },
      include: { post: true },
    });
    if (
      !booking ||
      needsMentorReview(booking) ||
      !booking.scheduledAt ||
      !booking.endsAt
    )
      throw new BookingError("Confirmed session not found", 404);
    const body = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//SkillVerse//Sessions//EN",
      "BEGIN:VEVENT",
      `UID:${booking.id}@skillverse`,
      `DTSTAMP:${date(new Date())}`,
      `DTSTART:${date(booking.scheduledAt)}`,
      `DTEND:${date(booking.endsAt)}`,
      `SUMMARY:${escape(booking.post.title)}`,
      `DESCRIPTION:${escape("Mentor-provided meeting: " + booking.meetingUrl)}`,
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n");
    return new Response(body, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="skillverse-session.ics"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return bookingErrorResponse(error);
  }
}
