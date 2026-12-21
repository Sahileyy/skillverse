import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { groqCareerGuidanceSchema } from "@/lib/groq";
const schema = z
  .object({
    pathwayId: z.string().min(1).max(100),
    milestoneId: z.string().min(1).max(100),
    completed: z.boolean(),
  })
  .strict();
export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session)
      return NextResponse.json(
        { error: "Sign in to track learning" },
        { status: 401 },
      );
    const parsed = schema.safeParse(await request.json());
    if (session.role === "COMPANY") return NextResponse.json({ error: "Use a learning account to track learning" }, { status: 403 });
    if (!parsed.success)
      return NextResponse.json(
        { error: "Choose a saved milestone and its completion state" },
        { status: 400 },
      );
    const { pathwayId, milestoneId, completed } = parsed.data;
    const plan = await prisma.learningPlan.findFirst({
      where: { id: pathwayId, userId: session.id },
    });
    if (
      !plan ||
      !groqCareerGuidanceSchema
        .parse(plan.guidance)
        .milestones.some((milestone) => milestone.id === milestoneId)
    )
      return NextResponse.json(
        { error: "Saved milestone not found" },
        { status: 404 },
      );
    const user = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${session.id} FOR NO KEY UPDATE`;
      const current = await tx.user.findUniqueOrThrow({
        where: { id: session.id },
      });
      const key = `milestone:${pathwayId}:${milestoneId}`;
      const activities = current.completedActivities.filter(
        (item) => item !== key,
      );
      if (completed) activities.push(key);
      return tx.user.update({
        where: { id: session.id },
        data: { completedActivities: activities },
        select: { completedActivities: true, xp: true },
      });
    });
    return NextResponse.json({
      success: true,
      isCompleted: completed,
      xpAwarded: 0,
      totalXp: user.xp,
      completedActivities: user.completedActivities,
      message:
        "Learning progress saved. Self-reported milestones do not award XP or certify a skill.",
    });
  } catch (error) {
    console.error("Milestone failed", error);
    return NextResponse.json(
      { error: "Unable to save progress" },
      { status: 500 },
    );
  }
}
