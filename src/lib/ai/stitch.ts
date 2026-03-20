import { stitch } from "@google/stitch-sdk";

/**
 * Stitch integration for generating UI designs.
 *
 * Uses the official @google/stitch-sdk singleton which reads
 * STITCH_API_KEY from the environment automatically.
 *
 * Flow:
 *   1. Create a Stitch project for the site
 *   2. Generate a screen for each page in the site plan
 *   3. Fetch HTML/CSS + screenshot URL for each screen
 *   4. Return designs to be stored in SitePlan and fed to Claude during build
 */

export interface PageDesign {
  pageName: string;
  pagePath: string;
  screenId: string;
  html: string;
  imageUrl: string;
}

export interface DesignResult {
  stitchProjectId: string;
  designs: PageDesign[];
}

interface PageInput {
  name: string;
  path: string;
  sections: string[];
  purpose: string;
}

interface DesignInput {
  businessName: string;
  description: string;
  siteType?: string | null;
  colorScheme?: Record<string, string> | null;
  typography?: Record<string, string> | null;
  pages: PageInput[];
}

/**
 * Build a rich prompt for Stitch to generate a page design.
 * Includes business context, color/typography preferences, and page-specific details.
 */
function buildPagePrompt(input: DesignInput, page: PageInput): string {
  const parts: string[] = [];

  parts.push(`Design a professional, modern web page for "${input.businessName}".`);
  parts.push(`Business: ${input.description}`);

  if (input.siteType) {
    parts.push(`Site type: ${input.siteType}`);
  }

  parts.push(`Page: ${page.name} (${page.path})`);
  parts.push(`Purpose: ${page.purpose}`);

  if (page.sections.length > 0) {
    parts.push(`Sections to include: ${page.sections.join(", ")}`);
  }

  if (input.colorScheme && Object.keys(input.colorScheme).length > 0) {
    const colorDesc = Object.entries(input.colorScheme)
      .map(([name, hex]) => `${name}: ${hex}`)
      .join(", ");
    parts.push(`Color scheme: ${colorDesc}`);
  }

  if (input.typography && Object.keys(input.typography).length > 0) {
    const typDesc = Object.entries(input.typography)
      .map(([key, font]) => `${key}: ${font}`)
      .join(", ");
    parts.push(`Typography: ${typDesc}`);
  }

  parts.push("Style: Clean, modern, professional. Use generous whitespace and clear visual hierarchy.");
  parts.push("Make it production-ready quality — not a wireframe, but a polished final design.");

  return parts.join("\n");
}

/**
 * Generate designs for all pages in a site plan using Google Stitch.
 *
 * Creates a Stitch project, generates one screen per page,
 * and returns the HTML/CSS and screenshot URLs for each.
 */
export async function generateDesigns(input: DesignInput): Promise<DesignResult> {
  if (!process.env.STITCH_API_KEY) {
    throw new Error(
      "STITCH_API_KEY is not set. Get one from stitch.withgoogle.com → Settings."
    );
  }

  // Create a project for this site
  const project = await stitch.createProject(`${input.businessName} Website`);
  console.log(`[stitch] Created project: ${project.id}`);

  const designs: PageDesign[] = [];

  for (const page of input.pages) {
    const prompt = buildPagePrompt(input, page);
    console.log(`[stitch] Generating design for "${page.name}" (${page.path})...`);

    // Generate the screen
    const screen = await project.generate(prompt, "DESKTOP");
    console.log(`[stitch] Screen generated: ${screen.id}`);

    // Fetch HTML and screenshot
    const [html, imageUrl] = await Promise.all([
      screen.getHtml(),
      screen.getImage(),
    ]);

    designs.push({
      pageName: page.name,
      pagePath: page.path,
      screenId: screen.id,
      html,
      imageUrl,
    });

    console.log(`[stitch] Design complete for "${page.name}" — HTML: ${html.length} chars`);
  }

  return {
    stitchProjectId: project.id,
    designs,
  };
}

/**
 * Check if Stitch integration is available (API key is set).
 */
export function isStitchEnabled(): boolean {
  return !!process.env.STITCH_API_KEY;
}
