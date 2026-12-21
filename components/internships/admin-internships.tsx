"use client";

import { useEffect, useState } from "react";
import type { CompanyView, InternshipView } from "@/lib/validations/internship";

type ReviewedCompany = CompanyView & {
  user: { name: string; email: string };
  reviews: {
    id: string;
    actorId: string;
    status: string;
    reason: string;
    createdAt: string;
  }[];
};
function CompanyReview({
  company,
  disabled,
  onSave,
}: {
  company: ReviewedCompany;
  disabled: boolean;
  onSave: (status: string, reason: string, verified: boolean) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [verified, setVerified] = useState(false);
  return (
    <article className="clay-card rounded-2xl border border-slate-200 p-6">
      <div className="flex flex-wrap justify-between gap-3">
        <h3 className="text-xl font-semibold">{company.name}</h3>
        <span className="text-xs font-semibold text-indigo-700">
          {company.status}
        </span>
      </div>
      <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-500">
        {company.description}
      </p>
      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-slate-500">Contact person & email</dt>
          <dd className="mt-1">
            {company.user.name} · {company.user.email}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">
            Registration & jurisdiction
          </dt>
          <dd className="mt-1">{company.registrationNumber}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Registered location</dt>
          <dd className="mt-1">{company.location}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Website</dt>
          <dd className="mt-1">
            <a
              href={company.website}
              target="_blank"
              rel="noreferrer noopener"
              className="text-indigo-700 underline"
            >
              Open website ↗
            </a>
          </dd>
        </div>
      </dl>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const status = String(
            new FormData(event.currentTarget).get("status"),
          );
          void onSave(status, reason, verified);
        }}
        className="internship-form mt-6 border-t border-slate-100 pt-5"
      >
        <p className="text-xs leading-6 text-slate-500">
          Check the registration in the relevant official registry and verify
          the contact’s authority using an independently obtained company
          contact. Approval is a platform review, not a legal certification. No
          verification email is sent automatically.
        </p>
        <label>
          Review decision
          <select
            name="status"
            disabled={disabled}
            defaultValue={
              company.status === "PENDING" ? "APPROVED" : "SUSPENDED"
            }
          >
            <option value="APPROVED">Approve</option>
            <option value="REJECTED">Reject</option>
            <option value="SUSPENDED">Suspend</option>
            <option value="PENDING">Return to pending review</option>
          </select>
        </label>
        <label>
          Reason & next steps (visible to company)
          <textarea
            required
            minLength={10}
            maxLength={1000}
            rows={3}
            value={reason}
            disabled={disabled}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={verified}
            disabled={disabled}
            onChange={(event) => setVerified(event.target.checked)}
            className="mt-1"
          />
          I checked the registration, public company details and contact’s
          authority. Required when approving.
        </label>
        <button disabled={disabled} className="internship-primary">
          {disabled ? "Saving…" : "Save review decision"}
        </button>
      </form>
      <details className="mt-5 text-xs">
        <summary className="cursor-pointer font-semibold">
          Review history
        </summary>
        <ol className="mt-4 space-y-3">
          {company.reviews.map((review) => (
            <li key={review.id}>
              <p className="font-semibold">
                {review.status} · {new Date(review.createdAt).toLocaleString()}
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-6 text-slate-500">
                {review.reason}
              </p>
              <p className="text-slate-400">Actor: {review.actorId}</p>
            </li>
          ))}
          {!company.reviews.length && <li>No decisions recorded yet.</li>}
        </ol>
      </details>
    </article>
  );
}
function ModerateListing({
  listing,
  disabled,
  onSave,
}: {
  listing: InternshipView;
  disabled: boolean;
  onSave: (status: string, reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  return (
    <article className="clay-card rounded-2xl border border-slate-200 p-6">
      <p className="text-xs text-slate-500">
        {listing.company.name} · {listing.company.status}
      </p>
      <h3 className="mt-2 text-lg font-semibold">{listing.title}</h3>
      <p className="mt-3 text-xs text-indigo-700">{listing.status}</p>
      <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-500">
        {listing.description}
      </p>
      <p className="mt-3 text-sm">Eligibility: {listing.eligibility}</p>
      {listing.moderationReason && (
        <p className="mt-4 text-xs text-rose-700">{listing.moderationReason}</p>
      )}
      <form
        className="internship-form mt-5"
        onSubmit={(event) => {
          event.preventDefault();
          void onSave(
            listing.status === "REMOVED" ? "CLOSED" : "REMOVED",
            reason,
          );
        }}
      >
        <label>
          Moderation reason
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            disabled={disabled}
            minLength={10}
            maxLength={1000}
            required
            rows={2}
          />
        </label>
        <p className="text-xs leading-6 text-slate-500">
          Removal hides the listing and disables company access to its
          applicants. Existing students retain their history and withdrawal
          access. Restored listings stay closed until the company reopens them.
        </p>
        <button disabled={disabled} className="internship-secondary">
          {listing.status === "REMOVED"
            ? "Restore as closed"
            : "Remove listing"}
        </button>
      </form>
    </article>
  );
}

export default function AdminInternships() {
  const [tab, setTab] = useState<"companies" | "internships">("companies"),
    [status, setStatus] = useState("PENDING");
  const [companies, setCompanies] = useState<ReviewedCompany[]>([]),
    [listings, setListings] = useState<InternshipView[]>([]);
  const [page, setPage] = useState(1),
    [more, setMore] = useState(false),
    [revision, setRevision] = useState(0),
    [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  useEffect(() => {
    let ignore = false;
    fetch(`/api/admin/${tab}?page=${page}&status=${status}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!ignore) {
          setCompanies(data.companies || []);
          setListings(data.internships || []);
          setMore(data.hasMore);
          setLoaded(true);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (!ignore)
          setError(
            cause instanceof Error ? cause.message : "Unable to load reviews.",
          );
      });
    return () => {
      ignore = true;
    };
  }, [tab, status, page, revision]);
  async function save(id: string, input: Record<string, unknown>) {
    if (busy) return;
    setBusy(id);
    setError("");
    try {
      const response = await fetch(`/api/admin/${tab}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...input }),
        signal: AbortSignal.timeout(40000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setRevision((value) => value + 1);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save decision.",
      );
    } finally {
      setBusy("");
    }
  }
  return (
    <section className="internship-area space-y-6">
      <div className="flex flex-wrap justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">
            Company review & internships
          </h2>
          <p className="mt-3 text-sm text-slate-500">
            Manual company verification and listing moderation. Private resumes
            are available only to their applicant and receiving company.
          </p>
        </div>
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => setRevision((value) => value + 1)}
          className="internship-secondary"
        >
          Refresh
        </button>
      </div>
      <div className="flex flex-wrap gap-3">
        {(["companies", "internships"] as const).map((value) => (
          <button
            key={value}
            type="button"
            disabled={Boolean(busy)}
            onClick={() => {
              setTab(value);
              setPage(1);
              setLoaded(false);
            }}
            className={
              tab === value ? "internship-primary" : "internship-secondary"
            }
          >
            {value === "companies" ? "Company accounts" : "All listings"}
          </button>
        ))}
        {tab === "companies" && (
          <select
            aria-label="Company review status"
            value={status}
            disabled={Boolean(busy)}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
              setLoaded(false);
            }}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm"
          >
            {["PENDING", "APPROVED", "REJECTED", "SUSPENDED", "ALL"].map(
              (value) => (
                <option key={value}>{value}</option>
              ),
            )}
          </select>
        )}
      </div>
      {error ? (
        <p role="alert" className="internship-notice text-rose-700">
          {error} Refresh before trying again.
        </p>
      ) : !loaded ? (
        <p role="status">Loading…</p>
      ) : tab === "companies" ? (
        companies.length ? (
          companies.map((company) => (
            <CompanyReview
              key={`${company.id}:${company.updatedAt}`}
              company={company}
              disabled={Boolean(busy)}
              onSave={(reviewStatus, reason, verified) =>
                save(company.id, {
                  status: reviewStatus,
                  reason,
                  verified,
                  expectedUpdatedAt: company.updatedAt,
                })
              }
            />
          ))
        ) : (
          <p className="internship-notice">
            No companies in this review queue.
          </p>
        )
      ) : listings.length ? (
        listings.map((listing) => (
          <ModerateListing
            key={`${listing.id}:${listing.updatedAt}`}
            listing={listing}
            disabled={Boolean(busy)}
            onSave={(listingStatus, reason) =>
              save(listing.id, {
                status: listingStatus,
                reason,
                expectedUpdatedAt: listing.updatedAt,
              })
            }
          />
        ))
      ) : (
        <p className="internship-notice">No internship listings yet.</p>
      )}
      <div className="flex items-center gap-4 text-sm">
        <button
          type="button"
          disabled={page === 1 || Boolean(busy)}
          onClick={() => {
            setLoaded(false);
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
            setLoaded(false);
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
