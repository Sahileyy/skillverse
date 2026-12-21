"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-context";
import { useLoginModal } from "@/components/auth/login-modal-provider";
import {
  applicantProfileSchema,
  type ApplicationView,
} from "@/lib/validations/internship";

function publicLink(value: string | null) {
  try {
    const url = new URL(value || "");
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
function DecisionForm({
  application,
  busy,
  onDecide,
}: {
  application: ApplicationView;
  busy: boolean;
  onDecide: (status: string, note: string) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const status = String(new FormData(event.currentTarget).get("decision"));
    await onDecide(status, note);
  }
  return (
    <form
      onSubmit={submit}
      className="internship-form mt-5 border-t border-slate-100 pt-5"
    >
      <label>
        Decision note (shared with the student)
        <textarea
          required
          minLength={5}
          maxLength={1000}
          rows={2}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          disabled={busy}
          placeholder="Explain the next step or give a respectful reason."
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <select
          name="decision"
          aria-label="Application decision"
          disabled={busy}
          className="max-w-xs"
        >
          {application.status === "APPLIED" ? (
            <option value="SHORTLISTED">Shortlist</option>
          ) : (
            <option value="SELECTED">Select</option>
          )}
          <option value="REJECTED">Reject</option>
        </select>
        <button className="internship-primary" disabled={busy}>
          {busy ? "Saving…" : "Save decision"}
        </button>
      </div>
    </form>
  );
}

export default function ApplicationList({ listingId }: { listingId?: string }) {
  const { user, isLoading } = useAuth();
  const login = useLoginModal();
  const [applications, setApplications] = useState<ApplicationView[] | null>(
    null,
  );
  const [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  const [page, setPage] = useState(1),
    [more, setMore] = useState(false),
    [revision, setRevision] = useState(0);
  const allowed = listingId
    ? user?.role === "COMPANY"
    : user?.role === "STUDENT" || user?.role === "MENTOR";
  useEffect(() => {
    if (!allowed) return;
    let ignore = false;
    const path = listingId
      ? `/api/internships/${listingId}/applications`
      : "/api/internship-applications";
    fetch(`${path}?page=${page}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!ignore) {
          setApplications(data.applications);
          setMore(data.hasMore);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (!ignore)
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load applications.",
          );
      });
    return () => {
      ignore = true;
    };
  }, [allowed, listingId, page, revision]);
  useEffect(() => {
    if (!allowed || busy) return;
    const refresh = () => {
      if (document.visibilityState === "visible")
        setRevision((value) => value + 1);
    };
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      window.removeEventListener("focus", refresh);
      clearInterval(timer);
    };
  }, [allowed, busy]);
  async function update(
    application: ApplicationView,
    status: string,
    note = "",
  ) {
    if (busy) return;
    if (
      status === "WITHDRAWN" &&
      !confirm(
        "Withdraw this application? Your shared profile and resume will be deleted. You cannot reapply to this listing.",
      )
    )
      return;
    setBusy(application.id);
    setError("");
    try {
      const response = await fetch("/api/internship-applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: application.id,
          status,
          ...(status === "WITHDRAWN"
            ? {}
            : { expectedStatus: application.status, note }),
        }),
        signal: AbortSignal.timeout(40000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setRevision((value) => value + 1);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to update application.",
      );
    } finally {
      setBusy("");
    }
  }
  if (isLoading) return <p role="status">Checking account…</p>;
  if (!user)
    return (
      <div className="internship-notice">
        <p>Sign in to see your applications.</p>
        <button
          type="button"
          onClick={login}
          className="internship-primary mt-4"
        >
          Sign in
        </button>
      </div>
    );
  if (!allowed)
    return (
      <p className="internship-notice">
        Use a student account to apply. Company applicants are available in the
        company workspace.
      </p>
    );
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-500">
          {listingId
            ? "Oldest applications first. Review skills yourself; there is no automated ranking."
            : "Status updates refresh every 30 seconds while this page is visible."}
        </p>
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => setRevision((value) => value + 1)}
          className="internship-secondary"
        >
          Refresh
        </button>
      </div>
      {error ? (
        <p role="alert" className="internship-notice text-rose-700">
          {error} Use Refresh to load current data.
        </p>
      ) : applications === null ? (
        <p role="status">Loading applications…</p>
      ) : applications.length === 0 ? (
        <p className="internship-notice">No applications yet.</p>
      ) : (
        applications.map((application) => {
          const parsed = applicantProfileSchema.safeParse(
            application.profileSnapshot,
          );
          const profile = parsed.success ? parsed.data : null;
          const resumeAvailable =
            application.resume &&
            new Date(application.resume.expiresAt) > new Date();
          return (
            <article
              key={application.id}
              className="clay-card rounded-2xl border border-slate-200 p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">
                    {listingId
                      ? "Applicant"
                      : application.internship.company.name}
                  </p>
                  <h3 className="mt-2 text-lg font-semibold">
                    {listingId
                      ? profile?.name || "Withdrawn applicant"
                      : application.internship.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-500">
                    Applied {new Date(application.createdAt).toLocaleString()}
                  </p>
                </div>
                <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800">
                  {application.status}
                </span>
              </div>
              {!listingId && (
                <Link
                  href={`/internships/${application.internship.id}`}
                  className="mt-4 inline-block text-xs font-semibold text-indigo-700"
                >
                  View listing →
                </Link>
              )}
              {!listingId &&
                application.internship.company.status !== "APPROVED" && (
                  <p className="mt-3 text-xs text-rose-700">
                    This company is not currently approved. Its applicant access
                    is disabled.
                  </p>
                )}
              <details className="mt-5">
                <summary className="cursor-pointer text-sm font-medium">
                  {listingId
                    ? "Profile, resume & application"
                    : "Your submitted information & history"}
                </summary>
                {profile && (
                  <div className="mt-4 space-y-3 text-sm leading-6">
                    <p>
                      {profile.headline} · {profile.education}
                    </p>
                    <p>{profile.email}</p>
                    <p>Self-reported skills: {profile.skills.join(", ")}</p>
                    <div className="flex gap-4">
                      {(["githubUrl", "linkedinUrl"] as const).map((key) => {
                        const href = publicLink(profile[key]);
                        return href ? (
                          <a
                            key={key}
                            href={href}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="text-indigo-700 underline"
                          >
                            {key === "githubUrl" ? "GitHub" : "LinkedIn"}
                          </a>
                        ) : null;
                      })}
                    </div>
                    <p className="whitespace-pre-wrap">
                      {application.coverLetter}
                    </p>
                  </div>
                )}
                {resumeAvailable ? (
                  <a
                    href={`/api/internship-applications/${application.id}/resume`}
                    className="internship-secondary mt-4 inline-block"
                  >
                    Download submitted PDF
                  </a>
                ) : (
                  <p className="mt-4 text-xs text-slate-500">
                    Resume{" "}
                    {application.status === "WITHDRAWN"
                      ? "deleted after withdrawal"
                      : "expired or unavailable"}
                    .
                  </p>
                )}
                <ol className="mt-6 space-y-4 border-l border-indigo-100 pl-4">
                  {application.events.map((event) => (
                    <li key={event.id}>
                      <p className="text-xs font-semibold text-indigo-800">
                        {event.status} ·{" "}
                        {new Date(event.createdAt).toLocaleString()}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-500">
                        {event.note}
                      </p>
                    </li>
                  ))}
                </ol>
              </details>
              {listingId &&
                ["APPLIED", "SHORTLISTED"].includes(application.status) && (
                  <DecisionForm
                    key={`${application.id}:${application.status}`}
                    application={application}
                    busy={Boolean(busy)}
                    onDecide={(status, note) =>
                      update(application, status, note)
                    }
                  />
                )}
              {!listingId && application.status !== "WITHDRAWN" && (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => void update(application, "WITHDRAWN")}
                  className="mt-5 text-xs font-semibold text-rose-700 underline"
                >
                  Withdraw & delete shared profile and resume
                </button>
              )}
            </article>
          );
        })
      )}
      <div className="flex items-center gap-4 text-sm">
        <button
          type="button"
          disabled={page === 1 || Boolean(busy)}
          onClick={() => {
            setApplications(null);
            setPage((value) => value - 1);
          }}
          className="internship-secondary"
        >
          Previous
        </button>
        <span>Page {page}</span>
        <button
          type="button"
          disabled={!more || Boolean(error) || Boolean(busy)}
          onClick={() => {
            setApplications(null);
            setPage((value) => value + 1);
          }}
          className="internship-secondary"
        >
          Next
        </button>
      </div>
    </section>
  );
}
