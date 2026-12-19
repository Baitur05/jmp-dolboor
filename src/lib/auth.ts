import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { db } from "./db";
import { hashPassword, verifyPassword } from "./password";
import { isLoginBlocked, loginKey, recordLoginAttempt } from "./ratelimit";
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

function clientIp(request: Request) {
  const fwd = request.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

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
        const key = loginKey(login, clientIp(request));
        if (await isLoginBlocked(key)) throw new RateLimited();

        const user = await db.user.findUnique({ where: { login: login.toLowerCase() } });
        // Сравниваем хеш даже для несуществующего пользователя — одинаковое время ответа.
        const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash()));
        if (!user || !ok || !user.isActive) {
          await recordLoginAttempt(key, false);
          return null;
        }
        await recordLoginAttempt(key, true);
        await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
        return { id: user.id, name: user.name, role: user.role, teamId: user.teamId };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id as string;
        token.role = (user as { role: Role }).role;
        token.teamId = (user as { teamId: string | null }).teamId;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.uid as string;
      session.user.role = token.role as Role;
      session.user.teamId = (token.teamId as string | null) ?? null;
      return session;
    },
  },
});
