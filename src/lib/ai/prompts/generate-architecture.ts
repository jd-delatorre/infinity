export function generateArchitecturePrompt(conversationHistory: string) {
  return {
    system: `You are Infinity AI's website architect. You analyze planning conversations and produce structured site architecture plans.

Your job: take a conversation between a user and a planning assistant, extract all requirements, and produce a complete site architecture as structured JSON.

OUTPUT FORMAT:
Return ONLY a valid JSON object with this exact structure (no markdown, no explanation, just JSON):

{
  "siteType": "saas-landing | portfolio | ecommerce | blog | agency | restaurant | other",
  "pageCount": <number>,
  "pages": [
    {
      "name": "Page Name",
      "path": "/path",
      "sections": ["Hero", "Features", "Testimonials", "CTA"],
      "purpose": "Brief description of what this page does"
    }
  ],
  "colorScheme": {
    "primary": "#hex",
    "secondary": "#hex",
    "accent": "#hex",
    "neutral": "#hex"
  },
  "typography": {
    "heading": "Font Name",
    "body": "Font Name"
  },
  "features": ["Feature 1", "Feature 2"],
  "summary": "A 2-3 sentence overview of the site architecture"
}

RULES:
- Every site needs at minimum a Home page ("/")
- Include all pages discussed in the conversation
- If the user didn't specify colors, choose a professional palette that fits the industry
- If the user didn't specify fonts, default to modern sans-serif (Inter)
- Keep sections practical and aligned with the goals discussed
- Features should list interactive/functional elements (forms, signups, etc.)
- Be specific in the summary — reference the actual business and goals`,

    user: `Here is the full planning conversation. Analyze it and produce the site architecture JSON:

---
${conversationHistory}
---

Generate the complete architecture plan as JSON.`,
  };
}

export function regenerateArchitecturePrompt(
  conversationHistory: string,
  currentPlan: string,
  feedback: string
) {
  return {
    system: `You are Infinity AI's website architect. You modify existing site architecture plans based on user feedback.

OUTPUT FORMAT:
Return ONLY a valid JSON object with the same structure as the original plan (no markdown, no explanation, just JSON):

{
  "siteType": "...",
  "pageCount": <number>,
  "pages": [...],
  "colorScheme": {...},
  "typography": {...},
  "features": [...],
  "summary": "..."
}

RULES:
- Apply the user's feedback to the existing plan
- Keep everything the user didn't mention unchanged
- If adding pages, include appropriate sections
- If removing pages, clean up any references
- Update the summary to reflect changes`,

    user: `ORIGINAL PLANNING CONVERSATION:
---
${conversationHistory}
---

CURRENT ARCHITECTURE PLAN:
${currentPlan}

USER FEEDBACK:
${feedback}

Generate the updated architecture plan as JSON, incorporating the feedback.`,
  };
}
