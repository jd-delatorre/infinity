import { Octokit } from "@octokit/rest";

const globalForOctokit = globalThis as unknown as {
  octokit: Octokit | undefined;
};

export const octokit =
  globalForOctokit.octokit ??
  new Octokit({
    auth: process.env.GITHUB_TOKEN,
  });

if (process.env.NODE_ENV !== "production") globalForOctokit.octokit = octokit;

export const GITHUB_ORG = process.env.GITHUB_ORG ?? "infinityai-sites";
