import { z } from "zod";

export function isGeneratedMeetingLink(url: string | null) {
  return Boolean(
    url && /^https:\/\/meet\.google\.com\/skv-[a-z0-9]+\/?$/i.test(url),
  );
}
export function isSupportedMeetingLink(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return false;
    if (url.hostname === "meet.google.com")
      return /^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/.test(url.pathname);
    if (url.hostname === "zoom.us" || url.hostname.endsWith(".zoom.us"))
      return /^\/j\/\d{9,11}\/?$/.test(url.pathname);
    if (["teams.microsoft.com", "teams.live.com"].includes(url.hostname))
      return /^\/(l\/meetup-join|meet)\/.+/.test(url.pathname);
    if (url.hostname === "meet.jit.si")
      return /^\/[a-zA-Z0-9_-]{12,150}$/.test(url.pathname);
    return false;
  } catch {
    return false;
  }
}
export const createBookingSchema = z
  .object({
    id: z.uuid(),
    postId: z.string().min(1).max(100),
    slotId: z.string().min(1).max(100),
  })
  .strict();
export const respondBookingSchema = z.discriminatedUnion("status", [
  z
    .object({
      bookingId: z.string().min(1).max(100),
      status: z.literal("ACCEPTED"),
      meetingUrl: z
        .string()
        .max(1000)
        .refine(
          isSupportedMeetingLink,
          "Use an existing Google Meet, Zoom, Teams or Jitsi meeting link",
        ),
      meetingReady: z.literal(true),
    })
    .strict(),
  z
    .object({
      bookingId: z.string().min(1).max(100),
      status: z.literal("REJECTED"),
    })
    .strict(),
  z
    .object({
      bookingId: z.string().min(1).max(100),
      status: z.literal("CANCELLED"),
    })
    .strict(),
  z
    .object({
      bookingId: z.string().min(1).max(100),
      status: z.literal("COMPLETED"),
    })
    .strict(),
]);
export const slotSchema = z
  .object({
    postId: z.string().min(1).max(100),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
  })
  .refine((input) => {
    const start = new Date(input.startsAt).getTime(),
      end = new Date(input.endsAt).getTime();
    return (
      start > Date.now() &&
      start < Date.now() + 365 * 86400000 &&
      end - start >= 15 * 60000 &&
      end - start <= 120 * 60000
    );
  }, "Choose a future slot lasting between 15 and 120 minutes, within the next year");
export type SessionSlotItem = {
  id: string;
  postId: string;
  startsAt: string;
  endsAt: string;
  reserved?: boolean;
  post?: { title: string };
};
export type BookingItem = {
  id: string;
  studentId: string;
  mentorId: string;
  postId: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "COMPLETED" | "CANCELLED";
  scheduledAt: string | null;
  endsAt: string | null;
  slotId: string | null;
  studentConfirmedAt: string | null;
  mentorConfirmedAt: string | null;
  meetingUrl: string | null;
  needsReview: boolean;
  createdAt: string;
  reviews: { id: string; authorId: string; rating: number; comment: string }[];
  post: {
    id: string;
    title: string;
    skillName: string;
    pricingType: "FREE" | "PAID";
    priceAmount: number | null;
  };
  student: { id: string; name: string; image: string | null };
  mentor: { id: string; name: string; image: string | null };
};
