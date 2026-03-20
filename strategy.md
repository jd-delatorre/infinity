# Infinity AI — Strategy

## Vision

Infinity AI is a self-sustaining website platform. Users describe a website, AI builds it, and then 7 specialist AI agents analyze analytics weekly and make data-driven improvements — forever. 52 recommendations per year, on autopilot.

**Market gap:** AI website builders (Bolt.new, Lovable, v0) stop at "build." Optimization tools (VWO, Optimizely) cost $500+/mo and require humans. Nobody combines both.

---

## Product Architecture

### Core Loop

```
User describes site → AI generates it → Deploys to Vercel
                                              ↓
                                    Weekly cron (Mondays)
                                              ↓
                            Analytics Agent produces Intelligence Brief
                                              ↓
                            Orchestrator dispatches 6 specialist agents
                                              ↓
                            1-3 ranked recommendations created
                                              ↓
                    User approves (or auto-pilot) → AI implements on branch
                                              ↓
                            Preview URL → SAST scan → Production deploy
                                              ↓
                    Learning Evaluator (2 weeks later) → Updates agent playbooks
                                              ↓
                                    Agents get smarter over time
```

### Multi-Agent System (8 Agents)

| Agent | Focus | Runs |
|---|---|---|
| **Orchestrator** | Coordination, conflict resolution, final ranking | Weekly |
| **Analytics** | User behavior vs. owner goals, intelligence briefs | Weekly (first) |
| **Copy** | Headlines, CTAs, body text, microcopy | On dispatch |
| **UX/Design** | Layout, visual hierarchy, spacing, user flows | On dispatch |
| **Performance** | Core Web Vitals, loading speed, bundle size | On dispatch |
| **SEO** | Meta tags, structured data, search visibility | On dispatch |
| **Conversion** | Funnels, social proof, CTA placement | On dispatch |
| **Tech/DevOps** | Dependencies, security patches, framework updates | Monthly |

### Learning System

Each agent has a **playbook** per site that grows over time:
- "What Works" — changes that improved metrics (with data)
- "What Doesn't Work" — changes that hurt metrics (with data)
- "General Patterns" — patterns seen across 3+ sites (cross-site intelligence)

The `learning-evaluator` cron runs Wednesdays, evaluates deployments from 2+ weeks ago, and updates playbooks automatically.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| Styling | Tailwind CSS v4, shadcn/ui v4 (base-nova style) |
| Auth | Clerk v7 |
| Database | PostgreSQL (Neon), Prisma 7 + @prisma/adapter-pg |
| Background Jobs | Inngest v4 (cron + event-driven) |
| AI | Anthropic Claude API (claude-sonnet-4-6) |
| Payments | Stripe (credit-based subscriptions) |
| User Site Repos | GitHub API (Octokit) — 1 repo per site under org |
| User Site Hosting | Vercel API (programmatic project creation) |
| Analytics | PostHog (analytics + feature flags for A/B tests) |
| Security | Semgrep (SAST on every AI-generated branch) |
| Email | Resend (weekly recommendation digests) |

**Runtime:** Node 22 required (Next.js 16 requirement)

---

## Credit-Based Pricing Model

Credits are the unit of consumption. Every AI action costs credits. Credits reset monthly and do not roll over.

### Plans

| Plan | Price | Credits/mo |
|---|---|---|
| Free | $0 | 50 |
| Starter | $29/mo | 200 |
| Pro | $79/mo | 500 |
| Scale | $199/mo | 1,500 |

### Credit Costs

| Action | Credits |
|---|---|
| Generate a new site | ~20 |
| Weekly AI analysis | ~5 |
| Implement a recommendation | ~10 |
| Set up an A/B test | ~5 |

---

## Database Schema (11 Models)

- **User** — Clerk ID, Stripe sub, plan, credit balance/monthly/reset
- **CreditLedger** — Immutable transaction log (every credit change)
- **Site** — GitHub repo, Vercel project, goals, auto-approve toggle, status
- **Recommendation** — Category, agent type, title, reasoning, priority, branch, preview URL, SAST results, status state machine
- **ABTest** — Hypothesis, control/variant branches, traffic split, significance, winner
- **AnalyticsSnapshot** — Weekly metrics (pageviews, bounce rate, CWV, conversion, top pages)
- **Deployment** — Commit SHA, Vercel ID, type (initial/preview/production/rollback)
- **AgentPlaybook** — Per-site + global, markdown content, versioned
- **AgentRun** — Input/output/tokens for every agent execution
- **LearningOutcome** — Metric before/after, percent change, added to playbook flag
- **AuditLog** — Actor (user/AI/system), action, metadata

---

## Inngest Functions

| Function | Trigger | Purpose |
|---|---|---|
| `generate-site` | Event: `site/generate` | 7-step pipeline: create repo → Claude generates code → push → Vercel deploy → init playbooks |
| `weekly-analysis` | Cron: Mon 9AM UTC | Analytics Agent → Orchestrator → Specialists → 1-3 recommendations |
| `implement-recommendation` | Event: `recommendation/approved` | Create branch → Claude modifies code → push → preview deploy → SAST |
| `learning-evaluator` | Cron: Wed 8AM UTC | Evaluate 2-week-old deployments → update playbooks → promote cross-site patterns |

---

## Site Generation Flow

1. User fills wizard (name, description, industry, goals)
2. `POST /api/sites` validates input, checks credits, creates Site record, deducts 20 credits
3. Inngest `generate-site` triggers:
   - Creates GitHub repo under org (`infinityai-sites/{slug}-{id}`)
   - Sends structured prompt to Claude Sonnet 4.6 (16K max tokens)
   - Parses response into file array (regex: ` ```path\ncontent\n``` `)
   - Pushes files via GitHub Git Trees API
   - Creates Vercel project linked to repo
   - Updates Site record with URLs, sets status ACTIVE
   - Initializes 7 agent playbooks for the site

---

## Safety & Control

- **Preview before production** — every change gets a Vercel preview URL
- **SAST scanning** — Semgrep blocks medium+ severity vulnerabilities
- **Build verification** — Vercel preview catches build failures
- **Human-in-the-loop** — default requires approval; auto-pilot is opt-in
- **Rate limiting** — max 3 recommendations/site/week, max 1 auto-deploy/day
- **Rollback** — one-click revert via GitHub API (revert commit)
- **Audit log** — every action recorded with actor, timestamp, metadata
- **Credit gating** — actions blocked when credits exhausted

---

## Phased Roadmap

### Phase 1: Foundation (Current) ✅
Build + deploy: user describes a site, AI generates it, it goes live.
- Project scaffolding, database, auth, Stripe
- Dashboard with site management
- Credit system with ledger
- `generate-site` Inngest function
- Marketing landing page + pricing

### Phase 2: Intelligence Loop (Next)
Weekly AI recommendations with preview + one-click deploy.
- PostHog integration
- Multi-agent weekly analysis
- Recommendation UI (approve/reject/preview)
- Implementation pipeline (branch → preview → deploy)
- Learning evaluator + playbook updates
- Email digests (Resend)
- SAST scanning

### Phase 3: Autonomy (Future)
A/B testing, auto-pilot, dependency management.
- PostHog feature flags for traffic splitting
- Statistical significance calculation
- Auto-pilot mode per site
- Dependency updater cron
- Custom domain configuration

### Phase 4+
- Team collaboration
- White-label for agencies
- API access
- Template marketplace
- E-commerce integration
- Multi-language support
