# Infinity AI — Tasks

Last updated: 2026-03-19

---

## Phase 1: Foundation

### Completed ✅

- [x] Project scaffolding (Next.js 16, React 19, Tailwind v4, shadcn/ui v4)
- [x] Prisma 7 schema with all 11 models (User, CreditLedger, Site, Recommendation, ABTest, AnalyticsSnapshot, Deployment, AgentPlaybook, AgentRun, LearningOutcome, AuditLog)
- [x] Prisma config for Neon PostgreSQL (`prisma.config.ts` + `@prisma/adapter-pg`)
- [x] Clerk auth integration (middleware, sign-in/sign-up pages, webhook for user sync)
- [x] Credit system (`src/lib/credits.ts` — costs, plan allocation, deduct/add/reset/hasCredits)
- [x] Stripe integration (checkout session, webhook for subscription lifecycle, credit replenishment on `invoice.paid`)
- [x] Marketing landing page (hero with gradient text + glow, how-it-works, 7 agents showcase, safety section, CTA)
- [x] Pricing page (4 tiers: Free/Starter/Pro/Scale, credit-based, cost explainer)
- [x] Dark mode with indigo accent theme (oklch color system, permanent dark class)
- [x] Font update (Inter + JetBrains Mono replacing broken Geist)
- [x] Dashboard layout with sidebar navigation
- [x] Dashboard overview page (credits, sites, pending recs, plan)
- [x] Sites list page (`/dashboard/sites`)
- [x] Site detail page (`/dashboard/sites/[siteId]` — analytics cards, recommendations, deployments, goals)
- [x] Create Site wizard (`/dashboard/sites/new` — name, description, industry, goals)
- [x] Settings page (`/dashboard/settings` — plan, credits, account info)
- [x] Recommendation card component (approve/reject, agent badge, preview link, status)
- [x] API routes: sites CRUD, recommendation approve/reject, Inngest handler, Stripe checkout/webhooks, Clerk webhook
- [x] `generate-site` Inngest function (7-step: create repo → Claude → push → Vercel → update DB → init playbooks)
- [x] `weekly-analysis` Inngest function (Analytics Agent → Orchestrator → Specialists → recommendations)
- [x] `implement-recommendation` Inngest function (branch → Claude modifies → push → preview deploy)
- [x] `learning-evaluator` Inngest function (evaluate 2-week-old deploys → update playbooks → cross-site patterns)
- [x] GitHub operations library (create repo, branches, read/write files, PRs, merge, revert, list files)
- [x] Vercel deployment library (create project, get deployment, add domain, set env vars)
- [x] Claude AI client + site generation prompt
- [x] TypeScript types for SiteIntelligenceBrief, AgentProposal, CreateSiteInput
- [x] Test cases document (5 scenarios: SaaS, Restaurant, Portfolio, Agency, E-commerce)
- [x] Strategy document
- [x] `.env.example` with all required keys documented

### In Progress 🔄

- [ ] **Run Prisma migration** — Schema is defined but database tables not yet created. Need to run `npx prisma migrate dev` with valid DATABASE_URL.
- [ ] **End-to-end testing** — Create a test site using Test Case 1 (InvoiceFlow) and verify the full generation pipeline works: credits deducted → GitHub repo created → Claude generates code → files pushed → Vercel deploys → site goes live.

### Remaining for Phase 1 🔲

- [ ] **Verify Inngest dev server** — Run `npx inngest-cli@latest dev` alongside the app and confirm functions register correctly.
- [ ] **Test credit deduction flow** — Verify credits are deducted on site creation and the insufficient credits error works.
- [ ] **Test Stripe checkout flow** — Create a test subscription, verify plan upgrade, credit allocation, and webhook processing.
- [ ] **Test Clerk webhook** — Verify user creation/update/deletion syncs to database.
- [ ] **Add loading states** — Site detail page should poll/refresh when status is GENERATING.
- [ ] **Error handling** — Add proper error boundaries and user-facing error messages for failed generation.
- [ ] **Mobile responsive dashboard** — Sidebar is hidden on mobile (`hidden lg:block`), need a mobile menu/sheet.

---

## Phase 2: Intelligence Loop

### Not Started 🔲

- [ ] **PostHog integration** — Inject PostHog snippet into generated sites, create PostHog API client for server-side analytics fetching.
- [ ] **Analytics snapshot collection** — Replace placeholder snapshot in `weekly-analysis.ts` with real PostHog data (pageviews, bounce rate, session duration, exit pages, user flows).
- [ ] **PageSpeed Insights integration** — Programmatic Lighthouse via Google PageSpeed Insights API for Core Web Vitals.
- [ ] **Analytics dashboard** — Charts and graphs on site detail page showing weekly metrics and trends (consider Recharts or Chart.js).
- [ ] **Week-over-week trend display** — Show metric changes with up/down arrows and percentage changes.
- [ ] **Recommendation email digest** — Weekly email via Resend with recommendation summaries and one-click approve links.
- [ ] **SAST scanning** — Integrate Semgrep to scan AI-generated branches before allowing production deploy.
- [ ] **One-click deploy** — After preview approval, create PR and auto-merge to main → Vercel deploys production.
- [ ] **Rollback functionality** — One-click revert button on deployments that creates a revert commit via GitHub API.
- [ ] **Audit log UI** — Page to view all actions taken on a site (who, what, when).
- [ ] **Agent playbook viewer** — Dashboard page to view what each agent has learned about a specific site.
- [ ] **Vercel webhook handler** — Listen for deployment status changes (building → ready / error) and update Deployment records.

---

## Phase 3: Autonomy

### Not Started 🔲

- [ ] **A/B testing framework** — PostHog feature flags for traffic splitting, create ABTest records from recommendations.
- [ ] **A/B test monitoring cron** — Daily check for statistical significance (chi-squared or Z-test).
- [ ] **Auto-deploy A/B winners** — When variant wins, auto-merge branch to main.
- [ ] **Auto-pilot mode** — Per-site toggle that auto-approves recommendations matching configurable criteria (category, priority threshold).
- [ ] **Dependency updater cron** — Monthly check of `package.json` against npm registry, create recommendations for updates.
- [ ] **Custom domain configuration** — UI for adding custom domains via Vercel Domains API.
- [ ] **Advanced analytics dashboard** — Conversion funnel visualization, goal tracking against user-defined goals.

---

## Bugs & Fixes 🐛

- [x] Fixed: Sidebar "Sites" link pointed to wrong URL (now `/dashboard/sites`)
- [x] Fixed: Missing `/dashboard/settings` page (created)
- [x] Fixed: `geistSans` reference error after font swap (cleared `.next` cache)
- [x] Fixed: Prisma 7 schema — removed `url` from datasource, added `prisma.config.ts`
- [x] Fixed: Inngest v4 — migrated from 3-arg to 2-arg `createFunction` with `triggers` array
- [x] Fixed: shadcn v4 Button `asChild` — bridged to `render` prop for `@base-ui/react`
- [x] Fixed: Stripe SDK build error — added placeholder key for build-time initialization
- [x] Fixed: Anthropic SDK build error — same placeholder pattern
- [x] Fixed: CSS `--font-sans` circular reference — mapped to `var(--font-geist-sans)` with Inter fallback
- [ ] **Middleware deprecation warning** — Next.js 16 warns that `middleware` should be migrated to `proxy`. Works for now but should be addressed.
- [ ] **npm audit vulnerabilities** — 9 vulnerabilities (5 moderate, 4 high). Run `npm audit fix` and assess.

---

## Technical Debt 📋

- [ ] **Replace placeholder API keys** — Anthropic and Stripe clients use placeholder keys at build time. Consider using `dynamic = "force-dynamic"` on API routes instead.
- [ ] **Add Zod validation** — API routes for site update (`PATCH /api/sites/[siteId]`) lack input validation.
- [ ] **Add rate limiting** — API routes have no rate limiting. Consider `@upstash/ratelimit`.
- [ ] **Database indexes** — Review query patterns and add missing indexes once real data flows.
- [ ] **Error logging** — No structured logging. Consider Sentry or PostHog error tracking.
- [ ] **Tests** — No unit or integration tests. Consider Vitest for unit tests, Playwright for E2E.
- [ ] **CI/CD** — No GitHub Actions pipeline. Need: lint, type check, build, test, deploy.
