import { headers } from "next/headers";
import { Webhook } from "svix";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type ClerkEmail = { email_address: string; id: string };
type ClerkUserEvent = {
  type: "user.created" | "user.updated" | "user.deleted";
  data: {
    id: string;
    email_addresses: ClerkEmail[];
    primary_email_address_id?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    image_url?: string | null;
  };
};

export async function POST(req: Request) {
  const secret = process.env.CLERK_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CLERK_WEBHOOK_SECRET not configured" },
      { status: 500 },
    );
  }

  const h = await headers();
  const svix_id = h.get("svix-id");
  const svix_timestamp = h.get("svix-timestamp");
  const svix_signature = h.get("svix-signature");
  if (!svix_id || !svix_timestamp || !svix_signature) {
    return NextResponse.json({ error: "Missing svix headers" }, { status: 400 });
  }

  const payload = await req.text();
  let evt: ClerkUserEvent;
  try {
    evt = new Webhook(secret).verify(payload, {
      "svix-id": svix_id,
      "svix-timestamp": svix_timestamp,
      "svix-signature": svix_signature,
    }) as ClerkUserEvent;
  } catch (err) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (evt.type === "user.created" || evt.type === "user.updated") {
    const data = evt.data;
    const primaryId = data.primary_email_address_id;
    const primary =
      data.email_addresses.find((e) => e.id === primaryId) ??
      data.email_addresses[0];
    const email = primary?.email_address ?? `${data.id}@no-email.local`;
    const name =
      [data.first_name, data.last_name].filter(Boolean).join(" ") || null;
    await prisma.user.upsert({
      where: { id: data.id },
      create: {
        id: data.id,
        email,
        name,
        imageUrl: data.image_url ?? null,
      },
      update: {
        email,
        name,
        imageUrl: data.image_url ?? null,
      },
    });
  } else if (evt.type === "user.deleted") {
    await prisma.user.delete({ where: { id: evt.data.id } }).catch(() => {});
  }

  return NextResponse.json({ ok: true });
}
