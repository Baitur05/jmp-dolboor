import type { DefaultSession } from "next-auth";
import type { Role } from "@/lib/permissions";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: Role; teamId: string | null; sessionVersion: number } & DefaultSession["user"];
  }
}
