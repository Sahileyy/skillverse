"use client";

import { useRef, useState, type FormEvent } from "react";
import type { InternshipView } from "@/lib/validations/internship";

export default function InternshipEditor({
  listing,
  onSaved,
  onCancel,
}: {
  listing?: InternshipView;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const requestId = useRef<string | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    requestId.current ??= crypto.randomUUID();
    setBusy(true);
    setError("");
    try {
      const input = {
        id: listing?.id || requestId.current,
        ...(listing ? { expectedUpdatedAt: listing.updatedAt } : {}),
        title: form.get("title"),
        description: form.get("description"),
        skills: String(form.get("skills"))
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean),
        eligibility: form.get("eligibility"),
        durationWeeks: Number(form.get("durationWeeks")),
        workMode: form.get("workMode"),
        location: form.get("location"),
        stipendMonthly: Number(form.get("stipendMonthly")),
        currency: form.get("currency"),
        deadline: new Date(String(form.get("deadline"))).toISOString(),
      };
      const response = await fetch("/api/internships", {
        method: listing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(40000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save listing");
      onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save. Retry with the same details.",
      );
    } finally {
      setBusy(false);
    }
  }
  const localDeadline = listing
    ? new Date(
        new Date(listing.deadline).getTime() -
          new Date(listing.deadline).getTimezoneOffset() * 60000,
      )
        .toISOString()
        .slice(0, 16)
    : "";
  return (
    <form
      onSubmit={submit}
      className="internship-form clay-card rounded-2xl border border-slate-200 p-6 sm:p-8"
    >
      <h2 className="text-xl font-semibold">
        {listing ? "Edit internship" : "Publish an internship"}
      </h2>
      <p className="text-sm text-slate-500">
        Use clear, accurate terms. Applying is free. Never ask applicants for a
        fee or deposit.
      </p>
      <fieldset disabled={busy} className="grid gap-5 sm:grid-cols-2">
        <label className="sm:col-span-2">
          Role title
          <input
            name="title"
            required
            minLength={5}
            maxLength={120}
            defaultValue={listing?.title}
          />
        </label>
        <label className="sm:col-span-2">
          Responsibilities & learning opportunities
          <textarea
            name="description"
            required
            minLength={50}
            maxLength={6000}
            rows={5}
            defaultValue={listing?.description}
          />
        </label>
        <label className="sm:col-span-2">
          Required skills (comma separated, up to 15)
          <input
            name="skills"
            required
            maxLength={760}
            defaultValue={listing?.skills.join(", ")}
          />
        </label>
        <label className="sm:col-span-2">
          Eligibility & selection process
          <textarea
            name="eligibility"
            required
            minLength={10}
            maxLength={1500}
            rows={3}
            defaultValue={listing?.eligibility}
          />
        </label>
        <label>
          Duration in weeks
          <input
            name="durationWeeks"
            type="number"
            min={1}
            max={52}
            required
            defaultValue={listing?.durationWeeks ?? 12}
          />
        </label>
        <label>
          Work mode
          <select name="workMode" defaultValue={listing?.workMode ?? "REMOTE"}>
            <option value="REMOTE">Remote</option>
            <option value="HYBRID">Hybrid</option>
            <option value="ONSITE">On site</option>
          </select>
        </label>
        <label>
          Location / remote eligibility
          <input
            name="location"
            required
            minLength={2}
            maxLength={160}
            defaultValue={listing?.location}
            placeholder="e.g. India · remote"
          />
        </label>
        <label>
          Application deadline (your local time)
          <input
            name="deadline"
            type="datetime-local"
            required
            defaultValue={localDeadline}
          />
        </label>
        <label>
          Monthly stipend (0 means unpaid)
          <input
            name="stipendMonthly"
            type="number"
            min={0}
            max={1000000}
            required
            defaultValue={listing?.stipendMonthly ?? 0}
          />
        </label>
        <label>
          Currency
          <select name="currency" defaultValue={listing?.currency ?? "INR"}>
            {["INR", "USD", "EUR", "GBP"].map((currency) => (
              <option key={currency}>{currency}</option>
            ))}
          </select>
        </label>
      </fieldset>
      <p className="text-xs leading-6 text-slate-500">
        Stipends are information supplied by your company. SkillVerse does not
        collect or process payments. Listing terms cannot change after the first
        application.
      </p>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button disabled={busy} className="internship-primary">
          {busy ? "Saving…" : listing ? "Save changes" : "Publish listing"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="internship-secondary"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
