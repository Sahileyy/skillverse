"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useLoginModal } from "@/components/auth/login-modal-provider";
import { useAuth } from "@/components/auth/auth-context";
import { getBadgeForXp } from "@/lib/badges";
import { Users, Star, X, Check, AlertTriangle } from "@/components/ui/icons";
import { ReportButton } from "@/components/ui/report-button";
import { Spotlight } from "@/components/ui/spotlight";
import { AnimatedBackground, AnimatedBackgroundItem } from "@/components/ui/animated-background";

export type MentorPost = {
  id: string;
  mentorId: string;
  mentorName: string;
  mentorAvatar: string;
  mentorHeadline: string;
  creatorRole: "STUDENT" | "MENTOR";
  creatorXp?: number;
  badgeName?: string;
  badgeIcon?: string;
  skillName: string;
  category: string;
  title: string;
  description: string;
  pricingType: "FREE" | "PAID";
  priceAmount: string | null;
  availability: string;
  rating: number;
  reviewCount: number;
  sessionsCompleted: number;
  tags: string[];
  isVerifiedPeer?: boolean;
};

const CATEGORIES = [
  "All Categories",
  "Frontend",
  "Backend",
  "Mobile",
  "UI/UX Design",
  "AI / ML",
  "DevOps & Cloud",
];

export default function SearchPageView() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const initialCategory = searchParams.get("category") || "All Categories";
  const initialRole = (searchParams.get("role")?.toUpperCase() as "ALL" | "MENTOR" | "STUDENT") || "ALL";

  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [roleFilter, setRoleFilter] = useState<"ALL" | "MENTOR" | "STUDENT">(initialRole);
  const [sortBy, setSortBy] = useState<"rating" | "reviews" | "sessions">("rating");

  const router = useRouter();
  const openLoginModal = useLoginModal();
  const { user, refreshUser, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user?.role === "ADMIN") {
      router.replace("/admin");
    }
  }, [user, isLoading, router]);

  // Peer-to-peer ad modal state
  const [isPeerModalOpen, setIsPeerModalOpen] = useState(false);
  const [peerSkill, setPeerSkill] = useState("");
  const [peerCategory, setPeerCategory] = useState("Frontend");
  const [peerTitle, setPeerTitle] = useState("");
  const [peerDescription, setPeerDescription] = useState("");
  const [peerAvailability, setPeerAvailability] = useState("Weekdays 6 PM - 9 PM");
  const [isSubmittingPeerAd, setIsSubmittingPeerAd] = useState(false);
  const [peerAdError, setPeerAdError] = useState<string | null>(null);
  const [peerAdSuccess, setPeerAdSuccess] = useState<{ message: string; xp: number; badgeName: string } | null>(null);

  const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery);
  if (prevInitialQuery !== initialQuery) {
    setPrevInitialQuery(initialQuery);
    setQuery(initialQuery);
  }

  // Live posts fetched from PostgreSQL database
  const [dbPosts, setDbPosts] = useState<MentorPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState("");

  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    let ignore = false;

    async function fetchPosts() {
      setPostsLoading(true);
      setPostsError("");
      try {
        const res = await fetch("/api/posts", { cache: "no-store" });
        if (!res.ok) throw new Error("Unable to load published offerings. Please try again.");
        if (res.ok && !ignore) {
          const data = await res.json();
          if (Array.isArray(data.posts)) {
            type ApiPost = {
              id: string;
              userId: string;
              skillName: string;
              category: string;
              title: string;
              description: string;
              pricingType: "FREE" | "PAID";
              priceAmount: number | null;
              availability: string | null;
              user?: {
                id: string;
                name: string;
                email: string;
                image: string | null;
                role: string;
                xp: number;
                profile?: {
                  headline: string | null;
                  mentorLevel: string | null;
                  mentorScore: number | null;
                  skills: string[];
                } | null;
                reviewsRecv?: { rating: number }[];
                _count?: { recvBookings: number };
              };
            };

            const mapped: MentorPost[] = data.posts.map((p: ApiPost) => {
              const mentorName = p.user?.name || "Peer Creator";
              const avatar =
                p.user?.image ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(mentorName)}&background=0f172a&color=fff`;

              const isStudent = p.user?.role === "STUDENT";
              const creatorRole: "STUDENT" | "MENTOR" = isStudent ? "STUDENT" : "MENTOR";
              const userXp = p.user?.xp || 0;
              const badge = getBadgeForXp(userXp);

              const headline =
                p.user?.profile?.headline ||
                (isStudent
                  ? `Student Peer Learner • ${badge.name}`
                  : (p.user?.profile?.mentorLevel
                    ? `${p.user.profile.mentorLevel}`
                    : "Mentor"));

              const revs = p.user?.reviewsRecv || [];
              const avgRating =
                revs.length > 0
                  ? revs.reduce((acc, r) => acc + r.rating, 0) / revs.length
                  : 0;

              return {
                id: p.id,
                mentorId: p.userId,
                mentorName,
                mentorAvatar: avatar,
                mentorHeadline: headline,
                creatorRole,
                creatorXp: userXp,
                badgeName: isStudent ? badge.name : (p.user?.profile?.mentorLevel || "Mentor"),
                badgeIcon: "",
                skillName: p.skillName,
                category: p.category,
                title: p.title,
                description: p.description,
                pricingType: isStudent ? "FREE" : p.pricingType,
                priceAmount: isStudent ? null : (p.pricingType === "PAID" && p.priceAmount ? `₹${p.priceAmount}` : null),
                availability: p.availability || "Ask about availability",
                rating: avgRating,
                reviewCount: revs.length,
                sessionsCompleted: p.user?._count?.recvBookings || 0,
                tags: [p.skillName, p.category, ...(p.user?.profile?.skills || [])],
                isVerifiedPeer: false,
              };
            });

            if (!ignore) {
              setDbPosts(mapped);
            }
          }
        }
      } catch (err) {
        if (!ignore) setPostsError(err instanceof Error ? err.message : "Unable to load offerings");
      } finally {
        if (!ignore) setPostsLoading(false);
      }
    }

    fetchPosts();

    return () => {
      ignore = true;
    };
  }, [refreshCount]);

  // Handle student peer ad publication
  const handleCreatePeerAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openLoginModal();
      return;
    }
    if (!peerSkill.trim() || !peerTitle.trim() || !peerDescription.trim() || !peerAvailability.trim()) {
      setPeerAdError("Please fill out all fields before publishing.");
      return;
    }

    try {
      setIsSubmittingPeerAd(true);
      setPeerAdError(null);

      const res = await fetch("/api/mentor/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skillName: peerSkill.trim(),
          category: peerCategory,
          title: peerTitle.trim(),
          description: peerDescription.trim(),
          pricingType: "FREE",
          priceAmount: null,
          availability: peerAvailability.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setPeerAdError(data.error || "Failed to publish peer ad.");
        return;
      }

      setPeerAdSuccess({
        message: data.message || "Free peer offering published. Add time slots in your studio.",
        xp: data.xpAwarded ?? 0,
        badgeName: data.badge?.name || "Scholar",
      });

      setPeerSkill("");
      setPeerTitle("");
      setPeerDescription("");

      await refreshUser();
      setRefreshCount((prev) => prev + 1);

      setTimeout(() => {
        setIsPeerModalOpen(false);
        setPeerAdSuccess(null);
      }, 2500);
    } catch {
      setPeerAdError("Network error. Please try again.");
    } finally {
      setIsSubmittingPeerAd(false);
    }
  };

  const allPosts = dbPosts;

  // Direct substring and role-based filtering
  const filteredPosts = useMemo(() => {
    const normalizedQuery = query.toLowerCase().trim();

    return allPosts.filter((post) => {
      // 1. Text Query Match (Skill, Title, Description, Mentor Name, or Tags)
      const matchesQuery =
        !normalizedQuery ||
        post.skillName.toLowerCase().includes(normalizedQuery) ||
        post.title.toLowerCase().includes(normalizedQuery) ||
        post.description.toLowerCase().includes(normalizedQuery) ||
        post.mentorName.toLowerCase().includes(normalizedQuery) ||
        post.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery));

      // 2. Category Match
      const matchesCategory =
        selectedCategory === "All Categories" || post.category === selectedCategory;

      // 3. Pricing Match
      const matchesRole =
        roleFilter === "ALL" || post.creatorRole === roleFilter;

      return matchesQuery && matchesCategory && matchesRole;
    }).sort((a, b) => {
      if (sortBy === "rating") return b.rating - a.rating;
      if (sortBy === "reviews") return b.reviewCount - a.reviewCount;
      if (sortBy === "sessions") return b.sessionsCompleted - a.sessionsCompleted;
      return 0;
    });
  }, [allPosts, query, selectedCategory, roleFilter, sortBy]);

  const handleClearFilters = () => {
    setQuery("");
    setSelectedCategory("All Categories");

    setRoleFilter("ALL");
  };

  if (!isLoading && user?.role === "ADMIN") {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <div className="size-8 animate-spin rounded-full border-3 border-indigo-600 border-t-transparent" />
        <p className="text-sm font-bold text-slate-800">Redirecting to Admin Command Center...</p>
        <p className="text-xs text-slate-500">Admins manage users and moderate ads directly from the Admin Dashboard.</p>
      </div>
    );
  }

  return (
    <div className="workspace-view search-view">
      <div className="mx-auto max-w-7xl">
        {/* Navigation Breadcrumb */}
        <div className="view-breadcrumb mb-6 flex items-center gap-2 text-xs font-medium text-slate-500">
          <Link href="/" className="hover:text-slate-900 transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-semibold">Skill Search & Mentors</span>
        </div>

        {/* Header Title */}
        <div className="page-heading search-heading">
          <div>
            <p className="page-eyebrow">A DIFFERENT PERSPECTIVE</p><h1>
              Find your kind of mentor.
            </h1>
            <p className="page-description">
              One conversation can move you forward. Explore real offerings from mentors and student peers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {user?.role === "MENTOR" ? (
              <Link
                href="/mentor/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:scale-[1.02]"
              >
                <span>Manage Mentor Studio</span>
                <span>→</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    openLoginModal();
                  } else {
                    setIsPeerModalOpen(true);
                  }
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:scale-[1.02]"
              >
                <span>Share a skill</span>

              </button>
            )}

            <Link
              href="/mentor/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition"
            >
              <span>{user?.role === "MENTOR" ? "Mentor Studio" : "Open studio"}</span>
              <span>→</span>
            </Link>

            <div className="text-xs font-semibold text-slate-500">
              <span>{filteredPosts.length} session offers available</span>
            </div>
          </div>
        </div>

        {/* Peer-to-Peer Community Banner */}
        <div className="search-peer-note">
          <div className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Users className="size-4 text-white" />
            </span>
            <div>
              <p className="text-xs sm:text-sm font-bold text-blue-900">
                Peer-to-Peer Skill Sharing & Mentorship
              </p>
              <p className="text-[11px] sm:text-xs text-blue-700">
                Students can create <strong>100% free peer ads</strong> to collaborate, review code, learn with other students, and share practical experience!
              </p>
            </div>
          </div>
          {user?.role !== "MENTOR" && (
            <button
              type="button"
              onClick={() => {
                if (!user) openLoginModal();
                else setIsPeerModalOpen(true);
              }}
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition"
            >
              + Post Peer Ad
            </button>
          )}
        </div>

        {/* SEARCH & CONTROLS BAR (MentorCruise / GrowthMentor inspired) */}
        <div className="clay-card search-controls">
          {/* Main Input Row */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            {/* Search Input */}
            <div className="relative flex-1">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by skill, topic, or creator name (e.g. React, Python, UI Design, DSA)..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-3 pl-11 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-100"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600"
                >
                  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            {/* Role Filter Pills (Mentors vs Student Peers) */}
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-1">
              <button
                type="button"
                onClick={() => setRoleFilter("ALL")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  roleFilter === "ALL"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                All Listings
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter("MENTOR")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  roleFilter === "MENTOR"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Mentors
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter("STUDENT")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  roleFilter === "STUDENT"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Student Peers
              </button>
            </div>

            <span className="text-xs font-medium text-indigo-700">All sessions are free</span>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-2">
              <label htmlFor="sort-select" className="text-xs font-medium text-slate-500 whitespace-nowrap">
                Sort:
              </label>
              <select
                id="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "rating" | "reviews" | "sessions")}
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="rating">Highest rated</option>
                <option value="reviews">Most Reviews</option>
                <option value="sessions">Most Completed Sessions</option>
              </select>
            </div>
          </div>

          {/* Category Chips Bar */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <span className="mr-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Category:
            </span>
            <AnimatedBackground>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  aria-pressed={selectedCategory === cat}
                  className={`relative isolate rounded-full px-3 py-2 text-xs font-semibold transition-colors ${
                    selectedCategory === cat
                      ? "text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <AnimatedBackgroundItem active={selectedCategory === cat} className="bg-indigo-600 shadow-sm" />
                  {cat}
                </button>
              ))}
            </AnimatedBackground>
          </div>
        </div>

        {/* Active Filter summary */}
        {(query || selectedCategory !== "All Categories" || roleFilter !== "ALL") && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50/60 px-4 py-2 text-xs text-blue-900">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Filtered by:</span>
              {query && <span className="rounded bg-blue-100 px-2 py-0.5">&quot;{query}&quot;</span>}
              {roleFilter !== "ALL" && (
                <span className="rounded bg-blue-100 px-2 py-0.5 font-bold">
                  {roleFilter === "MENTOR" ? "Mentors Only" : "Student Peers Only"}
                </span>
              )}
              {selectedCategory !== "All Categories" && (
                <span className="rounded bg-blue-100 px-2 py-0.5">{selectedCategory}</span>
              )}

            </div>
            <button
              type="button"
              onClick={handleClearFilters}
              className="font-bold text-blue-700 hover:underline"
            >
              Reset all filters
            </button>
          </div>
        )}

        {/* RESULTS GRID: MENTOR & PEER POST CARDS */}
        <div className="mt-8">
          {postsLoading ? <p role="status" className="py-12 text-center text-sm text-slate-500">Loading published offerings…</p> : postsError ? <div role="alert" className="py-12 text-center text-sm text-rose-600">{postsError}<button type="button" onClick={() => setRefreshCount((count) => count + 1)} className="ml-3 underline">Retry</button></div> : filteredPosts.length > 0 ? (
            <div className="search-results grid gap-5 md:grid-cols-2">
              {filteredPosts.map((post) => (
                <div
                  key={post.id}
                  className={`clay-card spotlight-card flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-xs transition-all hover:shadow-xl ${
                    post.creatorRole === "STUDENT"
                      ? "border-blue-200/90 hover:border-blue-400 hover:shadow-blue-100/50"
                      : "border-slate-200 hover:border-slate-300 hover:shadow-slate-100"
                  }`}
                >
                  <Spotlight />
                  <div>
                    {/* Role Indication Header Ribbon */}
                    <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                      {post.creatorRole === "STUDENT" ? (
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800 shadow-2xs">
                          <span>Student Peer Ad</span>
                          <span className="text-blue-300">•</span>
                          <span className="font-semibold text-blue-700">{post.badgeName || "Scholar"}</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800 shadow-2xs">
                          <span>Mentor offering</span>
                          <span className="text-blue-300">•</span>
                          <span className="font-semibold text-blue-700">{post.badgeName || "Mentor"}</span>
                        </div>
                      )}

                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        {post.creatorRole === "STUDENT" ? "Peer-to-Peer" : "1-on-1 Mentorship"}
                      </span>
                    </div>

                    {/* Creator Header: Photo, Name, Headline & Verified Badge */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <div className="relative size-14 shrink-0 overflow-hidden rounded-full border border-slate-200">
                          <Image
                            src={post.mentorAvatar}
                            width={56}
                            height={56}
                            unoptimized
                            alt={post.mentorName}
                            className="size-full object-cover"
                          />
                          <span
                            className={`absolute bottom-0 right-0 size-3 rounded-full border-2 border-white ${
                              post.creatorRole === "STUDENT" ? "bg-blue-500" : "bg-blue-600"
                            }`}
                          />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-base font-bold text-slate-900">{post.mentorName}</h3>

                          </div>
                          <p className="text-xs font-medium text-slate-500">{post.mentorHeadline}</p>
                        </div>
                      </div>

                      {/* Rating & Sessions Stats */}
                      <div className="text-right">
                        <div className="flex items-center justify-end gap-1 text-xs font-bold text-blue-500">
                          <Star className="size-3.5 fill-blue-400 text-blue-400" />
                          <span>{post.reviewCount ? post.rating.toFixed(1) : "No reviews"}</span>
                          <span className="text-slate-400 font-normal">({post.reviewCount})</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {post.sessionsCompleted} {post.creatorRole === "STUDENT" ? "peer sessions" : "sessions"}
                        </p>
                      </div>
                    </div>

                    {/* Skill Badge & Session Title */}
                    <div className="mt-5">
                      <div
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold ${
                          post.creatorRole === "STUDENT"
                            ? "bg-blue-50 text-blue-800 border border-blue-100"
                            : "bg-blue-50 text-blue-700"
                        }`}
                      >
                        <span>Skill:</span>
                        <span className="underline">{post.skillName}</span>
                      </div>
                      <h4 className="mt-2 text-base font-bold text-slate-900 leading-snug">
                        {post.title}
                      </h4>
                    </div>

                    {/* Session Description */}
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-600 line-clamp-3">
                      {post.description}
                    </p>

                    {/* Topic Tags */}
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Card Bottom Strip: Pricing, Availability & Actions */}
                  <div className="mt-6 border-t border-slate-100 pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        {post.creatorRole === "STUDENT" ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
                            <span>Free Peer Session (Earns XP & Badges)</span>
                          </span>
                        ) : (
                          <span
                            className={`inline-block rounded-md px-2.5 py-1 text-xs font-bold ${
                              post.pricingType === "FREE"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-blue-50 text-blue-700"
                            }`}
                          >
                            {post.pricingType === "FREE"
                              ? "Free 1:1 Session (30m)"
                              : `${post.priceAmount} / session (45m)`}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-xs text-slate-500">
                        <svg className="size-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>{post.availability}</span>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <Link
                        href={`/mentor/${post.mentorId}`}
                        className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
                      >
                        View Profile
                      </Link>
                      {user && (post.mentorId === user.id || post.mentorName === user.name) ? (
                        <Link
                          href="/mentor/dashboard"
                          className="flex h-10 items-center justify-center rounded-xl bg-blue-600 text-xs font-bold text-white transition hover:bg-blue-700"
                        >
                          Manage Ad
                        </Link>
                      ) : user?.role === "MENTOR" ? (
                        <Link
                          href={`/messages?user=${encodeURIComponent(post.mentorId)}`}
                          className="flex h-10 items-center justify-center rounded-xl bg-indigo-600 text-xs font-semibold text-white transition hover:bg-indigo-700"
                        >
                          Peer Message
                        </Link>
                      ) : post.creatorRole === "STUDENT" ? (
                        <Link
                          href={`/mentor/${post.mentorId}?post=${encodeURIComponent(post.id)}#booking-widget`}
                          className="flex h-10 items-center justify-center rounded-xl bg-blue-600 text-xs font-bold text-white transition hover:bg-blue-700 shadow-xs"
                        >
                          Connect with Peer →
                        </Link>
                      ) : (
                        <Link
                          href={`/mentor/${post.mentorId}?post=${encodeURIComponent(post.id)}#booking-widget`}
                          className="flex h-10 items-center justify-center rounded-xl bg-slate-900 text-xs font-semibold text-white transition hover:bg-blue-600"
                        >
                          Book Mentor Session →
                        </Link>
                      )}
                    </div>
                  </div>
                  {user?.id !== post.mentorId && <ReportButton targetType="POST" targetId={post.id} />}
                </div>
              ))}
            </div>
          ) : (
            /* EMPTY STATE WITH POPULAR SKILL SUGGESTIONS */
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <svg className="size-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">No session posts found</h3>
              <p className="mx-auto mt-2 max-w-md text-xs text-slate-500">
                We couldn&apos;t find any skill posts matching &quot;{query}&quot;. Try exploring other popular skills or clear your filters.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Try searching:</span>
                {["React", "Python", "UI/UX Design", "Data Structures", "Next.js", "PostgreSQL"].map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => {
                      setQuery(skill);
                      setSelectedCategory("All Categories");
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300"
                  >
                    {skill}
                  </button>
                ))}
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  Reset All Filters
                </button>
              </div>
            </div>
          )}
        </div>

        {/* POST PEER-TO-PEER AD MODAL (FOR STUDENTS) */}
        {isPeerModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-fade-in">
            <div className="relative w-full max-w-lg rounded-3xl border border-blue-200 bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  setIsPeerModalOpen(false);
                  setPeerAdError(null);
                  setPeerAdSuccess(null);
                }}
                className="absolute right-4 top-4 rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="size-5" />
              </button>

              <div className="flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-blue-100 text-blue-800">
                  <Users className="size-5 text-blue-800" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">Post Peer-to-Peer Ad</h3>
                  <p className="text-xs text-slate-500">
                    Share your knowledge with fellow students.
                  </p>
                </div>
              </div>

              {/* Scholar Badge Notice */}
              <div className="mt-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900">
                <div className="flex items-center justify-between">
                  <span className="font-bold">Your Status:</span>
                  <span className="rounded-full bg-blue-200/80 px-2 py-0.5 font-bold text-blue-900">
                    {getBadgeForXp(user?.xp || 0).name} ({user?.xp || 0} XP)
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-blue-800">
                  Peer offerings are free. Publish an offering, then add available time slots in your studio. XP is awarded for eligible completed activities, not ads.
                </p>
              </div>

              {peerAdSuccess && (
                <div className="mt-4 rounded-xl border border-blue-300 bg-blue-100 p-3 text-xs font-bold text-blue-900 flex items-center gap-1.5">
                  <Check className="size-4 shrink-0" />
                  <span>{peerAdSuccess.message}</span>
                </div>
              )}

              {peerAdError && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-800 flex items-center gap-1.5">
                  <AlertTriangle className="size-4 shrink-0" />
                  <span>{peerAdError}</span>
                </div>
              )}

              <form onSubmit={handleCreatePeerAd} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700">Skill / Topic to Share *</label>
                  <input
                    type="text"
                    required
                    value={peerSkill}
                    onChange={(e) => setPeerSkill(e.target.value)}
                    placeholder="e.g. React Hooks, Python DSA, Figma Basics, CSS Grid"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {["React", "Python", "Data Structures", "Next.js", "Figma", "Tailwind"].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setPeerSkill(s)}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-200"
                      >
                        +{s}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Category *</label>
                  <select
                    value={peerCategory}
                    onChange={(e) => setPeerCategory(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {CATEGORIES.filter((c) => c !== "All Categories").map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Ad Title *</label>
                  <input
                    type="text"
                    required
                    value={peerTitle}
                    onChange={(e) => setPeerTitle(e.target.value)}
                    placeholder="e.g. Peer Coding: Let's practice React Hooks & build a project"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Session Description *</label>
                  <textarea
                    rows={3}
                    required
                    value={peerDescription}
                    onChange={(e) => setPeerDescription(e.target.value)}
                    placeholder="What will you help your peer learn, debug, or practice? Describe your approach..."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Your Availability *</label>
                  <input
                    type="text"
                    required
                    value={peerAvailability}
                    onChange={(e) => setPeerAvailability(e.target.value)}
                    placeholder="e.g. Weekdays 6 PM - 9 PM IST, Weekends anytime"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                </div>

                {/* Locked Pricing Notice */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>Pricing Model:</span>
                    <span className="text-blue-700 font-extrabold">100% Free Peer Exchange</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    No money involved. Publishing does not award XP.
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsPeerModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingPeerAd}
                    className="rounded-xl bg-blue-600 hover:bg-blue-700 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:scale-[1.02] disabled:opacity-50"
                  >
                    {isSubmittingPeerAd ? "Publishing..." : "Publish Peer Ad"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
