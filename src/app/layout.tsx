/* eslint-disable @next/next/no-page-custom-font */
import "./styles/globals.scss";
import "./styles/markdown.scss";
import "./styles/highlight.scss";
import { getClientConfig } from "@/config/client";
import type { Metadata, Viewport } from "next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { GoogleTagManager, GoogleAnalytics } from "@next/third-parties/google";
import { getServerSideConfig } from "@/config/server";

export const metadata: Metadata = {
  title: "NextGPT",
  description: "Your personal AI assistant.",
  appleWebApp: {
    title: "NextGPT",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1117" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const serverConfig = getServerSideConfig();
  const isExport = process.env.BUILD_MODE === "export";
  const googleFontHost = isExport
    ? "https://fonts.googleapis.com"
    : "/google-fonts";
  const googleFontStylesheet = `${googleFontHost}/css2?family=Noto+Sans:wght@400;600;700&display=swap`;

  return (
    <html lang="en">
      <head>
        <meta name="config" content={JSON.stringify(getClientConfig())} />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"
        />
        {isExport && (
          <link rel="preconnect" href="https://fonts.googleapis.com" />
        )}
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* Load the font stylesheet at runtime so it cannot block first
            paint; fallback fonts render until it arrives. */}
        <link rel="preload" as="style" href={googleFontStylesheet} />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function () { var link = document.createElement("link"); link.rel = "stylesheet"; link.href = ${JSON.stringify(
              googleFontStylesheet,
            )}; document.head.appendChild(link); })();`,
          }}
        />
        <noscript>
          <link rel="stylesheet" href={googleFontStylesheet} />
        </noscript>
        <link
          rel="manifest"
          href="/site.webmanifest"
          crossOrigin="use-credentials"
        ></link>
        <script src="/serviceWorkerRegister.js" defer></script>
      </head>
      <body>
        {children}
        {serverConfig?.isVercel && (
          <>
            <SpeedInsights />
          </>
        )}
        {serverConfig?.gtmId && (
          <>
            <GoogleTagManager gtmId={serverConfig.gtmId} />
          </>
        )}
        {serverConfig?.gaId && (
          <>
            <GoogleAnalytics gaId={serverConfig.gaId} />
          </>
        )}
      </body>
    </html>
  );
}
