import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { stripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import { PLAN_CREDITS } from "@/lib/credits";
import { addCredits } from "@/lib/credits";
import type Stripe from "stripe";
import type { Plan } from "@/generated/prisma";

export async function POST(request: Request) {
  const body = await request.text();
  const headerPayload = await headers();
  const signature = headerPayload.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET ?? ""
    );
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      const plan = session.metadata?.plan as Plan | undefined;

      if (userId && plan) {
        const monthlyCredits = PLAN_CREDITS[plan] ?? 50;

        await db.user.update({
          where: { id: userId },
          data: {
            plan,
            stripeSubscriptionId: session.subscription as string,
            creditsBalance: monthlyCredits,
            creditsMonthly: monthlyCredits,
            creditsResetAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        });

        await addCredits(
          userId,
          monthlyCredits,
          "PLAN_UPGRADE",
          `Upgraded to ${plan} plan (${monthlyCredits} credits)`
        );
      }
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId =
        typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer.id;

      await db.user.updateMany({
        where: { stripeCustomerId: customerId },
        data: {
          plan: "FREE",
          stripeSubscriptionId: null,
          creditsBalance: PLAN_CREDITS.FREE,
          creditsMonthly: PLAN_CREDITS.FREE,
        },
      });
      break;
    }

    case "invoice.paid": {
      // Monthly subscription renewal — reset credits
      const invoice = event.data.object as Stripe.Invoice;
      const customerId =
        typeof invoice.customer === "string"
          ? invoice.customer
          : invoice.customer?.id;

      if (customerId && invoice.billing_reason === "subscription_cycle") {
        const user = await db.user.findFirst({
          where: { stripeCustomerId: customerId },
        });

        if (user) {
          const monthlyCredits = PLAN_CREDITS[user.plan] ?? 50;
          await db.user.update({
            where: { id: user.id },
            data: {
              creditsBalance: monthlyCredits,
              creditsResetAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            },
          });

          await addCredits(
            user.id,
            monthlyCredits,
            "MONTHLY_RESET",
            `Monthly credit reset (${user.plan} plan: ${monthlyCredits} credits)`
          );
        }
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
