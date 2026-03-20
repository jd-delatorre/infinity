# Infinity AI — Comprehensive Test Cases

Covers all 5 phases of the guided site creation flow: Planning, Architecture, Build, Preview, Deploy.
Each test describes the exact action and the expected outcome.

---

## Phase 1 — Planning Chat

### Basic Conversation Flow
- [ ] **P1-01**: Navigate to `/dashboard/sites/new`, enter "My Test Site", click "Start Planning". **Expect**: POST to `/api/sites` returns 201 with `status: PLANNING`, redirected to `/dashboard/sites/{id}/create`.
- [ ] **P1-02**: On the create page, phase stepper shows "Planning" as active (step 1 highlighted). **Expect**: Four other steps (Architecture, Build, Preview, Deploy) shown as upcoming.
- [ ] **P1-03**: Type "I want a landing page for my SaaS product" and send. **Expect**: Message appears right-aligned, AI response streams in left-aligned. AI asks a focused follow-up question (not a wall of questions).
- [ ] **P1-04**: Continue chatting for 5+ messages covering site type, audience, pages, CTAs, and visual preferences. **Expect**: AI asks ONE question at a time, periodically summarizes understanding.
- [ ] **P1-05**: After sufficient conversation, AI includes `"readyToArchitect": true` signal in its response. **Expect**: A "Ready to generate architecture" button becomes visible in the UI.

### Edge Cases
- [ ] **P1-06**: Send an empty message (just spaces). **Expect**: Client-side validation prevents send OR API returns 400 with "Message is required".
- [ ] **P1-07**: Send a very long message (5000+ characters of detailed requirements). **Expect**: Message is saved and AI responds normally without truncation errors.
- [ ] **P1-08**: Send 3 messages in rapid succession (before prior AI response finishes). **Expect**: Messages queue or the UI disables the send button while streaming. No duplicate or out-of-order messages in DB.
- [ ] **P1-09**: Send a message that is only punctuation or emoji ("!!!???"). **Expect**: AI handles gracefully, possibly asks a clarifying question.
- [ ] **P1-10**: Send a message containing code snippets, markdown, or HTML tags. **Expect**: Message is stored as-is, AI responds normally.

### Conversation Persistence
- [ ] **P1-11**: Send 3 messages with AI, then hard-refresh the browser (Cmd+R). **Expect**: Page reloads, all previous messages are loaded via GET `/api/sites/{id}/chat`, conversation continues from where it left off.
- [ ] **P1-12**: Close the browser tab entirely, then navigate back to `/dashboard/sites/{id}/create`. **Expect**: Same as P1-11 — full conversation history restored.
- [ ] **P1-13**: Open the same site's create page in two browser tabs. Send a message in Tab A. **Expect**: Tab A shows the new message and AI response. Tab B shows stale state until refreshed.

### Multiple Sites
- [ ] **P1-14**: Create two sites ("Site Alpha" and "Site Beta") and open both create pages. **Expect**: Each site has its own independent conversation. Messages from Site Alpha do not appear in Site Beta.
- [ ] **P1-15**: Create a site, chat for 3 messages, go back to dashboard, create another site. **Expect**: First site still shows `PLANNING` status on dashboard. Second site starts fresh.

### Auth & Authorization
- [ ] **P1-16**: Attempt POST to `/api/sites/{siteId}/chat` without auth. **Expect**: 401 Unauthorized.
- [ ] **P1-17**: Attempt to chat on a site belonging to a different user. **Expect**: 404 "Site not found" (site exists but doesn't belong to authed user).
- [ ] **P1-18**: Attempt to chat on a site that has already moved past PLANNING status. **Expect**: 400 "Site is not in planning phase".

---

## Phase 2 — Architecture

### Architecture Generation
- [ ] **P2-01**: After AI signals readiness, click "Ready to generate architecture". **Expect**: POST to `/api/sites/{id}/plan` triggers Claude call. SitePlan record created in DB. Status changes to `ARCHITECTURE`. UI transitions to ArchitectureView.
- [ ] **P2-02**: Architecture view displays a visual sitemap: grid of cards, each showing page name, path, sections, and purpose. **Expect**: At least a Home page with sections like Hero, Features, CTA.
- [ ] **P2-03**: Color palette preview shows colored circles matching the plan's `colorScheme`. **Expect**: Primary, secondary, accent, and neutral colors visible.
- [ ] **P2-04**: Features list shows the planned features (e.g., "Contact form", "Mobile responsive"). **Expect**: Features match what was discussed in planning conversation.
- [ ] **P2-05**: The `SitePlan.version` field is 1 after initial generation. **Expect**: DB record shows `version: 1`.

### Feedback & Regeneration
- [ ] **P2-06**: Enter feedback "Add a blog page and change the primary color to green" and submit. **Expect**: PATCH to `/api/sites/{id}/plan` returns updated plan with a Blog page added and green primary color. `version` increments to 2.
- [ ] **P2-07**: Submit feedback again: "Remove the FAQ section from the pricing page". **Expect**: Plan updates, FAQ removed from pricing page sections. `version` increments to 3.
- [ ] **P2-08**: Submit multiple rounds of feedback (5+ times). **Expect**: Each round increments version, plan reflects cumulative changes.
- [ ] **P2-09**: Submit empty feedback (just whitespace). **Expect**: API returns 400 "Feedback is required".
- [ ] **P2-10**: Submit very specific feedback: "Change the Hero section headline to 'Ship Faster with AI' and add a testimonials section with exactly 3 cards below the features grid". **Expect**: Plan updates to reflect specific requests.

### Auth & Status Guards
- [ ] **P2-11**: Attempt PATCH to `/api/sites/{id}/plan` on a site not in ARCHITECTURE status. **Expect**: 400 "Site is not in architecture phase".
- [ ] **P2-12**: Attempt POST to `/api/sites/{id}/plan` with no planning messages in DB. **Expect**: 400 "No planning conversation found".

---

## Phase 3 — Build

### Credit Deduction
- [ ] **P3-01**: User has 50 credits. Click "Approve & Build" on architecture view. **Expect**: POST to `/api/sites/{id}/build` deducts 20 credits. User balance is now 30. Credit transaction record created with type `SITE_GENERATION`.
- [ ] **P3-02**: User has exactly 20 credits. Click "Approve & Build". **Expect**: Build proceeds. Balance drops to 0.
- [ ] **P3-03**: User has 15 credits (less than 20). Click "Approve & Build". **Expect**: API returns 402 with `{ error: "Insufficient credits", required: 20, balance: 15 }`. Build does not start. Status stays `ARCHITECTURE`.
- [ ] **P3-04**: User has 0 credits. Click "Approve & Build". **Expect**: Same 402 error. No status change.

### Build Progress
- [ ] **P3-05**: After build starts, UI transitions to BuildProgress component. **Expect**: Activity log shows progress steps (e.g., "Generating code..."). Phase stepper shows Build as active.
- [ ] **P3-06**: BuildProgress polls for status updates. **Expect**: Periodic requests to check site status. Log entries populate as build progresses.
- [ ] **P3-07**: Build completes successfully. **Expect**: Status changes to `PREVIEW`. `generatedFiles` JSON field populated with file map. UI automatically transitions to SitePreview.
- [ ] **P3-08**: Verify `generatedFiles` contains both Next.js source files (under `src/`) and preview HTML files (under `_preview/`). **Expect**: At minimum `_preview/index.html` exists alongside Next.js page/component files.

### Build Errors
- [ ] **P3-09**: Simulate AI timeout or error during build Inngest function. **Expect**: Site status changes to `ERROR`. BuildProgress shows error state with message. Credits are already deducted (no refund in current implementation).
- [ ] **P3-10**: Attempt POST to `/api/sites/{id}/build` on a site not in ARCHITECTURE status. **Expect**: 400 "Site must be in architecture phase to start build".
- [ ] **P3-11**: Attempt to trigger build twice by double-clicking "Approve & Build". **Expect**: Second request fails because status already changed to `BUILDING`. Credits deducted only once.

---

## Phase 4 — Preview

### Preview Loading
- [ ] **P4-01**: After build completes, preview page loads. **Expect**: GET `/api/sites/{id}/preview?page=/` returns `{ html, pages, currentPage }`. The `html` field contains self-contained HTML with Tailwind CDN.
- [ ] **P4-02**: Preview renders in an iframe via `srcDoc`. **Expect**: Website preview visible inside the iframe, styled with Tailwind, showing content from the planning conversation.
- [ ] **P4-03**: Preview shows page navigation if multi-page site. **Expect**: Page tabs or links for each page in the `pages` array (e.g., /, /pricing, /about).

### Preview Fallback (No _preview Files)
- [ ] **P4-04**: If `generatedFiles` has no `_preview/` files, API calls Claude to generate preview HTML from source files. **Expect**: AI converts Next.js source to self-contained HTML. Generated preview saved back to `generatedFiles` for caching.
- [ ] **P4-05**: Second request for preview after fallback generation. **Expect**: Cached `_preview/index.html` served directly without AI call.

### Device Size Toggles
- [ ] **P4-06**: Click desktop toggle (1280px). **Expect**: Iframe width changes to 1280px.
- [ ] **P4-07**: Click tablet toggle (768px). **Expect**: Iframe width changes to 768px. Site content reflows for tablet layout.
- [ ] **P4-08**: Click mobile toggle (375px). **Expect**: Iframe width changes to 375px. Site shows mobile-responsive layout.
- [ ] **P4-09**: Toggle between all three sizes rapidly. **Expect**: No layout glitches, iframe resizes smoothly.

### Multi-Page Navigation
- [ ] **P4-10**: For a 3-page site, click on the second page tab (e.g., "/pricing"). **Expect**: GET `/api/sites/{id}/preview?page=/pricing` returns that page's HTML. Iframe updates.
- [ ] **P4-11**: Navigate to a page path that doesn't have a matching `_preview` file. **Expect**: API falls back to first available preview file.

### Adjustment Requests
- [ ] **P4-12**: Type "Change the hero headline to 'Build Faster'" in the adjustment textarea and submit. **Expect**: POST to `/api/sites/{id}/preview/adjust` with `{ feedback }`. Returns `{ modifiedCount, modifiedPaths }`. Preview refreshes with updated content.
- [ ] **P4-13**: Submit adjustment "Make the color scheme dark mode with navy background". **Expect**: Multiple files modified (likely `_preview/index.html` and source CSS). Preview shows dark theme.
- [ ] **P4-14**: Submit 3 adjustments in sequence (one after another). **Expect**: Each adjustment builds on previous changes. All modifications persist in `generatedFiles`.
- [ ] **P4-15**: Submit empty feedback to adjust endpoint. **Expect**: 400 "Feedback is required".
- [ ] **P4-16**: Submit adjustment on a site not in PREVIEW status. **Expect**: 400 "Site must be in preview phase to adjust".
- [ ] **P4-17**: Submit adjustment when site has no `generatedFiles`. **Expect**: 400 "No generated files found".

---

## Phase 5 — Deploy

### Deploy Trigger
- [ ] **P5-01**: Click "Approve & Deploy" on preview page. **Expect**: POST to `/api/sites/{id}/deploy` succeeds. Status changes to `DEPLOYING`. Inngest event `site/deploy` sent.
- [ ] **P5-02**: Deploy endpoint rejects if site not in PREVIEW status. **Expect**: 400 "Site must be in preview phase to deploy".
- [ ] **P5-03**: Deploy endpoint rejects if no `generatedFiles`. **Expect**: 400 "No generated files found".

### Deploy Progress
- [ ] **P5-04**: DeployProgress component shows deployment steps. **Expect**: Steps shown: Create repo, Push code, Create Vercel project, Finalize. Steps update as deploy progresses.
- [ ] **P5-05**: Deploy filters out `_preview/` files before pushing to GitHub. **Expect**: GitHub repo does NOT contain `_preview/index.html` or other preview files. Only production Next.js files pushed.

### Deploy Completion
- [ ] **P5-06**: Deploy completes successfully. **Expect**: Site status changes to `ACTIVE`. `githubRepoFullName` and deployment URL populated on site record. Deployment record created with type `INITIAL`.
- [ ] **P5-07**: After deploy completes, UI calls `handleDeployComplete`. **Expect**: Router pushes to `/dashboard/sites/{id}` (site management page). "View Your Site" link shows the live Vercel URL.
- [ ] **P5-08**: Site now appears on `/dashboard` sites list with `ACTIVE` status badge. **Expect**: Status badge shows "Active", link goes to site management page.

### Deploy Errors
- [ ] **P5-09**: Invalid or expired GitHub token in environment. **Expect**: Deploy Inngest function fails. Site status set to `ERROR`. DeployProgress shows meaningful error message.
- [ ] **P5-10**: GitHub API rate limit hit during repo creation. **Expect**: Error state with message indicating rate limit. No partial repo left behind.
- [ ] **P5-11**: Vercel project creation fails after GitHub repo was created. **Expect**: Error state. GitHub repo may exist but Vercel project does not. Error message reflects Vercel failure.

---

## Cross-Phase Tests

### Full End-to-End Flow
- [ ] **E2E-01**: Complete the entire flow from "Start Planning" to deployed site.
  1. Create site "TechCorp" on `/dashboard/sites/new`
  2. Chat 5+ messages about a SaaS landing page with pricing
  3. AI signals readiness, click "Generate Architecture"
  4. Review architecture, provide one round of feedback, approve
  5. Click "Approve & Build" (verify 20 credits deducted)
  6. Wait for build to complete, preview loads
  7. Request one adjustment ("make the CTA button larger")
  8. Click "Approve & Deploy"
  9. Wait for deploy to complete
  **Expect**: Redirected to site management. Live URL works. GitHub repo contains clean Next.js code. 20 credits deducted (only once, at Phase 3).

### Abandonment & Recovery
- [ ] **E2E-02**: Create a site, chat 3 messages, navigate away to `/dashboard`. Return to `/dashboard/sites/{id}/create`. **Expect**: Site still in PLANNING status. Conversation history fully restored.
- [ ] **E2E-03**: Get to ARCHITECTURE phase, navigate away. Return later. **Expect**: Site in ARCHITECTURE status. Architecture view renders with the existing plan.
- [ ] **E2E-04**: Build starts, user closes browser. Reopen and navigate to the create page. **Expect**: If build still running, BuildProgress shows. If build finished, redirects to PREVIEW phase.
- [ ] **E2E-05**: Reach PREVIEW phase, close browser. Return later. **Expect**: Preview loads from stored `generatedFiles`. Adjustments still possible.
- [ ] **E2E-06**: Create a site, never finish planning, leave it indefinitely. **Expect**: Site stays in PLANNING on dashboard. No credits charged. No orphaned resources.

### Status Routing
- [ ] **E2E-07**: Manually set site status to each value and load `/dashboard/sites/{id}/create`. **Expect**:
  - `PLANNING` renders PlanningChat
  - `ARCHITECTURE` renders ArchitectureView
  - `BUILDING` renders BuildProgress
  - `PREVIEW` renders SitePreview
  - `DEPLOYING` renders DeployProgress
  - `ACTIVE` redirects to `/dashboard/sites/{id}`
  - Unknown status shows "Unknown phase: {status}" text
- [ ] **E2E-08**: The `CreateWizard` correctly updates `currentStatus` state when phase transitions happen (no stale state). **Expect**: After clicking "Approve & Build", wizard shows BuildProgress without needing a page reload.

### Credit Integrity
- [ ] **E2E-09**: Go through planning and architecture (Phase 1 + 2). Check credit balance. **Expect**: Balance unchanged — no credits deducted during free phases.
- [ ] **E2E-10**: After build (Phase 3), check credit balance. **Expect**: Exactly 20 credits deducted.
- [ ] **E2E-11**: Make 5 preview adjustments (Phase 4), then deploy (Phase 5). **Expect**: No additional credits deducted beyond the initial 20.

### Dashboard Integration
- [ ] **E2E-12**: Create 3 sites at different statuses (one PLANNING, one BUILDING, one ACTIVE). View dashboard sites list. **Expect**: All 3 sites shown. Each has correct status badge. PLANNING site links to `/create`. ACTIVE site links to management page.
- [ ] **E2E-13**: GET `/api/sites` returns all user sites with correct statuses and includes recommendation/deployment counts. **Expect**: JSON array with site objects, each reflecting current status.

---

## Edge Cases & Error Handling

### Network Failures
- [ ] **ERR-01**: Disable network mid-stream during planning chat (simulate offline). **Expect**: Stream breaks. UI shows error state. Message that was being streamed is NOT saved as a complete assistant message in DB.
- [ ] **ERR-02**: Network drops during build progress polling. **Expect**: Polling retries. Build continues server-side regardless. UI recovers on reconnect.
- [ ] **ERR-03**: Network failure during architecture generation (POST to `/plan`). **Expect**: Error shown to user. Site remains in PLANNING status. User can retry.
- [ ] **ERR-04**: Network failure during deploy trigger (POST to `/deploy`). **Expect**: Error shown. Site remains in PREVIEW. User can retry deploy.

### AI Failures
- [ ] **ERR-05**: AI returns malformed JSON during architecture generation (non-parseable response). **Expect**: `parseArchitectureJson` throws. API returns 500 error. Site stays in PLANNING.
- [ ] **ERR-06**: AI returns empty response during preview adjustment. **Expect**: API returns 500 "No response from AI".
- [ ] **ERR-07**: AI returns files with no path delimiter during adjustment (regex in `parseFiles` doesn't match). **Expect**: `modifiedCount: 0` returned. No files overwritten. Preview unchanged.

### Concurrent Operations
- [ ] **ERR-08**: Open the same site in two tabs. Click "Approve & Build" in both simultaneously. **Expect**: Only one build starts. Second request fails (status already changed from ARCHITECTURE). Credits deducted only once.
- [ ] **ERR-09**: Two users try to access the same siteId. **Expect**: Each sees 404 for the other's site. Ownership enforced via `site.userId !== user.id` check.

### Browser Refresh During Each Phase
- [ ] **ERR-10**: Hard refresh during Phase 1 (mid-chat-stream). **Expect**: Partial assistant message NOT saved. Page reloads with conversation up to last complete exchange.
- [ ] **ERR-11**: Hard refresh during Phase 2 (architecture view). **Expect**: Page reloads, site status is ARCHITECTURE, existing plan renders.
- [ ] **ERR-12**: Hard refresh during Phase 3 (build in progress). **Expect**: BuildProgress resumes polling. Build continues server-side.
- [ ] **ERR-13**: Hard refresh during Phase 4 (preview). **Expect**: Preview reloads from stored `generatedFiles`.
- [ ] **ERR-14**: Hard refresh during Phase 5 (deploy in progress). **Expect**: DeployProgress resumes polling. Deploy continues server-side.

### Input Validation
- [ ] **ERR-15**: Create a site with name exceeding 100 characters. **Expect**: Zod validation fails with 400 error.
- [ ] **ERR-16**: Create a site with empty name (just whitespace). **Expect**: Client-side validation prevents submit OR API returns 400.
- [ ] **ERR-17**: POST to `/api/sites` with missing `name` field entirely. **Expect**: 400 with Zod validation error details.
- [ ] **ERR-18**: POST to `/api/sites` with extra unknown fields in body. **Expect**: Extra fields ignored, site created normally.

---

## Specific Test Scenarios

Each scenario describes a realistic site type to test the full flow end-to-end. Use these as planning conversation scripts.

### Scenario A: SaaS Landing Page

**Site Name:** InvoiceFlow

**Planning conversation script:**
1. "I need a landing page for InvoiceFlow, an AI-powered invoicing platform for freelancers"
2. "Target audience is freelancers and small agencies billing $5K-50K/month"
3. "I need 4 pages: Home, Pricing, About, and Contact"
4. "Three pricing tiers: Free, Pro at $19/mo, Business at $49/mo"
5. "Modern, clean design with blue and white. Professional but approachable"
6. "Main CTA is starting a 14-day free trial"

**Architecture verification:**
- [ ] **SC-A1**: Plan includes 4 pages with correct paths (/, /pricing, /about, /contact)
- [ ] **SC-A2**: Home page has Hero, Features, Testimonials, CTA sections
- [ ] **SC-A3**: Pricing page has Plans section with 3 tiers

**Preview verification:**
- [ ] **SC-A4**: Preview shows pricing cards with correct tier names and prices
- [ ] **SC-A5**: CTA buttons say "Start Free Trial" or similar
- [ ] **SC-A6**: Mobile view stacks pricing cards vertically

---

### Scenario B: Restaurant Website

**Site Name:** Sakura Ramen House

**Planning conversation script:**
1. "I'm building a website for Sakura Ramen House, a Japanese ramen restaurant in Austin TX"
2. "We serve traditional tonkotsu ramen with a modern twist"
3. "Need pages for Home, Menu, About/Story, and Contact with our location"
4. "Menu should show ramen bowls, appetizers, and drinks with prices"
5. "Warm, authentic Japanese aesthetic. Dark wood tones with red accents"
6. "Main goal is driving online orders and showing our location/hours"

**Architecture verification:**
- [ ] **SC-B1**: Plan includes Menu page with food sections (Ramen, Appetizers, Drinks)
- [ ] **SC-B2**: Contact page has location/hours info
- [ ] **SC-B3**: Color scheme uses warm tones (browns, reds)

**Preview verification:**
- [ ] **SC-B4**: Menu items display with names and prices
- [ ] **SC-B5**: Location/hours clearly visible on contact page
- [ ] **SC-B6**: Overall aesthetic feels warm and restaurant-appropriate

---

### Scenario C: Portfolio Site

**Site Name:** Sarah Chen Design

**Planning conversation script:**
1. "I need a portfolio for Sarah Chen, a senior product designer with 8 years experience"
2. "Worked at Stripe, Figma, and Notion"
3. "Pages: Home, Work/Projects gallery, About with experience timeline, Contact"
4. "Minimal, elegant design. Lots of whitespace. Let the work speak for itself"
5. "Show 4-6 project case studies as cards in a grid"
6. "Goal is getting inbound leads from hiring managers"

**Architecture verification:**
- [ ] **SC-C1**: Plan includes Work/Projects page with gallery section
- [ ] **SC-C2**: About page has experience timeline section
- [ ] **SC-C3**: Design style is minimal (noted in plan features/typography)

**Preview verification:**
- [ ] **SC-C4**: Project cards visible in a grid layout
- [ ] **SC-C5**: Plenty of whitespace, clean typography
- [ ] **SC-C6**: Contact section or page has clear CTA

---

### Scenario D: E-commerce Store

**Site Name:** Aero Desk Co

**Planning conversation script:**
1. "Building a product page for Aero Desk Co, we sell premium standing desk converters"
2. "Flagship product is AeroLift Pro, a motorized converter at $399"
3. "Need Home/product page, Features comparison, Reviews, and Contact"
4. "30-day money-back guarantee and free shipping are key selling points"
5. "Clean, modern tech aesthetic. Dark mode friendly. Blues and whites"
6. "Main CTA is buying the AeroLift Pro"

**Architecture verification:**
- [ ] **SC-D1**: Plan includes product-focused home page with Hero, Features, Comparison sections
- [ ] **SC-D2**: Reviews section included in plan
- [ ] **SC-D3**: Features page has comparison table concept

**Preview verification:**
- [ ] **SC-D4**: Product price ($399) visible prominently
- [ ] **SC-D5**: Guarantee and free shipping badges/callouts present
- [ ] **SC-D6**: Buy/purchase CTA button is prominent

---

### Scenario E: Agency Website

**Site Name:** GrowthPilot

**Planning conversation script:**
1. "I need a website for GrowthPilot, a B2B performance marketing agency"
2. "We help SaaS companies scale from $1M to $10M ARR"
3. "Services: paid acquisition, content marketing, CRO"
4. "Pages: Home, Services with 3 tiers, Case Studies, About/Team, Contact"
5. "Service packages: Audit $2,500, Growth $7,500/mo, Scale $15,000/mo"
6. "Professional, authoritative design. Navy and white. Goal is booking strategy calls"

**Architecture verification:**
- [ ] **SC-E1**: Plan includes Services page with 3 tier sections
- [ ] **SC-E2**: Case Studies page included
- [ ] **SC-E3**: Contact page has booking/CTA concept

**Preview verification:**
- [ ] **SC-E4**: Service tiers display with correct pricing
- [ ] **SC-E5**: Case study cards or sections visible
- [ ] **SC-E6**: "Book a Strategy Call" CTA appears on multiple pages

---

## Summary Checklist

| Category | Test Count |
|----------|-----------|
| Phase 1 — Planning Chat | 18 |
| Phase 2 — Architecture | 12 |
| Phase 3 — Build | 11 |
| Phase 4 — Preview | 17 |
| Phase 5 — Deploy | 11 |
| Cross-Phase (E2E) | 13 |
| Edge Cases & Errors | 18 |
| Specific Scenarios | 18 |
| **Total** | **118** |
