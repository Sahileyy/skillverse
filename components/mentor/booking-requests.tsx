"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/auth-context";
import type { SessionSlotItem, BookingItem } from "@/lib/validations/booking";

export function useBookings(mentorId?: string) {
  const { user } = useAuth();
  const userId = user?.id;
  const [data, setData] = useState<{
    userId: string;
    bookings: BookingItem[];
  } | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((current) => current + 1), []);
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    let fetching = false;
    const controller = new AbortController();
    async function load() {
      if (fetching) return;
      fetching = true;
      try {
        const response = await fetch(
          `/api/bookings${mentorId ? `?mentorId=${encodeURIComponent(mentorId)}` : ""}`,
          {
            cache: "no-store",
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(40_000),
            ]),
          },
        );
        const result = await response.json();
        if (!response.ok)
          throw new Error(result.error || "Unable to load requests");
        if (!cancelled) {
          setData({ userId: userId!, bookings: result.bookings });
          setError("");
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error ? cause.message : "Unable to load requests",
          );
          setData((current) =>
            current?.userId === userId
              ? current
              : { userId: userId!, bookings: [] },
          );
        }
      } finally {
        fetching = false;
      }
    }
    function synchronize() {
      if (document.visibilityState === "visible") void load();
    }
    void load();
    const timer = setInterval(synchronize, 5000);
    window.addEventListener("focus", synchronize);
    document.addEventListener("visibilitychange", synchronize);
    return () => {
      cancelled = true;
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus", synchronize);
      document.removeEventListener("visibilitychange", synchronize);
    };
  }, [userId, mentorId, revision]);
  return {
    bookings: data?.userId === userId ? (data?.bookings ?? []) : [],
    loading: Boolean(userId && data?.userId !== userId),
    error,
    refresh,
  };
}

const field =
  "mt-2 block w-full rounded-xl border border-slate-200 bg-white p-3 text-sm";
const button =
  "rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white disabled:opacity-50";

function SessionCard({
  booking,
  refresh,
}: {
  booking: BookingItem;
  refresh: () => void;
}) {
  const { user, refreshUser } = useAuth();
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const owner = user?.id === booking.mentorId;
  const other = owner ? booking.student : booking.mentor;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const ended = booking.endsAt && new Date(booking.endsAt).getTime() <= now;
  const confirmed = owner
    ? booking.mentorConfirmedAt
    : booking.studentConfirmedAt;
  async function act(body: object, path = "/api/bookings") {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(path, {
        method: path.endsWith("reviews") ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id, ...body }),
        signal: AbortSignal.timeout(40000),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Unable to update session");
      setMessage(data.message || "Saved.");
      setReviewing(false);
      refresh();
      await refreshUser();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update session",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="clay-card rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{booking.post.title}</h3>
          <p className="mt-2 text-sm text-slate-500">With {other.name}</p>
        </div>
        <span className="text-xs font-medium text-indigo-700">
          {booking.status}
        </span>
      </div>
      <p className="mt-3 text-xs leading-6 text-slate-500">
        {booking.scheduledAt
          ? new Date(booking.scheduledAt).toLocaleString()
          : "Time not set"}
        {booking.endsAt &&
          ` – ${new Date(booking.endsAt).toLocaleTimeString()}`}{" "}
        · Local time
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-3 text-sm text-indigo-700">
          {message}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Link
          href={`/messages?user=${encodeURIComponent(other.id)}`}
          className="text-xs font-medium text-indigo-700"
        >
          Message {other.name} →
        </Link>
        {booking.status === "ACCEPTED" && !booking.needsReview && (
          <>
            <a
              href={booking.meetingUrl!}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-indigo-700"
            >
              Open mentor-provided meeting ↗
            </a>
            <a
              href={`/api/bookings/calendar?id=${booking.id}`}
              className="text-xs font-medium text-indigo-700"
            >
              Add to calendar
            </a>
          </>
        )}
      </div>
      {booking.needsReview && !booking.slotId && (
        <p className="mt-4 text-xs leading-6 text-slate-500">
          Legacy request without a published slot. Cancel or decline it, then
          book a current time slot.
        </p>
      )}
      {booking.status === "PENDING" && owner && booking.slotId && (
        <div className="mt-4">
          {reviewing ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void act({
                  status: "ACCEPTED",
                  meetingUrl: form.get("meetingUrl"),
                  meetingReady: form.get("meetingReady") === "on",
                });
              }}
            >
              <label className="block text-xs font-medium">
                Existing meeting link
                <input
                  name="meetingUrl"
                  type="url"
                  required
                  maxLength={1000}
                  placeholder="https://meet.google.com/abc-defg-hij"
                  className={field}
                />
              </label>
              <p className="mt-2 text-xs leading-6 text-slate-500">
                Use a meeting you created with Google Meet, Zoom, Teams or
                Jitsi. SkillVerse checks the URL format; it cannot verify the
                room with that service.
              </p>
              <label className="my-4 flex items-start gap-2 text-xs leading-6">
                <input
                  name="meetingReady"
                  required
                  type="checkbox"
                  className="mt-1.5"
                />
                I opened this meeting and confirmed the link works for the
                scheduled session.
              </label>
              <div className="flex gap-4">
                <button disabled={busy} className={button}>
                  Accept & send confirmation
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setReviewing(false)}
                  className="text-xs text-slate-500"
                >
                  Back
                </button>
              </div>
            </form>
          ) : (
            <button
              disabled={busy}
              onClick={() => setReviewing(true)}
              className={button}
            >
              Review & accept
            </button>
          )}
        </div>
      )}
      {owner && booking.needsReview && (
        <button
          disabled={busy}
          onClick={() => void act({ status: "REJECTED" })}
          className="mt-4 mr-4 text-xs font-medium text-rose-700"
        >
          Decline request
        </button>
      )}
      {["PENDING", "ACCEPTED"].includes(booking.status) &&
        !ended &&
        !booking.studentConfirmedAt &&
        !booking.mentorConfirmedAt && (
          <button
            disabled={busy}
            onClick={() => void act({ status: "CANCELLED" })}
            className="mt-4 text-xs text-slate-500"
          >
            Cancel session
          </button>
        )}
      {booking.status === "ACCEPTED" && ended && !booking.needsReview && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          {confirmed ? (
            <p className="text-xs text-slate-500">
              You confirmed completion. Waiting for the other participant.
            </p>
          ) : (
            <>
              <p className="mb-3 text-xs leading-6 text-slate-500">
                Confirm only if you attended this session. Completion and
                reviews unlock after both participants confirm.
              </p>
              <button
                disabled={busy}
                onClick={() => void act({ status: "COMPLETED" })}
                className={button}
              >
                I attended · confirm completion
              </button>
            </>
          )}
        </div>
      )}
      {booking.status === "COMPLETED" && (
        <p className="mt-4 text-xs text-indigo-800">
          Completion confirmed by both participants.
        </p>
      )}
      {booking.status === "COMPLETED" &&
        !owner &&
        !booking.reviews.some((review) => review.authorId === user?.id) && (
          <form
            className="mt-5 border-t border-slate-100 pt-4"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void act(
                {
                  rating: Number(form.get("rating")),
                  comment: form.get("comment"),
                },
                "/api/bookings/reviews",
              );
            }}
          >
            <label className="text-xs font-medium">
              Your honest rating
              <select name="rating" className={field}>
                {[5, 4, 3, 2, 1].map((rating) => (
                  <option key={rating} value={rating}>
                    {rating} / 5
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-4 block text-xs font-medium">
              Review
              <textarea
                name="comment"
                required
                minLength={10}
                maxLength={2000}
                className={field}
              />
            </label>
            <p className="my-3 text-xs text-slate-500">
              Positive and negative reviews are treated equally for any eligible
              XP reward.
            </p>
            <button disabled={busy} className={button}>
              Submit review
            </button>
          </form>
        )}
      {booking.reviews.map((review) => (
        <div key={review.id} className="mt-4 border-t border-slate-100 pt-3">
          <p className="text-xs font-medium">
            Student review · {review.rating}/5
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
            {review.comment}
          </p>
        </div>
      ))}
    </article>
  );
}
export function MySessions() {
  const { bookings, loading, error, refresh } = useBookings();
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold">Your sessions</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">
        Manage requests, cancel upcoming sessions, confirm attendance and leave
        a review.
      </p>
      {error && (
        <p role="alert" className="mt-4 text-sm text-rose-700">
          {error}
        </p>
      )}
      <div className="mt-5 space-y-4">
        {loading ? (
          <p role="status">Loading sessions…</p>
        ) : bookings.length ? (
          bookings.map((booking) => (
            <SessionCard key={booking.id} booking={booking} refresh={refresh} />
          ))
        ) : (
          <p className="text-sm text-slate-500">
            No sessions yet. Find an offering to request a time slot.
          </p>
        )}
      </div>
    </section>
  );
}
export default function BookingRequests({
  onUpdated,
}: {
  onUpdated: () => void;
}) {
  const { user } = useAuth();
  const { bookings, loading, error, refresh } = useBookings();
  const received = bookings.filter((booking) => booking.mentorId === user?.id);
  return (
    <section className="clay-card rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex justify-between gap-4">
        <h2 className="text-lg font-semibold">Student session requests</h2>
        <button onClick={refresh} className="text-xs text-indigo-700">
          Refresh
        </button>
      </div>
      <p className="mt-2 text-xs leading-6 text-slate-500">
        Accept or decline requests. Notices are saved in private chat. This list
        refreshes every 5 seconds.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {error}
        </p>
      )}
      <div className="mt-5 space-y-4">
        {loading ? (
          <p role="status">Loading requests…</p>
        ) : received.length ? (
          received.map((booking) => (
            <SessionCard
              key={booking.id}
              booking={booking}
              refresh={() => {
                refresh();
                onUpdated();
              }}
            />
          ))
        ) : (
          <p className="text-sm text-slate-500">No session requests yet.</p>
        )}
      </div>
    </section>
  );
}
export function AvailabilityManager({
  posts,
}: {
  posts: { id: string; title: string; status: string; pricingType: string }[];
}) {
  const { user } = useAuth();
  const [slots, setSlots] = useState<SessionSlotItem[]>([]);
  const [slotsOwner, setSlotsOwner] = useState("");
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = posts.filter(
    (post) => post.status === "ACTIVE" && post.pricingType === "FREE",
  );
  const postId = active.some((post) => post.id === selected)
    ? selected
    : active[0]?.id || "";
  useEffect(() => {
    let ignore = false;
    if (!user) return;
    void fetch("/api/bookings/slots?mine=1", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!ignore) {
          setSlots(data.slots);
          setSlotsOwner(user.id);
        }
      })
      .catch(() => {
        if (!ignore) setError("Unable to load availability. Please refresh.");
      });
    return () => {
      ignore = true;
    };
  }, [user, revision]);
  async function change(method: "POST" | "DELETE", body?: object, id?: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/bookings/slots${id ? `?id=${id}` : ""}`,
        {
          method,
          headers: { "Content-Type": "application/json" },
          body: body ? JSON.stringify(body) : undefined,
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Unable to update availability");
      setRevision((current) => current + 1);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to update availability",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="clay-card rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex justify-between">
        <h2 className="text-lg font-semibold">Bookable time slots</h2>
        <button
          onClick={() => setRevision((current) => current + 1)}
          className="text-xs text-indigo-700"
        >
          Refresh
        </button>
      </div>
      <p className="mt-2 text-xs leading-6 text-slate-500">
        Publish a free offering, then add times you can attend. Times use your
        device’s local timezone. Overlapping slots and reservations are blocked.
      </p>
      {error && (
        <p role="alert" className="my-4 text-sm text-rose-700">
          {error}
        </p>
      )}
      {postId ? (
        <form
          className="mt-5 grid gap-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const start = new Date(String(data.get("start")));
            if (Number.isNaN(start.getTime())) {
              setError("Choose a valid date");
              return;
            }
            void change("POST", {
              postId,
              startsAt: start.toISOString(),
              endsAt: new Date(
                start.getTime() + Number(data.get("minutes")) * 60000,
              ).toISOString(),
            });
          }}
        >
          <label className="text-xs font-medium">
            Offering
            <select
              value={postId}
              onChange={(event) => setSelected(event.target.value)}
              className={field}
            >
              {active.map((post) => (
                <option key={post.id} value={post.id}>
                  {post.title}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium">
            Starts (local time)
            <input
              name="start"
              type="datetime-local"
              required
              className={field}
            />
          </label>
          <label className="text-xs font-medium">
            Duration
            <select name="minutes" className={field}>
              {[15, 30, 45, 60, 90, 120].map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} minutes
                </option>
              ))}
            </select>
          </label>
          <button disabled={busy} className={`${button} self-end`}>
            Add time slot
          </button>
        </form>
      ) : (
        <p className="mt-5 text-sm text-slate-500">
          Create or activate a free offering to add time slots.
        </p>
      )}
      <ul className="mt-6 divide-y divide-slate-100">
        {(slotsOwner === user?.id ? slots : []).map((slot) => (
          <li
            key={slot.id}
            className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs"
          >
            <div>
              <p className="font-medium">{slot.post?.title}</p>
              <p className="mt-2 text-slate-500">
                {new Date(slot.startsAt).toLocaleString()} –{" "}
                {new Date(slot.endsAt).toLocaleTimeString()}
              </p>
            </div>
            {slot.reserved ? (
              <span className="text-indigo-700">Reserved</span>
            ) : (
              <button
                disabled={busy}
                onClick={() => void change("DELETE", undefined, slot.id)}
                className="text-rose-700"
              >
                Remove slot
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
