import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Zap } from "lucide-react";

const plans = [
  {
    name: "Free",
    price: "$0",
    description: "Try it out — build your first site.",
    credits: "50",
    features: [
      "50 credits/month",
      "AI site generation (~20 credits)",
      "Weekly analysis (~5 credits)",
      "Manual approval only",
      "Community support",
    ],
    cta: "Get Started",
    href: "/sign-up",
    popular: false,
  },
  {
    name: "Starter",
    price: "$29",
    period: "/mo",
    description: "For creators getting serious about growth.",
    credits: "200",
    features: [
      "200 credits/month",
      "Everything in Free",
      "Preview deployments",
      "One-click deploy",
      "Email recommendations",
      "Analytics dashboard",
      "Email support",
    ],
    cta: "Start Free Trial",
    href: "/sign-up",
    popular: true,
  },
  {
    name: "Pro",
    price: "$79",
    period: "/mo",
    description: "For growing businesses that want autonomy.",
    credits: "500",
    features: [
      "500 credits/month",
      "Everything in Starter",
      "Auto-pilot mode",
      "A/B testing",
      "Dependency auto-updates",
      "Custom domains",
      "Priority support",
    ],
    cta: "Start Free Trial",
    href: "/sign-up",
    popular: false,
  },
  {
    name: "Scale",
    price: "$199",
    period: "/mo",
    description: "For agencies and power users.",
    credits: "1,500",
    features: [
      "1,500 credits/month",
      "Everything in Pro",
      "White-label option",
      "API access",
      "Dedicated account manager",
      "Custom AI training",
      "SLA guarantee",
    ],
    cta: "Contact Sales",
    href: "/sign-up",
    popular: false,
  },
];

const creditCosts = [
  { action: "Generate a new site", cost: "~20 credits" },
  { action: "Weekly AI analysis", cost: "~5 credits" },
  { action: "Implement a recommendation", cost: "~10 credits" },
  { action: "Set up an A/B test", cost: "~5 credits" },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-24">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">
          Simple, credit-based pricing
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Pay for what you use. Every AI action consumes credits.
          <br />
          No per-site fees. No hidden costs.
        </p>
      </div>

      {/* Plans */}
      <div className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => (
          <Card
            key={plan.name}
            className={
              plan.popular
                ? "border-primary/50 shadow-lg shadow-primary/10 bg-card/80"
                : "border-border/50"
            }
          >
            <CardHeader>
              {plan.popular && (
                <Badge className="w-fit mb-2">Most Popular</Badge>
              )}
              <CardTitle>{plan.name}</CardTitle>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold">{plan.price}</span>
                {plan.period && (
                  <span className="text-muted-foreground">{plan.period}</span>
                )}
              </div>
              <CardDescription>{plan.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2 rounded-md bg-primary/10 px-3 py-2">
                <Zap className="h-4 w-4 text-primary" />
                <span className="text-sm font-semibold">
                  {plan.credits} credits/mo
                </span>
              </div>
              <Button
                className="w-full"
                variant={plan.popular ? "default" : "outline"}
                asChild
              >
                <Link href={plan.href}>{plan.cta}</Link>
              </Button>
              <ul className="space-y-2">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-2 text-sm">
                    <Check className="h-4 w-4 text-primary shrink-0" />
                    {feature}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Credit costs explainer */}
      <div className="mt-24">
        <h2 className="text-center text-2xl font-bold tracking-tight">
          How credits work
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-muted-foreground">
          Every AI action consumes credits based on complexity. Credits reset
          monthly and do not roll over.
        </p>
        <div className="mx-auto mt-10 max-w-lg">
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                {creditCosts.map((item) => (
                  <div
                    key={item.action}
                    className="flex items-center justify-between text-sm"
                  >
                    <span>{item.action}</span>
                    <span className="font-medium">{item.cost}</span>
                  </div>
                ))}
              </div>
              <div className="mt-6 rounded-md bg-muted p-3 text-xs text-muted-foreground">
                Credit costs vary slightly based on site complexity. The values
                above are typical. When credits run out, AI actions pause until
                your next monthly reset.
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
