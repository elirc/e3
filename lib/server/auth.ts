import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { compare, hash } from "bcryptjs";

import { ApiError } from "@/lib/server/errors";
import { nowIso } from "@/lib/server/clock";
import { id } from "@/lib/server/ids";
import { mutateData, readData } from "@/lib/server/store";
import { Organization, OrganizationMember, Project, Session, User } from "@/lib/types";

const SESSION_COOKIE = "analytics_session";
const secret = new TextEncoder().encode(process.env.APP_SECRET || "dev-secret-change-me");

interface AuthPayload {
  sessionId: string;
  userId: string;
}

function parseAuthPayload(payload: unknown): AuthPayload | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const maybePayload = payload as Record<string, unknown>;
  if (typeof maybePayload.sessionId !== "string" || typeof maybePayload.userId !== "string") {
    return null;
  }

  return {
    sessionId: maybePayload.sessionId,
    userId: maybePayload.userId,
  };
}

export async function createUser(params: {
  email: string;
  password: string;
  name: string;
}): Promise<User> {
  const existing = await readData();
  const lowered = params.email.toLowerCase();
  if (existing.users.some((user) => user.email === lowered)) {
    throw new ApiError(409, "email_taken", "An account with this email already exists.");
  }

  const user: User = {
    id: id(),
    email: lowered,
    name: params.name,
    passwordHash: await hash(params.password, 10),
    createdAt: nowIso(),
  };

  await mutateData((data) => {
    data.users.push(user);
  });

  return user;
}

export async function verifyPassword(email: string, password: string) {
  const data = await readData();
  const user = data.users.find((entry) => entry.email === email.toLowerCase());
  if (!user) {
    throw new ApiError(401, "invalid_credentials", "Incorrect email or password.");
  }

  const valid = await compare(password, user.passwordHash);
  if (!valid) {
    throw new ApiError(401, "invalid_credentials", "Incorrect email or password.");
  }

  return user;
}

export async function createSession(userId: string): Promise<Session> {
  const session: Session = {
    id: id(),
    userId,
    createdAt: nowIso(),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString(),
  };

  await mutateData((data) => {
    data.sessions = data.sessions.filter((item) => item.userId !== userId);
    data.sessions.push(session);
  });

  return session;
}

export async function signSession(session: Session) {
  return new SignJWT({ sessionId: session.id, userId: session.userId } satisfies AuthPayload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(session.expiresAt)
    .sign(secret);
}

export async function setSessionCookie(tokenValue: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, tokenValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser() {
  const jar = await cookies();
  const tokenValue = jar.get(SESSION_COOKIE)?.value;
  if (!tokenValue) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(tokenValue, secret);
    const authPayload = parseAuthPayload(payload);
    if (!authPayload) {
      return null;
    }
    const data = await readData();
    const session = data.sessions.find((entry) => entry.id === authPayload.sessionId);
    if (!session || new Date(session.expiresAt).getTime() < Date.now()) {
      return null;
    }
    return data.users.find((user) => user.id === session.userId) ?? null;
  } catch {
    return null;
  }
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) {
    throw new ApiError(401, "unauthorized", "Please sign in.");
  }
  return user;
}

export async function logoutCurrentSession() {
  const jar = await cookies();
  const tokenValue = jar.get(SESSION_COOKIE)?.value;
  if (!tokenValue) {
    return;
  }

  try {
    const { payload } = await jwtVerify(tokenValue, secret);
    const authPayload = parseAuthPayload(payload);
    if (!authPayload) {
      await clearSessionCookie();
      return;
    }
    await mutateData((data) => {
      data.sessions = data.sessions.filter((entry) => entry.id !== authPayload.sessionId);
    });
  } catch {
    // Ignore invalid tokens on logout.
  }

  await clearSessionCookie();
}

export async function getUserContext(userId: string): Promise<{
  organizations: Organization[];
  memberships: OrganizationMember[];
  projects: Project[];
}> {
  const data = await readData();
  const memberships = data.organizationMembers.filter((entry) => entry.userId === userId);
  const organizationIds = new Set(memberships.map((entry) => entry.organizationId));

  return {
    organizations: data.organizations.filter((entry) => organizationIds.has(entry.id)),
    memberships,
    projects: data.projects.filter((entry) => organizationIds.has(entry.organizationId)),
  };
}
