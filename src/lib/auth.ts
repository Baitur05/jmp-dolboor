import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { db } from "./db";
import { hashPassword, verifyPassword } from "./password";
import { clientIp } from "./client-ip";
import { deviceCookieFromHeader, readDeviceCookie } from "./device-cookie";
import { clearAttempts, loginKey, reserveAttempt } from "./ratelimit";
import type { Role } from "./permissions";

class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}

const credentialsSchema = z.object({
  login: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});

let dummy: Promise<string> | null = null;
const dummyHash = () => (dummy ??= hashPassword("timing-equalizer"));

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 14 },
  pages: { signIn: "/login" },
  trustHost: true,
  providers: [
    Credentials({
      credentials: { login: {}, password: {} },
      async authorize(raw, request) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { login, password } = parsed.data;
        const device = readDeviceCookie(deviceCookieFromHeader(request.headers), login);
        const key = loginKey(login, clientIp(request.headers), device);
        if (!(await reserveAttempt(key))) throw new RateLimited();

        const user = await db.user.findUnique({ where: { login: login.toLowerCase() } });
        // Сравниваем хеш даже для несуществующего пользователя — одинаковое время ответа.
        const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash()));
        if (!user || !ok || !user.isActive) return null; // попытка уже записана
        await clearAttempts(key);
        await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
        return { id: user.id, name: user.name, role: user.role, teamId: user.teamId, sessionVersion: user.sessionVersion };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id as string;
        token.role = (user as { role: Role }).role;
        token.teamId = (user as { teamId: string | null }).teamId;
        token.sv = (user as { sessionVersion: number }).sessionVersion;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.uid as string;
      session.user.role = token.role as Role;
      session.user.teamId = (token.teamId as string | null) ?? null;
      // Сессии, выданные до появления версий, соответствуют версии 0
      session.user.sessionVersion = (token.sv as number | undefined) ?? 0;
      return session;
    },
  },
});
