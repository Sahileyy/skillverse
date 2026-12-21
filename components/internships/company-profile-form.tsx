"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-context";
import type { CompanyView } from "@/lib/validations/internship";

export default function CompanyProfileForm({
  company,
  onSaved,
}: {
  company?: CompanyView;
  onSaved: () => void;
}) {
  const { refreshUser } = useAuth();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const profile = {
      name: form.get("name"),
      website: form.get("website"),
      description: form.get("description"),
      location: form.get("location"),
      registrationNumber: form.get("registrationNumber"),
    };
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/companies", {
        method: company ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          company
            ? { ...profile, expectedUpdatedAt: company.updatedAt }
            : {
                company: profile,
                contactName: form.get("contactName"),
                email: form.get("email"),
                password: form.get("password"),
                authorized: form.get("authorized") === "yes",
              },
        ),
        signal: AbortSignal.timeout(40000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save company");
      await refreshUser();
      onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save company. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={submit}
      className="internship-form clay-card rounded-2xl border border-slate-200 p-6 sm:p-8"
    >
      <h2 className="text-xl font-semibold">
        {company ? "Company profile" : "Create your company account"}
      </h2>
      <p className="text-sm leading-6 text-slate-500">
        An admin reviews your legal registration and public company details
        before you can post. Your registration number and account email stay
        private to you and administrators.
      </p>
      <fieldset
        disabled={busy || company?.status === "SUSPENDED"}
        className="grid gap-5 sm:grid-cols-2"
      >
        {!company && (
          <>
            <label>
              Contact person
              <input
                name="contactName"
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
              />
            </label>
            <label>
              Company email
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
              />
            </label>
            <label className="sm:col-span-2">
              Password (10–72 characters)
              <input
                name="password"
                type="password"
                required
                minLength={10}
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
          </>
        )}
        <label>
          Legal company name
          <input
            name="name"
            required
            minLength={2}
            maxLength={120}
            defaultValue={company?.name}
            autoComplete="organization"
          />
        </label>
        <label>
          Public website (HTTPS)
          <input
            name="website"
            type="url"
            required
            maxLength={300}
            placeholder="https://"
            defaultValue={company?.website}
          />
        </label>
        <label>
          Registration number & jurisdiction
          <input
            name="registrationNumber"
            required
            minLength={3}
            maxLength={100}
            defaultValue={company?.registrationNumber}
          />
        </label>
        <label>
          Registered location
          <input
            name="location"
            required
            minLength={2}
            maxLength={160}
            defaultValue={company?.location}
          />
        </label>
        <label className="sm:col-span-2">
          About the company
          <textarea
            name="description"
            required
            minLength={40}
            maxLength={3000}
            rows={4}
            defaultValue={company?.description}
          />
        </label>
        {company && (
          <p className="sm:col-span-2 text-xs leading-6 text-slate-500">
            Changing these details resets approval to pending and closes open
            listings. After approval, reopen the listings you still want to
            offer.
          </p>
        )}
        {!company && (
          <label className="sm:col-span-2 flex items-start gap-3">
            <input
              type="checkbox"
              name="authorized"
              value="yes"
              required
              className="mt-1"
            />
            I am authorized to represent this company. I will use applicants’
            information only for this recruitment, follow applicable employment
            rules, and never charge application or placement fees.
          </label>
        )}
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
      <button
        disabled={busy || company?.status === "SUSPENDED"}
        className="internship-primary"
      >
        {busy
          ? "Submitting…"
          : company
            ? "Save & submit for review"
            : "Register for admin review"}
      </button>
    </form>
  );
}
