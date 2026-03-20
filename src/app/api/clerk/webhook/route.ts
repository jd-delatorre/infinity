import { headers } from "next/headers";
import { Webhook } from "svix";
import { db } from "@/lib/db";
import { NextResponse } from "next/server";

interface WebhookEvent {
  type: string;
  data: {
    id: string;
    email_addresses: Array<{ email_address: string }>;
    first_name: string | null;
    last_name: string | null;
  };
}

export async function POST(request: Request) {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET;

  if (!WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 500 }
    );
  }

  const headerPayload = await headers();
  const svixId = headerPayload.get("svix-id");
  const svixTimestamp = headerPayload.get("svix-timestamp");
  const svixSignature = headerPayload.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json({ error: "Missing svix headers" }, { status: 400 });
  }

  const payload = await request.json();
  const body = JSON.stringify(payload);

  const wh = new Webhook(WEBHOOK_SECRET);
  let evt: WebhookEvent;

  try {
    evt = wh.verify(body, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    }) as WebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (evt.type === "user.created") {
    const email = evt.data.email_addresses[0]?.email_address ?? "";
    const name = [evt.data.first_name, evt.data.last_name]
      .filter(Boolean)
      .join(" ");

    await db.user.upsert({
      where: { clerkUserId: evt.data.id },
      create: {
        clerkUserId: evt.data.id,
        email,
        name: name || null,
      },
      update: {
        email,
        name: name || null,
      },
    });
  }

  if (evt.type === "user.updated") {
    const email = evt.data.email_addresses[0]?.email_address ?? "";
    const name = [evt.data.first_name, evt.data.last_name]
      .filter(Boolean)
      .join(" ");

    await db.user.updateMany({
      where: { clerkUserId: evt.data.id },
      data: { email, name: name || null },
    });
  }

  if (evt.type === "user.deleted") {
    await db.user.deleteMany({
      where: { clerkUserId: evt.data.id },
    });
  }

  return NextResponse.json({ success: true });
}
