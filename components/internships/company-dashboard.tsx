"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-context";
import { useLoginModal } from "@/components/auth/login-modal-provider";
import CompanyProfileForm from "@/components/internships/company-profile-form";
import InternshipCard from "@/components/internships/internship-card";
import InternshipEditor from "@/components/internships/internship-editor";
import ApplicationList from "@/components/internships/application-list";
import type { CompanyView, InternshipView } from "@/lib/validations/internship";

export default function CompanyDashboard() {
  const { user, isLoading, logout } = useAuth();
  const login = useLoginModal();
  const [company, setCompany] = useState<CompanyView | null>(null),
    [listings, setListings] = useState<InternshipView[]>([]);
  const [page, setPage] = useState(1),
    [more, setMore] = useState(false),
    [revision, setRevision] = useState(0),
    [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  const [tab, setTab] = useState<"listings" | "profile">("listings");
  const [editor, setEditor] = useState<InternshipView | "new" | null>(null),
    [selected, setSelected] = useState<InternshipView | null>(null);
  useEffect(() => {
    if (user?.role !== "COMPANY") return;
    let ignore = false;
    Promise.all([
      fetch("/api/companies", { cache: "no-store" }),
      fetch(`/api/internships?mine=1&page=${page}`, { cache: "no-store" }),
    ])
      .then(async (responses) => {
        const [profile, listingData] = await Promise.all(
          responses.map((response) => response.json()),
        );
        if (!responses[0].ok || !responses[1].ok)
          throw new Error(profile.error || listingData.error);
        if (!ignore) {
          setCompany(profile.company);
          setListings(listingData.internships);
          setMore(listingData.hasMore);
          setLoaded(true);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (!ignore)
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load company workspace.",
          );
      });
    return () => {
      ignore = true;
    };
  }, [user, page, revision]);
  function refresh() {
    setSelected(null);
    setEditor(null);
    setRevision((value) => value + 1);
  }
  async function changeStatus(listing: InternshipView) {
    if (busy) return;
    setBusy(listing.id);
    setError("");
    try {
      const response = await fetch("/api/internships", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: listing.id,
          status: listing.status === "OPEN" ? "CLOSED" : "OPEN",
          expectedUpdatedAt: listing.updatedAt,
        }),
        signal: AbortSignal.timeout(40000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update listing.",
      );
    } finally {
      setBusy("");
    }
  }
  if (isLoading) return <p role="status">Checking account…</p>;
  return (
    <div className="internship-area space-y-8">
      <header className="border-b border-slate-100 pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">
          Company workspace
        </p>
        <h1 className="mt-4 text-4xl font-medium tracking-tight">
          Find people. Build potential.
        </h1>
        <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-500">
          Register your company, get reviewed, then publish real opportunities
          and manage applications in one place.
        </p>
      </header>
      {!user ? (
        <>
          <div className="internship-notice flex flex-wrap items-center justify-between gap-4">
            <p>Already registered? Sign in with your company email.</p>
            <button
              type="button"
              onClick={login}
              className="internship-secondary"
            >
              Sign in
            </button>
          </div>
          <CompanyProfileForm onSaved={refresh} />
        </>
      ) : user.role !== "COMPANY" ? (
        <div className="internship-notice">
          <p>
            You are signed in as {user.role.toLowerCase()}. Company accounts are
            separate from learning and admin accounts.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void logout()}
              className="internship-primary"
            >
              Sign out to register a company
            </button>
            <Link href="/internships" className="internship-secondary">
              Browse internships
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Company sections" className="flex gap-2">
              {(["listings", "profile"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setTab(value);
                    setSelected(null);
                    setEditor(null);
                  }}
                  aria-pressed={tab === value}
                  className={
                    tab === value
                      ? "internship-primary"
                      : "internship-secondary"
                  }
                >
                  {value === "listings"
                    ? "Listings & applicants"
                    : "Company profile"}
                </button>
              ))}
            </nav>
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={refresh}
              className="internship-secondary"
            >
              Refresh status
            </button>
          </div>
          {error ? (
            <p role="alert" className="internship-notice text-rose-700">
              {error} Refresh status to retry.
            </p>
          ) : !loaded ? (
            <p role="status">Loading workspace…</p>
          ) : !company ? (
            <p role="alert">
              No company profile is attached to this account. Contact an
              administrator.
            </p>
          ) : (
            <>
              <div className="internship-notice">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-semibold">{company.name}</h2>
                  <span className="text-xs font-semibold text-indigo-700">
                    {company.status}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-500">
                  {company.status === "APPROVED"
                    ? "Your company can publish listings and review applicants."
                    : company.status === "PENDING"
                      ? "Waiting for admin review. Posting and applicant access are disabled until approval."
                      : "Posting and applicant access are disabled. Review the admin note below."}
                </p>
                {company.reviewNotes && (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6">
                    Admin note: {company.reviewNotes}
                  </p>
                )}
              </div>
              {tab === "profile" ? (
                <CompanyProfileForm
                  key={company.updatedAt}
                  company={company}
                  onSaved={refresh}
                />
              ) : editor ? (
                <InternshipEditor
                  key={editor === "new" ? "new" : editor.id}
                  listing={editor === "new" ? undefined : editor}
                  onSaved={refresh}
                  onCancel={() => setEditor(null)}
                />
              ) : selected ? (
                <section className="space-y-6">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="text-sm text-indigo-700"
                  >
                    ← All listings
                  </button>
                  <h2 className="text-2xl font-semibold">
                    Applicants · {selected.title}
                  </h2>
                  <ApplicationList key={selected.id} listingId={selected.id} />
                </section>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <h2 className="text-2xl font-semibold">Your internships</h2>
                    <button
                      type="button"
                      disabled={company.status !== "APPROVED"}
                      onClick={() => setEditor("new")}
                      className="internship-primary"
                    >
                      + New internship
                    </button>
                  </div>
                  {listings.length === 0 ? (
                    <p className="internship-notice">
                      No listings yet. Once approved, publish your first
                      opportunity.
                    </p>
                  ) : (
                    <div className="grid gap-5 md:grid-cols-2">
                      {listings.map((listing) => (
                        <InternshipCard key={listing.id} listing={listing}>
                          <p className="text-xs text-slate-500">
                            {listing._count?.applications ?? 0} application(s)
                          </p>
                          {listing.moderationReason && (
                            <p className="text-xs leading-6 text-rose-700">
                              {listing.moderationReason}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-3">
                            <button
                              type="button"
                              disabled={
                                company.status !== "APPROVED" ||
                                listing.status === "REMOVED"
                              }
                              onClick={() => setSelected(listing)}
                              className="internship-primary"
                            >
                              Review applicants
                            </button>
                            {listing.status !== "REMOVED" && (
                              <>
                                <button
                                  type="button"
                                  disabled={
                                    Boolean(busy) ||
                                    (company.status !== "APPROVED" &&
                                      listing.status !== "OPEN")
                                  }
                                  onClick={() => void changeStatus(listing)}
                                  className="internship-secondary"
                                >
                                  {busy === listing.id
                                    ? "Saving…"
                                    : listing.status === "OPEN"
                                      ? "Close listing"
                                      : "Reopen"}
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    Boolean(listing._count?.applications) ||
                                    company.status !== "APPROVED"
                                  }
                                  onClick={() => setEditor(listing)}
                                  className="internship-secondary"
                                >
                                  Edit terms
                                </button>
                              </>
                            )}
                          </div>
                          <Link
                            href={`/internships/${listing.id}`}
                            className="text-xs text-indigo-700"
                          >
                            View listing →
                          </Link>
                        </InternshipCard>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-4 text-sm">
                    <button
                      type="button"
                      disabled={page === 1}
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
                      disabled={!more}
                      onClick={() => {
                        setLoaded(false);
                        setPage((value) => value + 1);
                      }}
                      className="internship-secondary"
                    >
                      Next
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
