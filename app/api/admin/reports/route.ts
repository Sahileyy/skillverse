import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { z } from "zod";
import { ReportStatus } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(["ADMIN"]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status")?.trim() || "ALL";

    const whereClause: { status?: ReportStatus } = {};
    if (
      status !== "ALL" &&
      (status === "PENDING" || status === "RESOLVED" || status === "DISMISSED")
    ) {
      whereClause.status = status as ReportStatus;
    }

    const reports = await prisma.report.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        reporter: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        reportedUser: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        reportedPost: {
          select: {
            id: true,
            title: true,
            skillName: true,
            pricingType: true,
            status: true,
          },
        },
        reportedMessage: {
          select: { content: true, sender: { select: { name: true } } },
        },
        reportedProject: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });

    return NextResponse.json(
      { reports },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error: unknown) {
    console.error("Admin Reports GET Error:", error);
    const message = "Unable to complete the admin request";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAuth(["ADMIN"]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const parsed = z
      .object({
        reportId: z.string().min(1).max(100),
        status: z.enum(["PENDING", "RESOLVED", "DISMISSED"]),
        adminNotes: z.string().trim().max(2000).optional(),
        hideTarget: z.boolean().optional(),
      })
      .strict()
      .safeParse(await req.json());
    if (!parsed.success)
      return NextResponse.json(
        { error: "Check the report decision" },
        { status: 400 },
      );
    const { reportId, status, adminNotes, hideTarget } = parsed.data;
    const target = await prisma.report.findUnique({ where: { id: reportId } });
    if (!target)
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    if (hideTarget && !target.reportedPostId && !target.reportedProjectId)
      return NextResponse.json(
        { error: "This report has no public post to hide" },
        { status: 400 },
      );
    const updated = await prisma.$transaction(async (tx) => {
      if (hideTarget && target.reportedPostId)
        await tx.post.update({
          where: { id: target.reportedPostId },
          data: { status: "REMOVED" },
        });
      if (hideTarget && target.reportedProjectId)
        await tx.projectPost.update({
          where: { id: target.reportedProjectId },
          data: { status: "REMOVED" },
        });
      return tx.report.update({
        where: { id: reportId },
        data: { status, adminNotes },
        include: { reporter: { select: { name: true } } },
      });
    });

    return NextResponse.json({
      message: `Report marked as ${updated.status}`,
      report: updated,
    });
  } catch (error: unknown) {
    console.error("Admin Reports PATCH Error:", error);
    const message = "Unable to complete the admin request";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
