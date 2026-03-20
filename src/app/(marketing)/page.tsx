import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  ArrowRight,
  BarChart3,
  RefreshCw,
  Shield,
  Zap,
  Bot,
  GitBranch,
  Eye,
  TrendingUp,
} from "lucide-react";

export default async function HomePage() {
  const { userId } = await auth();
  if (userId) redirect("/dashboard");

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        {/* Glow effect */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[800px] rounded-full bg-primary/20 blur-[120px]" />
        </div>

        <div className="mx-auto max-w-6xl px-6 py-28 text-center">
          <Badge variant="secondary" className="mb-6 border-primary/20 bg-primary/10 text-primary">
            52 improvements per year, on autopilot
          </Badge>
          <h1 className="mx-auto max-w-3xl text-5xl font-bold tracking-tight sm:text-6xl lg:text-7xl">
            Websites that improve themselves,{" "}
            <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">
              forever
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground leading-relaxed">
            Describe your website. Our AI builds it. Then 7 specialist AI agents
            analyze your analytics every week and make data-driven improvements —
            automatically.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Button size="lg" asChild>
              <Link href="/sign-up">
                Get Started Free
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/pricing">View Pricing</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-border/50 bg-secondary/30 py-24">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight">
            How it works
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-muted-foreground">
            From description to self-improving website in 3 steps.
          </p>

          <div className="mt-16 grid gap-8 md:grid-cols-3">
            <Step
              number="1"
              title="Describe your site"
              description="Tell us about your business, your goals, and what you want your website to accomplish."
            />
            <Step
              number="2"
              title="AI builds it"
              description="Our AI generates a complete, production-ready website and deploys it live in minutes."
            />
            <Step
              number="3"
              title="It improves forever"
              description="Every week, 7 AI agents analyze your analytics and make data-driven improvements to your site."
            />
          </div>
        </div>
      </section>

      {/* AI Agents */}
      <section className="py-24">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight">
            7 specialist AI agents working for you
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-muted-foreground">
            Each agent has a specific focus and learns what works for YOUR site
            over time.
          </p>

          <div className="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <AgentCard
              icon={<BarChart3 className="h-5 w-5" />}
              name="Analytics Agent"
              description="Maps where users go vs. where you want them to go. Produces weekly intelligence briefs."
            />
            <AgentCard
              icon={<Sparkles className="h-5 w-5" />}
              name="Copy Agent"
              description="Optimizes headlines, CTAs, and body text based on bounce rates and engagement data."
            />
            <AgentCard
              icon={<Eye className="h-5 w-5" />}
              name="UX/Design Agent"
              description="Improves layout, visual hierarchy, and user flows based on behavioral patterns."
            />
            <AgentCard
              icon={<Zap className="h-5 w-5" />}
              name="Performance Agent"
              description="Optimizes Core Web Vitals, loading speed, and bundle size."
            />
            <AgentCard
              icon={<TrendingUp className="h-5 w-5" />}
              name="SEO Agent"
              description="Improves meta tags, structured data, and search visibility."
            />
            <AgentCard
              icon={<Bot className="h-5 w-5" />}
              name="Conversion Agent"
              description="Optimizes funnels, CTAs, and social proof placement."
            />
            <AgentCard
              icon={<Shield className="h-5 w-5" />}
              name="Tech/DevOps Agent"
              description="Keeps dependencies updated and applies security patches."
            />
            <AgentCard
              icon={<RefreshCw className="h-5 w-5" />}
              name="Learning System"
              description="Every agent learns from outcomes. What works gets reinforced. What doesn't gets avoided."
            />
          </div>
        </div>
      </section>

      {/* Safety */}
      <section className="border-t border-border/50 bg-secondary/30 py-24">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight">
            You're always in control
          </h2>
          <div className="mt-16 grid gap-8 md:grid-cols-3">
            <FeatureCard
              icon={<Eye className="h-5 w-5" />}
              title="Preview before deploy"
              description="Every change gets a preview URL. See exactly what will change before it goes live."
            />
            <FeatureCard
              icon={<GitBranch className="h-5 w-5" />}
              title="Full version control"
              description="Every change is a Git commit. Roll back any change with one click."
            />
            <FeatureCard
              icon={<Shield className="h-5 w-5" />}
              title="Security scanning"
              description="Every AI-generated change is scanned for vulnerabilities before deployment."
            />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative py-24">
        <div className="absolute inset-0 -z-10">
          <div className="absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 h-[400px] w-[600px] rounded-full bg-primary/15 blur-[100px]" />
        </div>
        <div className="mx-auto max-w-3xl px-6 text-center">
          <h2 className="text-3xl font-bold tracking-tight">
            Stop rebuilding. Start improving.
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Your competitors update their sites quarterly. Yours will update
            weekly — automatically.
          </p>
          <Button size="lg" className="mt-8" asChild>
            <Link href="/sign-up">
              Get Started Free
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}

function Step({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <div className="text-center">
      <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
        {number}
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function AgentCard({
  icon,
  name,
  description,
}: {
  icon: React.ReactNode;
  name: string;
  description: string;
}) {
  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm transition-colors hover:border-primary/30">
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <span className="text-primary">{icon}</span>
          <CardTitle className="text-sm">{name}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="text-center">
      <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
        {icon}
      </div>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
