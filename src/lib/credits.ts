import { db } from "@/lib/db";
import type { CreditAction } from "@/generated/prisma";

// Credit costs per action
export const CREDIT_COSTS = {
  SITE_GENERATION: 20,
  WEEKLY_ANALYSIS: 5,
  IMPLEMENT_REC: 10,
  AB_TEST_SETUP: 5,
} as const;

// Credits per plan per month
export const PLAN_CREDITS = {
  FREE: 50,
  STARTER: 200,
  PRO: 500,
  SCALE: 1500,
} as const;

/**
 * Check if a user has enough credits for an action
 */
export async function hasCredits(
  userId: string,
  action: keyof typeof CREDIT_COSTS
): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { creditsBalance: true },
  });
  if (!user) return false;
  return user.creditsBalance >= CREDIT_COSTS[action];
}

/**
 * Deduct credits for an action. Returns false if insufficient credits.
 */
export async function deductCredits(
  userId: string,
  action: CreditAction,
  description: string,
  refs?: { siteId?: string; recommendationId?: string }
): Promise<{ success: boolean; balance: number }> {
  const cost: number =
    (CREDIT_COSTS as Record<string, number>)[action] ?? 0;

  if (cost === 0) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { creditsBalance: true },
    });
    return { success: true, balance: user?.creditsBalance ?? 0 };
  }

  // Atomic check-and-deduct to prevent race conditions
  try {
    const user = await db.user.update({
      where: {
        id: userId,
        creditsBalance: { gte: cost },
      },
      data: {
        creditsBalance: { decrement: cost },
      },
      select: { creditsBalance: true },
    });

    // Record in ledger
    await db.creditLedger.create({
      data: {
        userId,
        amount: -cost,
        balance: user.creditsBalance,
        action,
        description,
        siteId: refs?.siteId,
        recommendationId: refs?.recommendationId,
      },
    });

    return { success: true, balance: user.creditsBalance };
  } catch {
    // Update failed — insufficient credits
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { creditsBalance: true },
    });
    return { success: false, balance: user?.creditsBalance ?? 0 };
  }
}

/**
 * Add credits to a user (for plan upgrades, resets, adjustments)
 */
export async function addCredits(
  userId: string,
  amount: number,
  action: CreditAction,
  description: string
): Promise<number> {
  const user = await db.user.update({
    where: { id: userId },
    data: {
      creditsBalance: { increment: amount },
    },
    select: { creditsBalance: true },
  });

  await db.creditLedger.create({
    data: {
      userId,
      amount,
      balance: user.creditsBalance,
      action,
      description,
    },
  });

  return user.creditsBalance;
}

/**
 * Reset credits for a user (monthly cycle)
 */
export async function resetMonthlyCredits(userId: string): Promise<number> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { plan: true, creditsMonthly: true },
  });
  if (!user) return 0;

  const monthlyCredits = PLAN_CREDITS[user.plan] ?? 50;

  const updated = await db.user.update({
    where: { id: userId },
    data: {
      creditsBalance: monthlyCredits,
      creditsMonthly: monthlyCredits,
      creditsResetAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
    select: { creditsBalance: true },
  });

  await db.creditLedger.create({
    data: {
      userId,
      amount: monthlyCredits,
      balance: updated.creditsBalance,
      action: "MONTHLY_RESET",
      description: `Monthly credit reset (${user.plan} plan: ${monthlyCredits} credits)`,
    },
  });

  return updated.creditsBalance;
}
