import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { cache } from "react";
import { headers } from "next/headers";
import { db } from "./db";
import { rateLimit } from "./rate-limit";
import { sendWelcome } from "./mail";
import type { Permission } from "@/lib/permissions";

declare module "next-auth" {
  interface Session { uid?: string; sv?: number }
}

class TooMany extends CredentialsSignin { code = "too_many"; }
// Compared against when no account exists, so that timing does not reveal which emails are registered.
const DUMMY = "$2b$11$C6UzMDM.H6dfI/f/IKcEe.3oY1eZr1xXkq1vKQO1xJ0cQ0m8h0n6K";

export const googleEnabled = !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/account/login", error: "/account/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const email = String(raw.email ?? "").trim().toLowerCase();
        const password = String(raw.password ?? "");
        const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "local";
        if (!(await rateLimit(`login:${email}`, 8, 900)) || !(await rateLimit(`login-ip:${ip}`, 40, 900))) throw new TooMany();
        const user = await db.user.findUnique({ where: { email } });
        const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY);
        if (!user || !ok || user.disabled) return null;
        await db.rateLimit.deleteMany({ where: { key: `login:${email}` } }); // only failed attempts should add up
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
    ...(googleEnabled ? [Google] : []),
  ],
  callbacks: {
    async signIn({ account, profile, user }) {
      if (account?.provider !== "google") return true;
      if (!profile?.email || !profile.email_verified) return false;
      const email = profile.email.toLowerCase();
      const existing = await db.user.findUnique({ where: { email } });
      // Staff always use their password, and a password account is never taken over silently.
      if (existing && (existing.disabled || existing.role === "STAFF" || existing.passwordHash)) return false;
      let row = existing;
      if (!row) {
        row = await db.user.create({ data: { email, name: profile.name ?? email } });
        sendWelcome(email, row.name);
      }
      user.id = row.id;
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.uid = user.id;
        token.sv = (await db.user.findUnique({ where: { id: user.id }, select: { sessionVersion: true } }))?.sessionVersion ?? 0;
      }
      return token;
    },
    session({ session, token }) {
      session.uid = token.uid as string;
      session.sv = token.sv as number;
      return session;
    },
  },
});

/** The signed-in user, re-read from the database so that disabled accounts and role changes apply at once. */
export const currentUser = cache(async () => {
  const session = await auth();
  if (!session?.uid) return null;
  const user = await db.user.findUnique({ where: { id: session.uid }, include: { adminRole: true } });
  if (!user || user.disabled || user.sessionVersion !== session.sv) return null;
  return user;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;
export const can = (user: CurrentUser | null, permission: Permission) =>
  !!user && user.role === "STAFF" && !!user.adminRole && (user.adminRole.permissions.includes("*") || user.adminRole.permissions.includes(permission));

export class Forbidden extends Error {}
/** Every admin action and admin API route calls this first. */
export async function requirePermission(permission: Permission) {
  const user = await currentUser();
  if (!can(user, permission)) throw new Forbidden("You don't have permission to do this.");
  return user!;
}
