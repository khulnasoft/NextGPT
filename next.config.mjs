import path from "node:path";
import { fileURLToPath } from "node:url";

const mode = process.env.BUILD_MODE ?? "standalone";
console.log("[Next] build mode", mode);

const currentDir = path.dirname(fileURLToPath(import.meta.url));

const disableChunk = !!process.env.DISABLE_CHUNK || mode === "export";
console.log("[Next] build with chunk: ", !disableChunk);

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Preview deployments (v0, vercel.run sandboxes) proxy through a
  // different host than the browser origin; allow their Server Action
  // POSTs and dev-origin asset requests through the CSRF/origin checks.
  experimental: {
    serverActions: {
      allowedOrigins: ["*.v0.build", "*.vercel.run"],
    },
  },
  allowedDevOrigins: ["*.v0.build"],
  webpack(config, { webpack }) {
    config.module.rules.push({
      test: /\.svg$/,
      use: ["@svgr/webpack"],
    });

    if (disableChunk) {
      config.plugins.push(
        new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 }),
      );
    }

    config.externals = [
      ...(config.externals ?? []),
      "utf-8-validate",
      "bufferutil",
    ];

    config.resolve.fallback = {
      child_process: false,
      fs: false,
      path: false,
      crypto: false,
      stream: false,
    };

    // Static export has no server runtime: replace the MCP server-action
    // module with a client-safe stub so `output: "export"` can build.
    if (mode === "export") {
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(
          /^@\/features\/mcp\/actions$/,
          path.resolve(currentDir, "src/features/mcp/actions.export.ts"),
        ),
      );
    }

    return config;
  },
  output: mode,
  images: {
    unoptimized: mode === "export",
  },
  // No experimental.forceSwcTransforms: with no Babel config in the repo,
  // Next.js uses SWC by default for both builds and Jest (via next/jest).
};

const CorsHeaders = [
  { key: "Access-Control-Allow-Credentials", value: "true" },
  { key: "Access-Control-Allow-Origin", value: "*" },
  {
    key: "Access-Control-Allow-Methods",
    value: "*",
  },
  {
    key: "Access-Control-Allow-Headers",
    value: "*",
  },
  {
    key: "Access-Control-Max-Age",
    value: "86400",
  },
];

if (mode !== "export") {
  nextConfig.headers = async () => {
    return [
      {
        source: "/api/:path*",
        headers: CorsHeaders,
      },
    ];
  };

  nextConfig.rewrites = async () => {
    const ret = [
      {
        source:
          "/api/proxy/azure/:resource_name/deployments/:deploy_name/:path*",
        destination:
          "https://:resource_name.openai.azure.com/openai/deployments/:deploy_name/:path*",
      },
      {
        source: "/api/proxy/google/:path*",
        destination: "https://generativelanguage.googleapis.com/:path*",
      },
      {
        source: "/api/proxy/openai/:path*",
        destination: "https://api.openai.com/:path*",
      },
      {
        source: "/api/proxy/anthropic/:path*",
        destination: "https://api.anthropic.com/:path*",
      },
      {
        source: "/google-fonts/:path*",
        destination: "https://fonts.googleapis.com/:path*",
      },
      {
        source: "/sharegpt",
        destination: "https://sharegpt.com/api/conversations",
      },
      {
        source: "/api/proxy/alibaba/:path*",
        destination: "https://dashscope.aliyuncs.com/api/:path*",
      },
    ];

    return {
      beforeFiles: ret,
    };
  };
}

export default nextConfig;

