"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-context";
import { useLoginModal } from "@/components/auth/login-modal-provider";
import { ReportButton } from "@/components/ui/report-button";
import { stipendLabel } from "@/components/internships/internship-card";
import type { InternshipView } from "@/lib/validations/internship";

export default function InternshipDetail({ id }: { id: string }) {
  const { user, isLoading } = useAuth();
  const login = useLoginModal();
  const [listing, setListing] = useState<InternshipView | null>(null),
    [application, setApplication] = useState<{
      id: string;
      status: string;
    } | null>(null);
  const [error, setError] = useState(""),
    [submitError, setSubmitError] = useState(""),
    [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    if (isLoading) return;
    let ignore = false;
    fetch(`/api/internships/${id}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!ignore) {
          setListing(data.internship);
          setApplication(data.application);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (!ignore)
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load internship.",
          );
      });
    return () => {
      ignore = true;
    };
  }, [id, user?.id, isLoading, revision]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setSubmitError("");
    const form = new FormData(event.currentTarget);
    const resume = form.get("resume");
    if (!(resume instanceof File) || resume.size > 1024 * 1024) {
      setSubmitError("Choose a PDF of 1 MB or less.");
      setBusy(false);
      return;
    }
    try {
      const response = await fetch(`/api/internships/${id}/applications`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(40000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setApplication(data.application);
    } catch (cause) {
      setSubmitError(
        cause instanceof Error
          ? cause.message
          : "Submission failed. Try again; retries do not create duplicate applications.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <div role="alert" className="internship-area internship-notice">
        <p>{error}</p>
        <button
          type="button"
          onClick={() => setRevision((value) => value + 1)}
          className="internship-secondary mt-4"
        >
          Retry
        </button>
      </div>
    );
  if (!listing) return <p role="status">Loading internship…</p>;
  const open =
    listing.status === "OPEN" &&
    listing.company.status === "APPROVED" &&
    new Date(listing.deadline) > new Date();
  return (
    <div className="internship-area space-y-8">
      <Link href="/internships" className="text-sm text-indigo-700">
        ← Browse internships
      </Link>
      <header className="border-b border-slate-100 pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-indigo-700">
          {listing.company.name} ·{" "}
          {listing.company.status === "APPROVED"
            ? "Admin-reviewed company"
            : listing.company.status}
        </p>
        <h1 className="mt-4 text-4xl font-medium leading-tight tracking-tight">
          {listing.title}
        </h1>
        <p className="mt-5 text-sm text-slate-500">
          {listing.location} · {listing.workMode.toLowerCase()} ·{" "}
          {listing.durationWeeks} weeks · {stipendLabel(listing)}
        </p>
        <p className="mt-3 text-xs text-slate-500">
          Apply before {new Date(listing.deadline).toLocaleString()} ·{" "}
          {open ? "Applications open" : "Not accepting applications"}
        </p>
      </header>
      <div className="grid items-start gap-8 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-8">
          <section>
            <h2 className="text-xl font-semibold">The opportunity</h2>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-600">
              {listing.description}
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold">Skills you’ll use</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {listing.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>
          <section>
            <h2 className="text-xl font-semibold">Eligibility & process</h2>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-600">
              {listing.eligibility}
            </p>
          </section>
          <section className="clay-card rounded-2xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold">
              About {listing.company.name}
            </h2>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-600">
              {listing.company.description}
            </p>
            <a
              href={listing.company.website}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-4 inline-block text-sm text-indigo-700 underline"
            >
              Company website ↗
            </a>
            <p className="mt-4 text-xs leading-6 text-slate-500">
              Admin review is not a guarantee of employment or stipend payment.
              Never pay application fees. To report an issue, include this
              listing’s title in your report.
            </p>
            {user?.id !== listing.company.userId && (
              <ReportButton
                targetId={listing.company.userId}
                targetType="USER"
              />
            )}
          </section>
        </div>
        <aside className="clay-card rounded-2xl border border-slate-200 p-6 sm:p-8">
          <h2 className="text-2xl font-semibold">
            {application ? "Application received" : "Make your introduction."}
          </h2>
          {application ? (
            <div className="mt-5 space-y-4">
              <p className="text-sm leading-7">
                Current status: <strong>{application.status}</strong>.{" "}
                {application.status === "APPLIED" &&
                  "The company will review your application before making a decision."}
              </p>
              <Link
                href="/internships/applications"
                className="internship-primary inline-block"
              >
                Track application & history
              </Link>
            </div>
          ) : !open ? (
            <p className="mt-5 text-sm text-slate-500">
              This opportunity is closed, past its deadline, or unavailable
              during a company review.
            </p>
          ) : !user ? (
            <div className="mt-5">
              <p className="text-sm text-slate-500">
                Sign in as a student to apply with your profile and PDF resume.
              </p>
              <button
                type="button"
                onClick={login}
                className="internship-primary mt-5"
              >
                Sign in to apply
              </button>
            </div>
          ) : user.role !== "STUDENT" ? (
            <p className="mt-5 text-sm leading-7 text-slate-500">
              Applications are available to student accounts. Use your student
              account to apply.
            </p>
          ) : (
            <form onSubmit={submit} className="internship-form mt-5">
              <p className="text-sm leading-6 text-slate-500">
                Your name, account email, headline, education, self-reported
                skills, GitHub and LinkedIn links are copied from your profile
                when you submit. XP and private assessment results are not
                shared.
              </p>
              <Link
                href="/profile"
                className="text-xs font-semibold text-indigo-700 underline"
              >
                Review or complete your profile first →
              </Link>
              <fieldset disabled={busy} className="space-y-5">
                <label>
                  Why are you interested?
                  <textarea
                    name="coverLetter"
                    required
                    minLength={30}
                    maxLength={2500}
                    rows={5}
                  />
                </label>
                <label>
                  Resume (PDF, maximum 1 MB)
                  <input
                    name="resume"
                    type="file"
                    accept=".pdf,application/pdf"
                    required
                  />
                </label>
                <p className="text-xs leading-6 text-slate-500">
                  The receiving company can download your resume for 90 days.
                  Withdraw at any time to delete your shared profile and resume.
                  A company may retain a copy it has already downloaded. Only
                  one application per listing is allowed.
                </p>
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    name="consent"
                    value="yes"
                    required
                    className="mt-1"
                  />
                  I agree to share this profile snapshot and resume with{" "}
                  {listing.company.name} for this application.
                </label>
              </fieldset>
              {submitError && (
                <p role="alert" className="text-sm text-rose-700">
                  {submitError}
                </p>
              )}
              <button disabled={busy} className="internship-primary w-full">
                {busy ? "Submitting…" : "Submit application"}
              </button>
              <p className="text-xs text-slate-500">
                Applying is free. Submission does not mean selection.
              </p>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
