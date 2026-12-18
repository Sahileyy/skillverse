import { NextRequest, NextResponse } from "next/server";
import { chatUserSelect, requireChatUser, chatErrorResponse } from "@/lib/chat";
import prisma from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const user = await requireChatUser();
    const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    if (query.length < 2 || query.length > 80)
      return NextResponse.json({ users: [] });
    const users = await prisma.user.findMany({
      where: {
        id: { not: user.id },
        role: { not: "ADMIN" },
        name: { contains: query, mode: "insensitive" },
      },
      select: chatUserSelect,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: 15,
    });
    return NextResponse.json(
      { users },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return chatErrorResponse(error);
  }
}
