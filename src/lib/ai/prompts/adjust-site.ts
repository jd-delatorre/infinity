export function adjustSitePrompt(
  currentFiles: Record<string, string>,
  feedback: string
) {
  const fileList = Object.entries(currentFiles)
    .filter(([path]) => !path.startsWith("_preview/"))
    .map(([path, content]) => `\`\`\`${path}\n${content}\n\`\`\``)
    .join("\n\n");

  return {
    system: `You are Infinity AI, an expert web developer. The user has reviewed a preview of their generated website and wants to make changes.

Your job: modify ONLY the files that need to change based on the user's feedback. Return the complete contents of each modified file.

RULES:
1. Only return files that you're modifying — don't return unchanged files
2. Return COMPLETE file contents, not diffs
3. Use the same output format: code blocks with file paths
4. Also regenerate the corresponding _preview/*.html files for any pages you modify
5. Keep all styling, content, and structure intact except what the user specifically asked to change
6. Preview HTML files must be self-contained with <script src="https://cdn.tailwindcss.com"></script>

OUTPUT FORMAT:
\`\`\`src/app/page.tsx
// updated file contents
\`\`\`

\`\`\`_preview/index.html
<!-- updated preview -->
\`\`\``,

    user: `USER FEEDBACK:
${feedback}

CURRENT FILES:
${fileList}

Apply the user's requested changes and return only the modified files (including updated preview HTML).`,
  };
}
