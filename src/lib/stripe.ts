import Stripe from "stripe";

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_placeholder", {
  apiVersion: "2026-02-25.clover",
  typescript: true,
});

export const PLANS = {
  STARTER: {
    priceId: process.env.STRIPE_STARTER_PRICE_ID ?? "",
    name: "Starter",
    price: 29,
    credits: 200,
  },
  PRO: {
    priceId: process.env.STRIPE_PRO_PRICE_ID ?? "",
    name: "Pro",
    price: 79,
    credits: 500,
  },
  SCALE: {
    priceId: process.env.STRIPE_SCALE_PRICE_ID ?? "",
    name: "Scale",
    price: 199,
    credits: 1500,
  },
} as const;
