import { octokit, GITHUB_ORG } from "./client";

/**
 * Create a new repository under the Infinity AI GitHub org
 */
export async function createRepo(name: string, description: string) {
  const { data } = await octokit.repos.createInOrg({
    org: GITHUB_ORG,
    name,
    description,
    private: true,
    auto_init: true,
  });
  return data;
}

/**
 * Get the default branch SHA for a repo
 */
export async function getDefaultBranchSha(repoName: string) {
  const { data: ref } = await octokit.git.getRef({
    owner: GITHUB_ORG,
    repo: repoName,
    ref: "heads/main",
  });
  return ref.object.sha;
}

/**
 * Create a new branch from the default branch
 */
export async function createBranch(repoName: string, branchName: string) {
  const sha = await getDefaultBranchSha(repoName);
  const { data } = await octokit.git.createRef({
    owner: GITHUB_ORG,
    repo: repoName,
    ref: `refs/heads/${branchName}`,
    sha,
  });
  return data;
}

/**
 * Write a file to a repo (create or update)
 */
export async function writeFile(
  repoName: string,
  path: string,
  content: string,
  message: string,
  branch: string = "main"
) {
  // Check if file exists to get its SHA (needed for updates)
  let sha: string | undefined;
  try {
    const { data } = await octokit.repos.getContent({
      owner: GITHUB_ORG,
      repo: repoName,
      path,
      ref: branch,
    });
    if (!Array.isArray(data) && data.type === "file") {
      sha = data.sha;
    }
  } catch {
    // File doesn't exist, that's fine
  }

  const { data } = await octokit.repos.createOrUpdateFileContents({
    owner: GITHUB_ORG,
    repo: repoName,
    path,
    message,
    content: Buffer.from(content).toString("base64"),
    branch,
    ...(sha ? { sha } : {}),
  });
  return data;
}

/**
 * Write multiple files to a repo using the Git Trees API (for bulk operations)
 */
export async function writeFiles(
  repoName: string,
  files: Array<{ path: string; content: string }>,
  message: string,
  branch: string = "main"
) {
  const owner = GITHUB_ORG;

  // Get the current commit SHA and tree SHA
  const { data: ref } = await octokit.git.getRef({
    owner,
    repo: repoName,
    ref: `heads/${branch}`,
  });
  const commitSha = ref.object.sha;

  const { data: commit } = await octokit.git.getCommit({
    owner,
    repo: repoName,
    commit_sha: commitSha,
  });
  const treeSha = commit.tree.sha;

  // Create blobs for each file
  const blobs = await Promise.all(
    files.map(async (file) => {
      const { data: blob } = await octokit.git.createBlob({
        owner,
        repo: repoName,
        content: Buffer.from(file.content).toString("base64"),
        encoding: "base64",
      });
      return { path: file.path, sha: blob.sha };
    })
  );

  // Create a new tree
  const { data: newTree } = await octokit.git.createTree({
    owner,
    repo: repoName,
    base_tree: treeSha,
    tree: blobs.map((blob) => ({
      path: blob.path,
      mode: "100644" as const,
      type: "blob" as const,
      sha: blob.sha,
    })),
  });

  // Create a new commit
  const { data: newCommit } = await octokit.git.createCommit({
    owner,
    repo: repoName,
    message,
    tree: newTree.sha,
    parents: [commitSha],
  });

  // Update the branch reference
  await octokit.git.updateRef({
    owner,
    repo: repoName,
    ref: `heads/${branch}`,
    sha: newCommit.sha,
  });

  return newCommit;
}

/**
 * Read a file from a repo
 */
export async function readFile(
  repoName: string,
  path: string,
  branch: string = "main"
): Promise<string | null> {
  try {
    const { data } = await octokit.repos.getContent({
      owner: GITHUB_ORG,
      repo: repoName,
      path,
      ref: branch,
    });
    if (!Array.isArray(data) && data.type === "file") {
      return Buffer.from(data.content, "base64").toString("utf-8");
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Create a pull request
 */
export async function createPullRequest(
  repoName: string,
  title: string,
  body: string,
  head: string,
  base: string = "main"
) {
  const { data } = await octokit.pulls.create({
    owner: GITHUB_ORG,
    repo: repoName,
    title,
    body,
    head,
    base,
  });
  return data;
}

/**
 * Merge a pull request
 */
export async function mergePullRequest(
  repoName: string,
  pullNumber: number,
  commitMessage?: string
) {
  const { data } = await octokit.pulls.merge({
    owner: GITHUB_ORG,
    repo: repoName,
    pull_number: pullNumber,
    merge_method: "squash",
    ...(commitMessage ? { commit_message: commitMessage } : {}),
  });
  return data;
}

/**
 * Revert a commit by creating a revert commit
 */
export async function revertCommit(repoName: string, commitSha: string) {
  // Get the commit to revert
  const { data: commit } = await octokit.git.getCommit({
    owner: GITHUB_ORG,
    repo: repoName,
    commit_sha: commitSha,
  });

  // Get the parent tree (state before the commit)
  const parentSha = commit.parents[0].sha;
  const { data: parentCommit } = await octokit.git.getCommit({
    owner: GITHUB_ORG,
    repo: repoName,
    commit_sha: parentSha,
  });

  // Create a new commit with the parent's tree
  const { data: revertCommit } = await octokit.git.createCommit({
    owner: GITHUB_ORG,
    repo: repoName,
    message: `Revert "${commit.message}"`,
    tree: parentCommit.tree.sha,
    parents: [commitSha],
  });

  // Update main to point to the revert commit
  await octokit.git.updateRef({
    owner: GITHUB_ORG,
    repo: repoName,
    ref: "heads/main",
    sha: revertCommit.sha,
  });

  return revertCommit;
}

/**
 * List files in a repo directory
 */
export async function listFiles(
  repoName: string,
  path: string = "",
  branch: string = "main"
): Promise<Array<{ path: string; type: string; size: number }>> {
  try {
    const { data } = await octokit.repos.getContent({
      owner: GITHUB_ORG,
      repo: repoName,
      path,
      ref: branch,
    });
    if (Array.isArray(data)) {
      return data.map((item) => ({
        path: item.path,
        type: item.type,
        size: item.size ?? 0,
      }));
    }
    return [];
  } catch {
    return [];
  }
}
