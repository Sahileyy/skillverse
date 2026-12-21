import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { allowRequest } from "@/lib/rate-limit";
import { getSession } from "@/lib/auth";
import {
  generateGroqCareerGuidance,
  groqCareerGuidanceSchema,
} from "@/lib/groq";
import { templateGuidance } from "@/lib/roadmaps";
const schema = z
  .object({
    targetRole: z.string().trim().min(2).max(80),
    template: z.enum(["fullstack", "aiml", "uiux"]).optional(),
  })
  .strict();
export async function GET() {
  const session = await getSession();
  if (!session)
    return NextResponse.json(
      { error: "Sign in to see your plans" },
      { status: 401 },
    );
  const plans = await prisma.learningPlan.findMany({
    where: { userId: session.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return NextResponse.json(
    { plans },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session)
      return NextResponse.json(
        { error: "Sign in to save a learning plan" },
        { status: 401 },
      );
    const parsed = schema.safeParse(await request.json());
    if (session.role === "COMPANY") return NextResponse.json({ error: "Use a learning account for roadmaps" }, { status: 403 });
    if (!parsed.success)
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    if (!(await allowRequest("learning-plan", session.id, 5, 3600000)))
      return NextResponse.json(
        { error: "Up to 5 plans per hour" },
        { status: 429 },
      );
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: session.id },
      include: {
        profile: true,
        assessments: {
          where: { serverGraded: true },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });
    const guidance = parsed.data.template
      ? templateGuidance(parsed.data.template)
      : await generateGroqCareerGuidance({
          targetRole: parsed.data.targetRole,
          currentSkills: user.profile?.skills ?? [],
          interests: user.profile?.interests ?? [],
          education: user.profile?.education ?? "",
          assessmentScore: user.assessments[0]?.score ?? null,
        });
    if (!guidance)
      return NextResponse.json(
        {
          error:
            "AI guidance is currently unavailable. Choose a starter template or try again later.",
        },
        { status: 503 },
      );
    const validated = groqCareerGuidanceSchema.parse(guidance);
    const normalized = {
      ...validated,
      marketDemand: "No live labor-market data",
      milestones: validated.milestones.map((milestone, index) => ({
        ...milestone,
        id: `m-${index + 1}`,
      })),
    };
    const plan = await prisma.learningPlan.create({
      data: {
        userId: user.id,
        source: parsed.data.template ? "TEMPLATE" : "AI",
        guidance: normalized,
      },
    });
    return NextResponse.json({ plan }, { status: 201 });
  } catch (error) {
    console.error("Career guidance failed", error);
    return NextResponse.json(
      { error: "Unable to save guidance" },
      { status: 500 },
    );
  }
}
