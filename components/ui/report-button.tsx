"use client";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-context";
import { useLoginModal } from "@/components/auth/login-modal-provider";
export function ReportButton({
  targetId,
  targetType,
}: {
  targetId: string;
  targetType: "USER" | "POST" | "PROJECT_POST" | "MESSAGE";
}) {
  const { user } = useAuth();
  const login = useLoginModal();
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetId,
          targetType,
          reason: new FormData(event.currentTarget).get("reason"),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to send report");
      setMessage(data.message);
      setOpen(false);
    } catch (cause) {
      setMessage(
        cause instanceof Error ? cause.message : "Unable to send report",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-3 text-xs">
      <button
        type="button"
        onClick={() => {
          if (!user) login();
          else setOpen((current) => !current);
        }}
        className="text-slate-500 underline underline-offset-4"
      >
        Report a concern
      </button>
      {open && (
        <form onSubmit={submit} className="mt-3 space-y-3">
          <label className="block font-medium">
            Tell the moderation team what happened
            <textarea
              name="reason"
              required
              minLength={10}
              maxLength={2000}
              className="mt-2 block w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900"
            />
          </label>
          <button
            disabled={busy}
            className="rounded-lg bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
          >
            {busy ? "Sending…" : "Send report"}
          </button>
        </form>
      )}
      {message && (
        <p role="status" className="mt-3 leading-6">
          {message}
        </p>
      )}
    </div>
  );
}
