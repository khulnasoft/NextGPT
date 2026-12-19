import tauriConfig from "../../src-tauri/tauri.conf.json";
import { DEFAULT_INPUT_TEMPLATE } from "@/constants";

export const getBuildConfig = () => {
  if (typeof process === "undefined") {
    throw Error(
      "[Server Config] you are importing a nodejs-only module outside of nodejs",
    );
  }

  const buildMode = process.env.BUILD_MODE ?? "standalone";
  const isApp = !!process.env.BUILD_APP;
  const version = "v" + tauriConfig.package.version;

  const commitInfo = (() => {
    // Prefer platform-provided commit metadata (e.g. Vercel) before git.
    const envHash =
      process.env.VERCEL_GIT_COMMIT_SHA ||
      process.env.GIT_COMMIT_SHA ||
      process.env.COMMIT_REF;
    const envDate = process.env.VERCEL_GIT_COMMIT_TIMESTAMP;
    if (envHash) {
      return {
        commitDate: envDate ? `${envDate}000` : "unknown",
        commitHash: envHash,
      };
    }

    try {
      const childProcess = require("child_process");
      const commitDate: string = childProcess
        .execSync('git log -1 --format="%at000" --date=unix', {
          stdio: ["ignore", "pipe", "ignore"],
        })
        .toString()
        .trim();
      const commitHash: string = childProcess
        .execSync('git log --pretty=format:"%H" -n 1', {
          stdio: ["ignore", "pipe", "ignore"],
        })
        .toString()
        .trim();

      return { commitDate, commitHash };
    } catch {
      // No git metadata available (common in some deploy environments).
      return {
        commitDate: "unknown",
        commitHash: "unknown",
      };
    }
  })();

  return {
    version,
    ...commitInfo,
    buildMode,
    isApp,
    template: process.env.DEFAULT_INPUT_TEMPLATE ?? DEFAULT_INPUT_TEMPLATE,
  };
};

export type BuildConfig = ReturnType<typeof getBuildConfig>;
