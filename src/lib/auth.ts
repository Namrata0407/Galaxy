import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

export async function requireUserId(): Promise<string> {
  const { userId } = await auth();
  if (!userId) throw new Error("UNAUTHORIZED");
  return userId;
}

/**
 * Ensures a User row exists for the current Clerk user. Safe to call in
 * page load paths before the Clerk webhook has run (e.g. first local dev).
 */
export async function ensureUserRow(): Promise<string> {
  const userId = await requireUserId();
  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (existing) return userId;
  const cu = await currentUser();
  const email =
    cu?.emailAddresses.find((e) => e.id === cu?.primaryEmailAddressId)
      ?.emailAddress ??
    cu?.emailAddresses[0]?.emailAddress ??
    `${userId}@no-email.local`;
  const name =
    [cu?.firstName, cu?.lastName].filter(Boolean).join(" ") || null;
  await prisma.user.upsert({
    where: { id: userId },
    create: { id: userId, email, name, imageUrl: cu?.imageUrl ?? null },
    update: { email, name, imageUrl: cu?.imageUrl ?? null },
  });
  return userId;
}
