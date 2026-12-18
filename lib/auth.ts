import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { Role } from "@prisma/client";
import prisma from "@/lib/prisma";

function secretKey() {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32)
    throw new Error("JWT_SECRET must contain at least 32 characters");
  return new TextEncoder().encode(value);
}
export const AUTH_COOKIE_NAME = "skillverse_token";
export const ownUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  image: true,
  xp: true,
  completedActivities: true,
  profile: true,
} as const;

export type JWTPayload = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signJWT(payload: JWTPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey());
}

export async function verifyJWT(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: ["HS256"],
    });
    return payload as unknown as JWTPayload;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<JWTPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await verifyJWT(token);
  if (!session || typeof session.id !== "string") return null;
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, name: true, email: true, role: true },
  });
  return user;
}

export async function requireAuth(allowedRoles?: Role[]) {
  const session = await getSession();
  if (!session) {
    return {
      error: "Unauthorized. Please sign in.",
      status: 401 as const,
      session: null,
    };
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return {
      error: `Forbidden. Role '${session.role}' is not authorized.`,
      status: 403 as const,
      session: null,
    };
  }
  return { error: null, status: 200 as const, session };
}
