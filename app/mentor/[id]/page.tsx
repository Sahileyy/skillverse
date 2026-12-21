import { cache } from "react";
import { notFound } from "next/navigation";
import MentorProfileView from "@/components/mentor/mentor-profile-view";
import LoginModalProvider from "@/components/auth/login-modal-provider";
import WorkspaceShell from "@/components/layout/workspace-shell";
import prisma from "@/lib/prisma";

const getMentor = cache(async (id: string) => {
  const mentor = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      image: true,
      role: true,
      profile: {
        select: {
          headline: true,
          bio: true,
          education: true,
          skills: true,
          timezone: true,
          githubUrl: true,
          linkedinUrl: true,
        },
      },
      posts: {
        where: { status: "ACTIVE", pricingType: "FREE" },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          description: true,
          skillName: true,
          pricingType: true,
          priceAmount: true,
          availability: true,
        },
      },
      assessments: { where: { serverGraded: true, purpose: "MENTOR", isVerified: true }, take: 1, select: { id: true } },
      reviewsRecv: {
        where: { booking: { status: "COMPLETED", mentorConfirmedAt: { not: null }, studentConfirmedAt: { not: null } } },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          author: { select: { name: true } },
          booking: { select: { post: { select: { title: true } } } },
        },
      },
      _count: { select: { recvBookings: { where: { status: "COMPLETED", mentorConfirmedAt: { not: null }, studentConfirmedAt: { not: null } } } } },
    },
  });
  if (!mentor || (mentor.role !== "STUDENT" && mentor.role !== "MENTOR")) notFound();
  const ratings = await prisma.review.aggregate({
    where: { targetId: id, booking: { status: "COMPLETED", mentorConfirmedAt: { not: null }, studentConfirmedAt: { not: null } } },
    _avg: { rating: true },
    _count: true,
  });
  return {
    id: mentor.id,
    name: mentor.name,
    image: mentor.image,
    role: mentor.role,
    profile: mentor.profile ? { ...mentor.profile, mentorLevel: mentor.assessments.length ? "Assessment passed" : null, mentorScore: null } : null,
    posts: mentor.posts,
    completedSessions: mentor._count.recvBookings,
    rating: ratings._avg.rating,
    reviewCount: ratings._count,
    reviews: mentor.reviewsRecv.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt.toISOString(),
      author: review.author.name,
      sessionTitle: review.booking.post.title,
    })),
  };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const mentor = await getMentor(id);
  return {
    title: `${mentor.name} — Mentor Profile | SkillVerse`,
    description: `View ${mentor.name}'s published offerings and request a session on SkillVerse.`,
  };
}

export default async function MentorDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ post?: string | string[] }>;
}) {
  const { id } = await params;
  const mentor = await getMentor(id);
  const { post } = await searchParams;
  return (
    <div>
      <LoginModalProvider>
        <WorkspaceShell>
          <MentorProfileView
            key={`${mentor.id}:${typeof post === "string" ? post : ""}`}
            mentor={mentor}
            initialPostId={typeof post === "string" ? post : undefined}
          />
        </WorkspaceShell>
      </LoginModalProvider>
    </div>
  );
}
