# Google Stitch Integration Research

## 1. What is Google Stitch

Google Stitch is a free AI-powered UI design tool from Google Labs (launched May 2025 at Google I/O). It converts text prompts, images, or voice input into high-fidelity UI designs with exportable frontend code.

### Core Capabilities
- **Text-to-UI**: Describe a UI in plain English (including color palettes, business context, etc.) and get production-quality interface designs
- **Image-to-UI**: Upload screenshots, wireframes, or sketches and get polished digital designs
- **Voice Canvas** (March 2026): Interactive voice interface for design interviews with real-time design updates
- **Vibe Design**: Describe emotional qualities and business objectives instead of specific components; Stitch generates multiple design directions
- **Interactive Prototypes**: Connect multiple screens into clickable user flows with auto-generated subsequent screens
- **Direct Edits**: Manually tweak text, images, spacing, and styling without re-prompting
- **Variants**: Generate 1-5 design variations with creative range controls (Refine/Explore/Reimagine)

### Output Formats
- **HTML/CSS**: Clean, semantic code suitable for direct deployment
- **Figma Export**: Auto Layout structure with editable layers
- **Screenshots**: High-resolution images of designs

### Usage Limits
- Standard Mode: 350 generations/month (free)
- Experimental Mode: 50 generations/month (free)
- No payment required - free Google Labs experiment

### AI Models Used
- Gemini 3 Pro (default, December 2025+)
- Gemini 3 Flash (faster generation)
- Gemini 2.5 Pro (maximum fidelity fallback)

---

## 2. MCP Integration

There are two approaches to integrating with Stitch programmatically:

### Option A: Official Stitch SDK (`@google/stitch-sdk`) - RECOMMENDED

The official SDK from Google Labs provides direct programmatic access.

**Install:**
```bash
npm install @google/stitch-sdk
```

**Authentication:**
Set `STITCH_API_KEY` environment variable (generate from Stitch settings at stitch.withgoogle.com).

**Core SDK Methods:**

| Method | Description |
|--------|-------------|
| `stitch.projects()` | List all projects |
| `stitch.project(id)` | Reference a project by ID |
| `project.generate(prompt, deviceType?)` | Create a screen from text prompt |
| `screen.edit(prompt, deviceType?, modelId?)` | Modify an existing screen |
| `screen.variants(prompt, options, deviceType?)` | Generate design variations |
| `screen.getHtml()` | Get download URL for HTML/CSS |
| `screen.getImage()` | Get download URL for screenshot |

**Device Types:** `MOBILE`, `DESKTOP`, `TABLET`, `AGNOSTIC`

**Variant Options:**
- `variantCount`: 1-5
- `creativeRange`: `REFINE` / `EXPLORE` / `REIMAGINE`
- `aspects`: `LAYOUT`, `COLOR_SCHEME`, `IMAGES`, `TEXT_FONT`, `TEXT_CONTENT`

**StitchToolClient (Agent Usage):**
```typescript
import { StitchToolClient } from "@google/stitch-sdk";

const client = new StitchToolClient({ apiKey: process.env.STITCH_API_KEY });
const result = await client.callTool("create_project", { title: "My Site" });
const screen = await client.callTool("generate_screen_from_text", {
  projectId: "...",
  prompt: "A modern SaaS landing page with dark theme...",
  deviceType: "DESKTOP"
});
```

**Vercel AI SDK Integration:**
```typescript
import { stitchTools } from "@google/stitch-sdk/ai";
import { generateText } from "ai";

const { text } = await generateText({
  model: yourModel,
  tools: stitchTools(),
  prompt: "Create a login page with email and password"
});
```

**MCP Server (StitchProxy):**
```typescript
import { StitchProxy } from "@google/stitch-sdk";
const proxy = new StitchProxy({ apiKey: process.env.STITCH_API_KEY });
await proxy.start(transport);
```

### Option B: Community MCP Packages

**`stitch-mcp` (npm)** by Kargatharaakash:
- Universal MCP server for Google Stitch
- Tools: `create_project`, `list_projects`, `list_screens`, `get_project`, `get_screen`, `generate_screen_from_text`, `extract_design_context`, `fetch_screen_code`, `fetch_screen_image`
- Requires Google Cloud project with Stitch API enabled + `gcloud auth application-default login`

**`@_davideast/stitch-mcp` (npm)** by David East:
- CLI-focused with local dev server, Astro site generation
- Tools: `build_site`, `get_screen_code`, `get_screen_image`
- More opinionated workflow (maps screens to routes)
- Experimental, not affiliated with Google

### MCP Tools Available (via SDK/community packages)

| Tool | What It Does |
|------|-------------|
| `create_project` | Create a new Stitch project workspace |
| `generate_screen_from_text` | Generate a UI screen from a text prompt |
| `extract_design_context` | Extract design DNA (fonts, colors, layouts) from a screen |
| `fetch_screen_code` | Download HTML/CSS code for a screen |
| `fetch_screen_image` | Download high-res screenshot of a screen |
| `list_projects` / `list_screens` | Enumerate projects and screens |
| `get_project` / `get_screen` | Get metadata for project/screen |

---

## 3. Integration Plan for Infinity AI

### Current Flow (generate-site.ts)
1. User provides: business name, description, type, pages, color scheme
2. Claude generates Next.js code from a prompt
3. Code is pushed to GitHub repo
4. Vercel deploys the site

### Proposed Stitch Integration Point

Stitch fits best as a **design generation step before code generation** - essentially replacing or augmenting the current approach where Claude generates both design and code from scratch.

**Enhanced Flow:**

```
User describes site
       |
       v
Phase 1: PLAN (existing) - Claude creates site plan, pages, structure
       |
       v
Phase 2: DESIGN (NEW - Stitch)
  - Create Stitch project
  - Generate screens for each page (homepage, about, pricing, etc.)
  - Pass business name, description, color scheme as prompt context
  - Generate desktop + mobile variants
  - Extract HTML/CSS for each screen
       |
       v
Phase 3: BUILD (existing, enhanced)
  - Claude receives Stitch HTML/CSS as reference/starting point
  - Claude adapts designs into Next.js components with real functionality
  - Adds interactivity, API routes, dynamic content
       |
       v
Phase 4: DEPLOY (existing) - GitHub + Vercel
```

### Why This Works
1. **Better visual quality**: Stitch uses Gemini's design models specifically trained for UI, producing more polished designs than code-first generation
2. **Consistency**: `extract_design_context` ensures all pages share fonts, colors, layouts
3. **User control**: Can show design previews before building, letting users pick variants
4. **Speed**: Stitch generates designs fast; Claude focuses on code, not design decisions

### What We'd Pass to Stitch

For each page, construct a prompt like:
```
Business: [businessName]
Type: [businessType] (e.g., SaaS, e-commerce, portfolio)
Page: [pageName] (e.g., Homepage, Pricing, About)
Description: [siteDescription]
Color scheme: [colorScheme] (e.g., "Dark theme with blue accents")
Style: Modern, professional, [additional adjectives from user]
Content sections: [derived from site plan]
```

### What We'd Get Back
- HTML/CSS for each page (via `screen.getHtml()`)
- Screenshot images for preview (via `screen.getImage()`)
- Design tokens (fonts, colors, spacing) via `extract_design_context`

---

## 4. Technical Requirements

### Packages
```bash
npm install @google/stitch-sdk
```

### Environment Variables
```
STITCH_API_KEY=your-api-key-from-stitch-settings
```

### API Key Generation
1. Go to stitch.withgoogle.com
2. Sign in with Google account
3. Go to Settings
4. Generate API key

### No Google Cloud Setup Required (with SDK)
The official `@google/stitch-sdk` uses API key auth directly. No Google Cloud project, no `gcloud` CLI, no service accounts needed. This is the simplest path.

### Alternative: Google Cloud Auth
If using the community `stitch-mcp` package:
1. Create Google Cloud project
2. Enable Stitch API: `gcloud beta services mcp enable stitch.googleapis.com`
3. Run `gcloud auth application-default login`

---

## 5. Implementation Steps

### Step 1: Install SDK and Configure
```bash
npm install @google/stitch-sdk
```
Add `STITCH_API_KEY` to `.env.local` and Vercel environment variables.

### Step 2: Create Stitch Service Module
Create `src/lib/ai/stitch.ts`:
```typescript
import { Stitch, StitchToolClient } from "@google/stitch-sdk";

// Initialize with API key
const stitch = new Stitch({ apiKey: process.env.STITCH_API_KEY });

export async function generateDesigns(siteConfig: {
  businessName: string;
  businessType: string;
  description: string;
  colorScheme: string;
  pages: string[];
}) {
  // Create a project for this site
  const client = new StitchToolClient({ apiKey: process.env.STITCH_API_KEY });
  const project = await client.callTool("create_project", {
    title: `${siteConfig.businessName} Website`
  });

  const designs: Record<string, { html: string; imageUrl: string }> = {};

  for (const page of siteConfig.pages) {
    const prompt = buildPrompt(siteConfig, page);
    const screen = await client.callTool("generate_screen_from_text", {
      projectId: project.id,
      prompt,
      deviceType: "DESKTOP"
    });

    const html = await client.callTool("fetch_screen_code", { screenId: screen.id });
    const image = await client.callTool("fetch_screen_image", { screenId: screen.id });

    designs[page] = { html, imageUrl: image };
  }

  return { projectId: project.id, designs };
}
```

### Step 3: Integrate into generate-site Inngest Function
Add a new step between site plan generation and code generation in `src/inngest/functions/generate-site.ts`:

```typescript
// After getting site details, before Claude code generation:
const designs = await step.run("generate-designs", async () => {
  return generateDesigns({
    businessName: site.name,
    businessType: site.type,
    description: site.description,
    colorScheme: site.colorScheme,
    pages: site.pages, // ["homepage", "about", "pricing", etc.]
  });
});

// Then pass designs to Claude as context:
const prompt = generateSitePrompt(site, designs);
// Claude now has HTML/CSS reference designs to convert to Next.js
```

### Step 4: Update Claude Prompt
Modify `src/lib/ai/prompts/generate-site.ts` to include Stitch HTML as design reference:
```
You are building a Next.js website. For each page, you have been provided
with a reference HTML/CSS design from a professional UI design tool.
Use these designs as your visual guide - match the layout, colors, typography,
and spacing. Convert the static HTML into React components with Tailwind CSS.

Reference designs:
[Page: Homepage]
${designs.homepage.html}

[Page: About]
${designs.about.html}
...
```

### Step 5: Store Design Metadata
Save Stitch project ID and screen IDs to the database so designs can be referenced later (e.g., for weekly optimization agent redesigns).

### Step 6: Add Preview Step (Optional Enhancement)
Before building, show users the Stitch design screenshots in the dashboard so they can approve or request changes before code generation begins.

---

## 6. Limitations and Considerations

### Current Limitations of Stitch
- **No design system enforcement**: Cannot import custom design systems or component libraries
- **No React/Vue/SwiftUI export**: Only outputs raw HTML/CSS (React support on roadmap)
- **No animations/micro-interactions**: Static designs only
- **No team collaboration features**: Individual use only
- **Generation limits**: 350 standard + 50 experimental per month per account

### Integration Concerns
- **Rate limits**: 350 generations/month is tight if each site needs 4-5 pages. A single site uses ~5 generations. That allows ~70 sites/month per API key. May need multiple accounts or API keys for scale.
- **HTML quality**: Stitch outputs generic HTML/CSS, not Tailwind CSS or React components. Claude must convert this, which adds a translation layer and potential for drift from the original design.
- **Latency**: Adding Stitch adds another API call per page to the generation pipeline. For a 5-page site, that is 5+ additional API calls.
- **Dependency on Google Labs**: Stitch is an experiment, not a GA product. It could be shut down, changed, or rate-limited without notice.
- **No guarantee of API stability**: The SDK and API are relatively new. Breaking changes are possible.
- **Static designs only**: Stitch generates visual layouts but does not understand business logic, forms, auth flows, or dynamic content. Claude still does the heavy lifting for functionality.

### Cost Implications
- Stitch itself is free (Google Labs experiment)
- Only cost is additional Claude tokens for the longer prompt (including HTML reference)
- Stitch HTML per page could be 5-20KB, adding to prompt size and token costs

---

## 7. Feasibility Assessment

### Verdict: FEASIBLE and WORTH EXPLORING, but not critical path

**Pros:**
- Free tool with generous limits for an MVP
- Official SDK with clean API (`@google/stitch-sdk`)
- Produces higher quality visual designs than code-first AI generation
- Simple integration: one npm package, one API key
- Adds design preview capability (show screenshots before building)
- Compatible with our stack (Node.js, can integrate into Inngest functions)
- Vercel AI SDK integration available if we want agent-driven design

**Cons:**
- Google Labs experiment - longevity uncertain
- Adds complexity and latency to generation pipeline
- 350/month generation limit could be a bottleneck at scale
- HTML output requires conversion to our stack (Tailwind CSS, React components)
- Another external dependency to maintain

**Recommendation:**

Integrate Stitch as an **optional design enhancement** rather than a hard dependency:

1. **Phase 1 (Now)**: Keep current Claude-only generation as the default path
2. **Phase 1.5 (Quick Win)**: Add Stitch as an optional "premium design" mode:
   - Generate Stitch designs as visual references
   - Feed HTML to Claude as design context
   - Show users design previews before building
3. **Phase 2+**: If Stitch proves reliable and improves output quality, make it the default design step

This approach gives us the design quality uplift without creating a hard dependency on a Labs experiment. If Stitch goes away, we fall back to Claude-only generation with zero impact.

### Priority: Medium
- Not a blocker for Phase 1 completion
- Good candidate for a Phase 1.5 enhancement after core flow is working end-to-end
- Estimated implementation effort: 2-3 days

---

## Sources
- [Official Stitch SDK](https://github.com/google-labs-code/stitch-sdk) - `@google/stitch-sdk`
- [stitch-mcp by davideast](https://github.com/davideast/stitch-mcp) - `@_davideast/stitch-mcp`
- [stitch-mcp by Kargatharaakash](https://github.com/Kargatharaakash/stitch-mcp) - `stitch-mcp`
- [Google Blog: Stitch AI UI Design](https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-ai-ui-design/)
- [Google Developers Blog: Stitch](https://developers.googleblog.com/stitch-a-new-way-to-design-uis/)
- [NxCode: Google Stitch Complete Guide 2026](https://www.nxcode.io/resources/news/google-stitch-complete-guide-vibe-design-2026)
- [Stitch Web App](https://stitch.withgoogle.com)
