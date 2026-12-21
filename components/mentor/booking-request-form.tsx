"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/auth-context";
import { useLoginModal } from "@/components/auth/login-modal-provider";
import { useBookings } from "@/components/mentor/booking-requests";
import type { MentorDetail } from "@/components/mentor/mentor-profile-view";
import type { SessionSlotItem } from "@/lib/validations/booking";
export default function BookingRequestForm({
  mentorId,
  mentorName,
  posts,
  initialPostId,
}: {
  mentorId: string;
  mentorName: string;
  posts: MentorDetail["posts"];
  initialPostId?: string;
}) {
  const { user } = useAuth();
  const login = useLoginModal();
  const { bookings, loading: bookingsLoading, refresh } = useBookings(mentorId);
  const [postId, setPostId] = useState(
    posts.find((post) => post.id === initialPostId)?.id || posts[0]?.id || "",
  );
  const [slots, setSlots] = useState<SessionSlotItem[]>([]);
  const [slotId, setSlotId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [revision, setRevision] = useState(0);
  const requestId = useRef<string | null>(null);
  const own = bookings.filter((booking) => booking.studentId === user?.id);
  const existing = own.some(
    (booking) =>
      booking.postId === postId &&
      ["PENDING", "ACCEPTED"].includes(booking.status),
  );
  useEffect(() => {
    if (!postId) return;
    let cancelled = false;
    void fetch(`/api/bookings/slots?postId=${encodeURIComponent(postId)}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!cancelled) setSlots(data.slots);
      })
      .catch(() => {
        if (!cancelled)
          setError("Unable to load time slots. Use Refresh to retry.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [postId, revision]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!user) {
      login();
      return;
    }
    setBusy(true);
    setLoading(true);
    setError("");
    setSuccess("");
    requestId.current ??= crypto.randomUUID();
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: requestId.current, postId, slotId }),
        signal: AbortSignal.timeout(40000),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Unable to request this time slot");
      setSuccess(
        "Request sent. Awaiting mentor acceptance. The confirmation and meeting link will arrive in Messages.",
      );
      refresh();
      setSlotId("");
      requestId.current = null;
      setRevision((current) => current + 1);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to send request",
      );
      setRevision((current) => current + 1);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="clay-card rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-semibold">Request a free session</h2>
      <p className="mt-3 text-xs leading-6 text-slate-500">
        Choose a time published by {mentorName}. Confirmation is sent only after
        acceptance. No payments or XP spending.
      </p>
      {error && (
        <p role="alert" className="mt-4 text-sm text-rose-700">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="mt-4 text-sm text-indigo-800">
          {success}
        </p>
      )}
      {own.length > 0 && (
        <div className="mt-5 rounded-xl bg-indigo-50 p-4">
          <p className="text-xs font-medium">
            You have {own.length} session request(s) with this person.
          </p>
          <Link
            href="/profile#sessions"
            className="mt-2 inline-block text-xs font-medium text-indigo-700"
          >
            Manage sessions, completion and reviews →
          </Link>
        </div>
      )}
      {user?.id === mentorId ? (
        <Link
          href="/mentor/dashboard"
          className="mt-5 block text-sm text-indigo-700"
        >
          Manage your slots in the studio →
        </Link>
      ) : user && (user.role === "ADMIN" || user.role === "COMPANY") ? (
        <p className="mt-5 text-sm text-slate-500">
          Use a learning account to request sessions. You can contact this
          person in Messages.
        </p>
      ) : !posts.length ? (
        <p className="mt-5 text-sm text-slate-500">
          No active free offerings are available.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-5 space-y-5">
          <label className="block text-xs font-medium">
            Offering
            <select
              value={postId}
              disabled={busy}
              onChange={(event) => {
                setLoading(true);
                setPostId(event.target.value);
                setSlotId("");
                setSlots([]);
                requestId.current = null;
                setSuccess("");
              }}
              className="mt-2 block w-full rounded-xl border border-slate-200 p-3 text-sm"
            >
              {posts.map((post) => (
                <option key={post.id} value={post.id}>
                  {post.title}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium">
              Published time slots · your local time
            </span>
            <button
              type="button"
              disabled={busy || loading}
              onClick={() => {
                setError("");
                setLoading(true);
                setRevision((current) => current + 1);
              }}
              className="text-xs text-indigo-700"
            >
              Refresh
            </button>
          </div>
          {loading ? (
            <p role="status" className="text-xs text-slate-500">
              Loading availability…
            </p>
          ) : slots.length ? (
            <fieldset className="space-y-2">
              <legend className="sr-only">Select a session time</legend>
              {slots.map((slot) => (
                <label
                  key={slot.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs leading-6 ${slotId === slot.id ? "border-indigo-300 bg-indigo-50" : "border-slate-200"}`}
                >
                  <input
                    required
                    type="radio"
                    name="slot"
                    disabled={busy}
                    checked={slotId === slot.id}
                    onChange={() => {
                      setSlotId(slot.id);
                      requestId.current = null;
                    }}
                    className="mt-1.5"
                  />
                  <span>
                    {new Date(slot.startsAt).toLocaleString()} –{" "}
                    {new Date(slot.endsAt).toLocaleTimeString()}
                  </span>
                </label>
              ))}
            </fieldset>
          ) : (
            <p className="text-sm leading-6 text-slate-500">
              No future slots are available. Message the mentor to ask them to
              publish a time.
            </p>
          )}
          <button
            disabled={
              busy ||
              loading ||
              bookingsLoading ||
              existing ||
              !slots.some((slot) => slot.id === slotId)
            }
            className="w-full rounded-xl bg-indigo-600 p-3 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy
              ? "Sending…"
              : existing
                ? "You already have an active request"
                : user
                  ? "Send session request"
                  : "Sign in to request"}
          </button>
        </form>
      )}
      <Link
        href={`/messages?user=${encodeURIComponent(mentorId)}`}
        className="mt-5 inline-block text-xs font-medium text-indigo-700"
      >
        Message {mentorName} →
      </Link>
    </section>
  );
}
