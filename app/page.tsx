import prisma from "@/lib/prisma";
import HomeSections from "@/components/home/home-sections";
import LoginModalProvider from "@/components/auth/login-modal-provider";
import SiteFooter from "@/components/layout/site-footer";
import SiteHeader from "@/components/layout/site-header";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await getSession();
  if (session?.role === "ADMIN") redirect("/admin");
  if (session?.role === "COMPANY") redirect("/company");

  let data: import("@/components/home/home-sections").HomeData = {
    mentors: [],
    projects: [],
    reviews: [],
    stats: { mentors: 0, sessions: 0, projects: 0, reviews: 0 },
  };
  try {
    const completed = {
      status: "COMPLETED" as const,
      mentorConfirmedAt: { not: null },
      studentConfirmedAt: { not: null },
    };
    const freeOffers = {
      status: "ACTIVE" as const,
      pricingType: "FREE" as const,
    };
    const [
      mentors,
      projects,
      reviews,
      mentorCount,
      sessionCount,
      projectCount,
      reviewCount,
    ] = await Promise.all([
      prisma.user.findMany({
        where: { role: "MENTOR", posts: { some: freeOffers } },
        take: 4,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          image: true,
          profile: { select: { headline: true, bio: true, skills: true } },
          posts: { where: freeOffers, select: { category: true } },
          reviewsRecv: {
            where: { booking: completed },
            select: { rating: true },
          },
        },
      }),
      prisma.projectPost.findMany({
        where: { status: "OPEN" },
        take: 3,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          description: true,
          skillsNeeded: true,
          user: { select: { name: true } },
          _count: {
            select: { joinRequests: { where: { status: "ACCEPTED" } } },
          },
        },
      }),
      prisma.review.findMany({
        where: { booking: completed },
        take: 3,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          comment: true,
          rating: true,
          createdAt: true,
          author: { select: { name: true } },
          target: { select: { name: true } },
          booking: { select: { post: { select: { title: true } } } },
        },
      }),
      prisma.user.count({
        where: { role: "MENTOR", posts: { some: freeOffers } },
      }),
      prisma.booking.count({ where: completed }),
      prisma.projectPost.count({ where: { status: { not: "REMOVED" } } }),
      prisma.review.count({ where: { booking: completed } }),
    ]);
    data = {
      mentors: mentors.map((person) => ({
        id: person.id,
        name: person.name,
        avatar: person.image,
        headline: person.profile?.headline || "Peer mentor",
        bio: person.profile?.bio || "",
        skills: person.profile?.skills.slice(0, 4) || [],
        category: person.posts.map((post) => post.category),
        availability: "See published slots",
        reviewCount: person.reviewsRecv.length,
        rating: person.reviewsRecv.length
          ? (
              person.reviewsRecv.reduce(
                (sum, review) => sum + review.rating,
                0,
              ) / person.reviewsRecv.length
            ).toFixed(1)
          : "No reviews",
      })),
      projects: projects.map((project) => ({
        id: project.id,
        title: project.title,
        description: project.description,
        skills: project.skillsNeeded,
        lead: project.user.name,
        leadRole: "Project owner",
        membersJoined: 1 + project._count.joinRequests,
        tag: "Community project",
      })),
      reviews: reviews.map((review) => ({
        id: review.id,
        author: review.author.name,
        role: "Session participant",
        mentor: review.target.name,
        session: review.booking.post.title,
        rating: review.rating,
        comment: review.comment,
        date: review.createdAt.toISOString().slice(0, 10),
      })),
      stats: {
        mentors: mentorCount,
        sessions: sessionCount,
        projects: projectCount,
        reviews: reviewCount,
      },
    };
  } catch {
    data.error = "Live community data is unavailable. Please refresh to retry.";
  }

  return (
    <main className="home-page min-h-screen bg-white font-sans text-[#141414]">
      <LoginModalProvider>
        <SiteHeader />
        <HomeSections data={data} />
        <SiteFooter />
      </LoginModalProvider>
    </main>
  );
}
