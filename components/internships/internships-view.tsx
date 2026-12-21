"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-context";
import InternshipCard from "@/components/internships/internship-card";
import type { InternshipView } from "@/lib/validations/internship";

export default function InternshipsView() {
  const { user } = useAuth();
  const [listings, setListings] = useState<InternshipView[] | null>(null);
  const [query, setQuery] = useState(""),
    [draft, setDraft] = useState("");
  const [page, setPage] = useState(1),
    [revision, setRevision] = useState(0);
  const [more, setMore] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    let ignore = false;
    fetch(`/api/internships?q=${encodeURIComponent(query)}&page=${page}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!ignore) {
          setListings(data.internships);
          setMore(data.hasMore);
          setError("");
        }
      })
      .catch(() => {
        if (!ignore)
          setError("Unable to load internships. Please refresh to retry.");
      });
    return () => {
      ignore = true;
    };
  }, [query, page, revision]);
  function search(event: FormEvent) {
    event.preventDefault();
    setListings(null);
    setPage(1);
    setQuery(draft.trim());
    setRevision((value) => value + 1);
  }
  return (
    <div className="internship-area space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-slate-100 pb-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">
            Your next step
          </p>
          <h1 className="mt-4 text-4xl font-medium tracking-tight sm:text-5xl">
            Put your skills to work.
          </h1>
          <p className="mt-5 text-sm leading-7 text-slate-500">
            Explore internships from admin-reviewed companies. Apply with your
            profile and resume, then follow every decision in your applications.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {(user?.role === "STUDENT" || user?.role === "MENTOR") && (
            <Link
              href="/internships/applications"
              className="internship-secondary"
            >
              My applications
            </Link>
          )}
          <Link href="/company" className="internship-primary">
            {user?.role === "COMPANY" ? "Company workspace" : "Hiring interns?"}
          </Link>
        </div>
      </header>
      <form
        onSubmit={search}
        className="internship-form flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <label className="flex-1">
          Search roles, companies or an exact skill
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={100}
            placeholder="Search internships…"
          />
        </label>
        <button className="internship-primary">Search</button>
      </form>
      <p className="text-xs leading-6 text-slate-500">
        Applications are free. Company review does not guarantee an offer or
        stipend payment. Never pay recruitment fees. XP is not used to rank
        applicants.
      </p>
      {error ? (
        <div role="alert" className="internship-notice">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setRevision((value) => value + 1)}
            className="mt-3 underline"
          >
            Retry
          </button>
        </div>
      ) : listings === null ? (
        <p role="status" className="text-sm text-slate-500">
          Loading internships…
        </p>
      ) : listings.length ? (
        <div className="grid gap-5 md:grid-cols-2">
          {listings.map((listing) => (
            <InternshipCard key={listing.id} listing={listing} />
          ))}
        </div>
      ) : (
        <div className="internship-notice">
          <h2 className="font-semibold">
            No open internships{query ? " match this search" : " yet"}.
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Only real, open listings from approved companies appear here.
          </p>
        </div>
      )}
      <div className="flex items-center gap-4 text-sm">
        <button
          type="button"
          disabled={page === 1}
          onClick={() => {
            setListings(null);
            setPage((value) => value - 1);
          }}
          className="internship-secondary"
        >
          Previous
        </button>
        <span>Page {page}</span>
        <button
          type="button"
          disabled={!more || Boolean(error)}
          onClick={() => {
            setListings(null);
            setPage((value) => value + 1);
          }}
          className="internship-secondary"
        >
          Next
        </button>
      </div>
    </div>
  );
}
