import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { addCredits } from "@/lib/credits";

/**
 * POST /api/admin/credits
 * Add credits to the current user's account (for testing/admin use).
 * Body: { amount: number }
 */
export async function POST(request: Request) {
  const { userId: clerkUserId } = await auth();
  if (!clerkUserId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const amount = Number(body.amount);

  if (!amount || amount <= 0 || amount > 10000) {
    return NextResponse.json(
      { error: "Amount must be between 1 and 10000" },
      { status: 400 }
    );
  }

  // Find the internal user by Clerk ID
  const user = await db.user.findUnique({
    where: { clerkUserId },
    select: { id: true, email: true, creditsBalance: true },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found in database" }, { status: 404 });
  }

  const newBalance = await addCredits(
    user.id,
    amount,
    "MANUAL_ADJUSTMENT",
    `Admin credit adjustment: +${amount} credits (testing)`
  );

  return NextResponse.json({
    success: true,
    previousBalance: user.creditsBalance,
    added: amount,
    newBalance,
  });
}
