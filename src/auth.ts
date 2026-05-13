import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { prisma } from "@/server/db/prisma";
import { env } from "@/lib/env";

const credentialsSchema = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(128),
});

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
    } & DefaultSession["user"];
  }
  interface User {
    username?: string;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { username: parsed.data.username.toLowerCase().trim() },
        });
        if (!user) return null;

        const passwordOk = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!passwordOk) return null;

        return {
          id: user.id,
          name: user.name ?? user.username,
          email: user.email ?? null,
          image: user.image ?? null,
          username: user.username,
        };
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user) {
        (token as { id?: string }).id = (user as { id?: string }).id;
        (token as { username?: string }).username = (user as { username?: string }).username;
      }
      return token;
    },
    session: async ({ session, token }) => {
      const id = (token as { id?: string }).id;
      const username = (token as { username?: string }).username;
      if (session.user && id) {
        session.user.id = id;
        session.user.username = username ?? "";
      }
      return session;
    },
  },
  secret: env.NEXTAUTH_SECRET,
});
