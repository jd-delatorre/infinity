const VERCEL_API = "https://api.vercel.com";

function headers() {
  return {
    Authorization: `Bearer ${process.env.VERCEL_TOKEN}`,
    "Content-Type": "application/json",
  };
}

function teamParam() {
  return process.env.VERCEL_TEAM_ID
    ? `?teamId=${process.env.VERCEL_TEAM_ID}`
    : "";
}

/**
 * Create a new Vercel project linked to a GitHub repo
 */
export async function createProject(
  name: string,
  githubRepoFullName: string
) {
  const [owner, repo] = githubRepoFullName.split("/");

  const response = await fetch(
    `${VERCEL_API}/v10/projects${teamParam()}`,
    {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        name,
        framework: "nextjs",
        gitRepository: {
          type: "github",
          repo: `${owner}/${repo}`,
        },
        buildCommand: "npm run build",
        installCommand: "npm install",
      }),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Failed to create Vercel project: ${JSON.stringify(error)}`);
  }

  return response.json();
}

/**
 * Get a project by name
 */
export async function getProject(name: string) {
  const response = await fetch(
    `${VERCEL_API}/v9/projects/${name}${teamParam()}`,
    { headers: headers() }
  );

  if (!response.ok) return null;
  return response.json();
}

/**
 * Get the latest deployment for a project
 */
export async function getLatestDeployment(projectId: string) {
  const response = await fetch(
    `${VERCEL_API}/v6/deployments?projectId=${projectId}&limit=1${
      process.env.VERCEL_TEAM_ID
        ? `&teamId=${process.env.VERCEL_TEAM_ID}`
        : ""
    }`,
    { headers: headers() }
  );

  if (!response.ok) return null;
  const data = await response.json();
  return data.deployments?.[0] ?? null;
}

/**
 * Get deployment by ID
 */
export async function getDeployment(deploymentId: string) {
  const response = await fetch(
    `${VERCEL_API}/v13/deployments/${deploymentId}${teamParam()}`,
    { headers: headers() }
  );

  if (!response.ok) return null;
  return response.json();
}

/**
 * Add a custom domain to a project
 */
export async function addDomain(projectId: string, domain: string) {
  const response = await fetch(
    `${VERCEL_API}/v10/projects/${projectId}/domains${teamParam()}`,
    {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ name: domain }),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Failed to add domain: ${JSON.stringify(error)}`);
  }

  return response.json();
}

/**
 * Set environment variables for a project
 */
export async function setEnvVars(
  projectId: string,
  envVars: Array<{ key: string; value: string; target: string[] }>
) {
  const response = await fetch(
    `${VERCEL_API}/v10/projects/${projectId}/env${teamParam()}`,
    {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(envVars),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Failed to set env vars: ${JSON.stringify(error)}`);
  }

  return response.json();
}
