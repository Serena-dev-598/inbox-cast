import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { prisma } from "@/server/db/prisma";

const signupSchema = z.object({
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(32, "Username is too long")
    .regex(/^[a-z0-9_.-]+$/i, "Only letters, numbers, _ . - are allowed"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
  email: z
    .string()
    .email("Please enter a valid email")
    .optional()
    .or(z.literal("")),
  name: z.string().max(80).optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid signup payload" },
      { status: 400 },
    );
  }

  const username = parsed.data.username.toLowerCase().trim();
  const email = parsed.data.email && parsed.data.email.length > 0
    ? parsed.data.email.toLowerCase().trim()
    : undefined;

  const existing = await prisma.user.findFirst({
    where: {
      OR: [
        { username },
        ...(email ? [{ email }] : []),
      ],
    },
    select: { id: true, username: true, email: true },
  });

  if (existing) {
    return NextResponse.json(
      { error: existing.username === username ? "Username is taken" : "Email is already in use" },
      { status: 409 },
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);

  const user = await prisma.user.create({
    data: {
      username,
      email,
      name: parsed.data.name?.trim() || username,
      passwordHash,
    },
    select: { id: true, username: true, email: true, name: true },
  });

  return NextResponse.json({ user }, { status: 201 });
}
