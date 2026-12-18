import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { allowRequest, requestAddress } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validations/auth";
import { comparePassword, signJWT, AUTH_COOKIE_NAME } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json(
        {
          error:
            "DATABASE_URL is not configured in Vercel Environment Variables. Please add DATABASE_URL in Vercel Project Settings.",
        },
        { status: 500 },
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid email or password",
        },
        { status: 400 },
      );
    }

    const { email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    if (
      !(await allowRequest("login-ip", requestAddress(req), 50, 900000)) ||
      !(await allowRequest("login-email", normalizedEmail, 10, 900000))
    )
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again in 15 minutes." },
        { status: 429 },
      );

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { profile: true },
    });

    if (!user || !user.passwordHash) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 },
      );
    }

    const isMatch = await comparePassword(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 },
      );
    }

    // Sign JWT Token
    const token = await signJWT({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      image: user.image,
      xp: user.xp,
      completedActivities: user.completedActivities,
      profile: user.profile
        ? { ...user.profile, mentorLevel: null, mentorScore: null }
        : null,
    };

    const response = NextResponse.json(
      { message: "Login successful", user: safeUser },
      { status: 200 },
    );

    response.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
    });

    return response;
  } catch (error: unknown) {
    console.error("Login Error:", error);
    const errorMessage = "Unable to sign in. Please try again.";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
