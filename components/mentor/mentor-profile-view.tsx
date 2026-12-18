"use client";

import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/components/auth/auth-context";
import { ReportButton } from "@/components/ui/report-button";
import BookingRequestForm from "@/components/mentor/booking-request-form";

export type MentorDetail = {
  id: string;
  name: string;
  image: string | null;
  role: "MENTOR" | "STUDENT";
  profile: {
    headline: string | null;
    bio: string | null;
    education: string | null;
    skills: string[];
    timezone: string;
    mentorLevel: string | null;
    mentorScore: number | null;
    githubUrl: string | null;
    linkedinUrl: string | null;
  } | null;
  posts: {
    id: string;
    title: string;
    description: string;
    skillName: string;
    pricingType: "FREE" | "PAID";
    priceAmount: number | null;
    availability: string | null;
  }[];
  completedSessions: number;
  rating: number | null;
  reviewCount: number;
  reviews: {
    id: string;
    author: string;
    sessionTitle: string;
    rating: number;
    comment: string;
    createdAt: string;
  }[];
};

export default function MentorProfileView({
  mentor,
  initialPostId,
}: {
  mentor: MentorDetail;
  initialPostId?: string;
}) {
  const { user } = useAuth();
  const isOwner = user?.id === mentor.id;
  return (
    <div className="workspace-view mentor-view">
      <div className="mx-auto max-w-6xl">
        <nav
          aria-label="Breadcrumb"
          className="view-breadcrumb mb-6 flex gap-2 text-xs text-slate-500"
        >
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href="/search">Find mentors</Link>
          <span>/</span>
          <span className="text-slate-900">{mentor.name}</span>
        </nav>
        <div className="mentor-profile-layout grid gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="mentor-profile-main space-y-8">
            <section className="mentor-profile-intro">
              <div className="flex items-center gap-4">
                {mentor.image ? (
                  <Image
                    src={mentor.image}
                    alt={mentor.name}
                    width={80}
                    height={80}
                    unoptimized
                    className="size-20 rounded-2xl object-cover"
                  />
                ) : (
                  <span className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-2xl font-bold text-indigo-700">
                    {mentor.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="text-xs font-semibold text-indigo-600">
                    {mentor.role === "MENTOR" ? "Mentor" : "Student peer"}
                  </p>
                  <h1 className="mt-1 text-2xl font-bold">{mentor.name}</h1>
                  {mentor.profile?.headline && (
                    <p className="mt-1 text-sm text-slate-500">
                      {mentor.profile.headline}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-4 text-xs text-slate-500">
                <span>{mentor.completedSessions} completed sessions</span>
                <span>
                  {mentor.reviewCount
                    ? `${mentor.rating?.toFixed(1)} / 5 · ${mentor.reviewCount} reviews`
                    : "No reviews yet"}
                </span>
                {mentor.profile?.timezone && (
                  <span>Profile timezone: {mentor.profile.timezone}</span>
                )}
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                {isOwner ? (
                  <Link
                    href="/mentor/dashboard"
                    className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    Manage your offerings
                  </Link>
                ) : (
                  <Link
                    href={`/messages?user=${encodeURIComponent(mentor.id)}`}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold"
                  >
                    Send message
                  </Link>
                )}
              </div>
              {!isOwner && <ReportButton targetType="USER" targetId={mentor.id} />}
            </section>
            <section className="clay-card rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-lg font-bold">
                About {mentor.name.split(" ")[0]}
              </h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                {mentor.profile?.bio || "This person has not added a bio yet."}
              </p>
              {mentor.profile?.education && (
                <>
                  <h3 className="mt-6 text-sm font-semibold">Education</h3>
                  <p className="mt-2 text-sm text-slate-600">
                    {mentor.profile.education}
                  </p>
                </>
              )}
              {Boolean(mentor.profile?.skills.length) && (
                <>
                  <h3 className="mt-6 text-sm font-semibold">Skills</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {mentor.profile?.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </section>
            <section className="clay-card rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-lg font-bold">Published offerings</h2>
              {mentor.posts.length ? (
                <div className="mt-4 space-y-4">
                  {mentor.posts.map((post) => (
                    <article
                      key={post.id}
                      className="clay-card rounded-2xl border border-slate-200 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-sm font-bold">{post.title}</h3>
                        <span className="shrink-0 rounded-md bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700">
                          {post.pricingType === "FREE"
                            ? "Free"
                            : post.priceAmount === null
                              ? "Price not specified"
                              : `₹${post.priceAmount}`}
                        </span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                        {post.description}
                      </p>
                      {post.availability && (
                        <p className="mt-3 text-xs text-slate-500">
                          Stated availability: {post.availability}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
                  No active offerings have been published.
                </p>
              )}
            </section>
            <section className="clay-card rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-lg font-bold">
                Reviews from completed sessions
              </h2>
              {mentor.reviews.length ? (
                <div className="mt-4 space-y-4">
                  {mentor.reviews.map((review) => (
                    <article
                      key={review.id}
                      className="rounded-2xl bg-slate-50 p-4"
                    >
                      <div className="flex justify-between gap-3">
                        <p className="text-sm font-semibold">{review.author}</p>
                        <span className="text-xs text-blue-600">
                          {review.rating}/5
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {review.sessionTitle}
                      </p>
                      <p className="mt-3 text-sm text-slate-700">
                        {review.comment}
                      </p>
                      <p className="mt-2 text-xs text-slate-400">
                        {new Date(review.createdAt).toLocaleDateString()}
                      </p>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
                  No reviews from completed sessions yet.
                </p>
              )}
            </section>
          </div>
          <aside id="booking-widget" className="scroll-mt-24">
            <BookingRequestForm
              mentorId={mentor.id}
              mentorName={mentor.name}
              posts={mentor.posts}
              initialPostId={initialPostId}
            />
          </aside>
        </div>
      </div>
    </div>
  );
}
