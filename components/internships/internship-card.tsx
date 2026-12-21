"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";
import type { InternshipView } from "@/lib/validations/internship";

export function stipendLabel(
  listing: Pick<InternshipView, "stipendMonthly" | "currency">,
) {
  return listing.stipendMonthly === 0
    ? "Unpaid"
    : `${listing.currency} ${listing.stipendMonthly.toLocaleString()} / month`;
}
export default function InternshipCard({
  listing,
  children,
}: {
  listing: InternshipView;
  children?: ReactNode;
}) {
  const [now] = useState(() => Date.now());
  const expired = new Date(listing.deadline).getTime() <= now;
  return (
    <article className="clay-card flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="font-semibold text-indigo-700">
          {listing.company.name}
        </span>
        <span className="rounded-full bg-slate-50 px-3 py-1.5 text-slate-600">
          {listing.status === "OPEN" && expired
            ? "Deadline passed"
            : listing.status}
        </span>
      </div>
      <h2 className="text-xl font-semibold leading-7">
        <Link
          href={`/internships/${listing.id}`}
          className="hover:text-indigo-700"
        >
          {listing.title}
        </Link>
      </h2>
      <p className="line-clamp-3 text-sm leading-6 text-slate-500">
        {listing.description}
      </p>
      <div className="flex flex-wrap gap-2">
        {listing.skills.map((skill) => (
          <span
            key={skill}
            className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs text-indigo-800"
          >
            {skill}
          </span>
        ))}
      </div>
      <dl className="mt-auto grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 text-sm">
        <div>
          <dt className="text-xs text-slate-500">Commitment</dt>
          <dd className="mt-1">
            {listing.durationWeeks} weeks · {listing.workMode.toLowerCase()}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Stipend</dt>
          <dd className="mt-1">{stipendLabel(listing)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Location</dt>
          <dd className="mt-1">{listing.location}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Apply before</dt>
          <dd className="mt-1">
            {new Date(listing.deadline).toLocaleDateString()}
          </dd>
        </div>
      </dl>
      {children || (
        <Link
          href={`/internships/${listing.id}`}
          className="internship-secondary text-center"
        >
          View internship →
        </Link>
      )}
    </article>
  );
}
