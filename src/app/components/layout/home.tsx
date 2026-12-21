"use client";

require("../../polyfill");

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import styles from "./home.module.scss";

import BotIcon from "../../icons/nextgpt-bot.svg";
import LoadingIcon from "../../icons/three-dots.svg";

import { getCSSVar, useMobileScreen } from "../../utils/dom";

import dynamic from "next/dynamic";
import { Path, SlotID } from "@/constants";
import { ErrorBoundary } from "@/features/chat/components/error";

import { getISOLang, getLang } from "@/i18n/locales";

import {
  HashRouter as Router,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { SideBar } from "./sidebar";
import {
  ColorTheme,
  useAppConfig,
} from "@/features/settings/store/config";
import { AuthPage } from "@/features/authentication/components/auth";
import { getClientConfig } from "@/config/client";
import { type ClientApi, getClientApi } from "../../client/api";
import { useAccessStore } from "@/features/authentication/store/access";
import clsx from "clsx";
import { initializeMcpSystem } from "@/features/mcp/actions";
import { getMcpEnabledOnce } from "@/features/mcp/enabled-client";

// Non-critical startup work (model list, MCP client init) runs once the
// browser is idle so first paint and hydration stay unblocked. The timeout
// bounds the delay on busy pages.
function scheduleIdleTask(task: () => void, timeoutMs = 2000): () => void {
  if (typeof window === "undefined") {
    task();
    return () => {};
  }
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(() => task(), {
      timeout: timeoutMs,
    });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(task, 0);
  return () => window.clearTimeout(handle);
}

export function Loading(props: { noLogo?: boolean }) {
  return (
    <div className={clsx("no-dark", styles["loading-content"])}>
      {!props.noLogo && <BotIcon />}
      <LoadingIcon />
    </div>
  );
}

const Artifacts = dynamic(async () => (await import("../features/artifacts")).Artifacts, {
  loading: () => <Loading noLogo />,
});

const Settings = dynamic(async () => (await import("@/features/settings/components/settings")).Settings, {
  loading: () => <Loading noLogo />,
});

const Chat = dynamic(async () => (await import("@/features/chat/components/chat")).Chat, {
  loading: () => <Loading noLogo />,
});

const NewChat = dynamic(async () => (await import("@/features/authentication/components/new-chat")).NewChat, {
  loading: () => <Loading noLogo />,
});

const MaskPage = dynamic(async () => (await import("../forms/mask")).MaskPage, {
  loading: () => <Loading noLogo />,
});

const PluginPage = dynamic(async () => (await import("../forms/plugin")).PluginPage, {
  loading: () => <Loading noLogo />,
});

const SearchChat = dynamic(
  async () => (await import("@/features/chat/components/search-chat")).SearchChatPage,
  {
    loading: () => <Loading noLogo />,
  },
);

const Sd = dynamic(async () => (await import("../sd")).Sd, {
  loading: () => <Loading noLogo />,
});

const McpMarketPage = dynamic(
  async () => (await import("../features/mcp-market")).McpMarketPage,
  {
    loading: () => <Loading noLogo />,
  },
);

export function useSwitchTheme() {
  const theme = useAppConfig((state) => state.theme);
  const colorTheme = useAppConfig((state) => state.colorTheme);

  useEffect(() => {
    document.body.classList.remove("light", "dark");
    document.body.classList.remove(
      ...Object.values(ColorTheme).map((value) => `theme-${value}`),
    );

    if (theme === "dark") {
      document.body.classList.add("dark");
    } else if (theme === "light") {
      document.body.classList.add("light");
    }

    document.body.classList.add(`theme-${colorTheme}`);

    const metaDescriptionDark = document.querySelector(
      'meta[name="theme-color"][media*="dark"]',
    );
    const metaDescriptionLight = document.querySelector(
      'meta[name="theme-color"][media*="light"]',
    );

    if (theme === "auto") {
      metaDescriptionDark?.setAttribute("content", "#0d1117");
      metaDescriptionLight?.setAttribute("content", "#fafafa");
    } else if (theme === "dark") {
      metaDescriptionDark?.setAttribute("content", "#0d1117");
      metaDescriptionLight?.setAttribute("content", "#0d1117");
    } else {
      const themeColor = getCSSVar("--theme-color");
      metaDescriptionDark?.setAttribute("content", themeColor);
      metaDescriptionLight?.setAttribute("content", themeColor);
    }
  }, [theme, colorTheme]);
}

function useHtmlLang() {
  useEffect(() => {
    const lang = getISOLang();
    const htmlLang = document.documentElement.lang;

    if (lang !== htmlLang) {
      document.documentElement.lang = lang;
    }
  }, []);
}

const useHasHydrated = () => {
  const [hasHydrated, setHasHydrated] = useState<boolean>(false);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  return hasHydrated;
};

export function WindowContent(props: {
  children: React.ReactNode;
  containerRef?: React.Ref<HTMLDivElement>;
  inert?: boolean;
}) {
  return (
    <div
      ref={props.containerRef}
      aria-hidden={props.inert || undefined}
      className={styles["window-content"]}
      id={SlotID.AppBody}
    >
      {props?.children}
    </div>
  );
}

function Screen() {
  const tightBorder = useAppConfig((state) => state.tightBorder);
  const location = useLocation();
  const navigate = useNavigate();
  const isArtifact = location.pathname.includes(Path.Artifacts);
  const isHome = location.pathname === Path.Home;
  const isAuth = location.pathname === Path.Auth;
  const isSd = location.pathname === Path.Sd;
  const isSdNew = location.pathname === Path.SdNew;

  const isMobileScreen = useMobileScreen();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const shouldTightBorder =
    getClientConfig()?.isApp || (tightBorder && !isMobileScreen);

  // On mobile the navigation drawer is the home state. Any route change
  // closes it so the conversation is immediately interactive.
  useEffect(() => {
    setMobileSidebarOpen(isMobileScreen && isHome);
  }, [isMobileScreen, isHome]);

  // Keep the conversation out of the tab order and inaccessible while the
  // drawer is open. `inert` is not yet in React's DOM typings.
  // Layout cleanup removes inert before passive effect cleanups run, so the
  // drawer can restore focus in its own effect cleanup without targeting
  // inert content.
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return;

    if (isMobileScreen && mobileSidebarOpen) {
      content.setAttribute("inert", "");
    } else {
      content.removeAttribute("inert");
    }

    return () => content.removeAttribute("inert");
  }, [isMobileScreen, mobileSidebarOpen]);

  const closeMobileSidebar = useCallback(() => {
    setMobileSidebarOpen(false);
    // Closing the drawer leaves the conversation visible. Navigating to the
    // chat route keeps the mobile back button available to reopen navigation.
    if (isHome) {
      navigate(Path.Chat);
    }
  }, [isHome, navigate]);

  if (isArtifact) {
    return (
      <Routes>
        <Route path="/artifacts/:id" element={<Artifacts />} />
      </Routes>
    );
  }
  const renderContent = () => {
    if (isAuth) return <AuthPage />;
    if (isSd) return <Sd />;
    if (isSdNew) return <Sd />;
    const mobileSidebarIsOpen = isMobileScreen && mobileSidebarOpen;
    return (
      <>
        {mobileSidebarIsOpen && (
          <div
            className={styles["sidebar-backdrop"]}
            aria-hidden="true"
            onClick={closeMobileSidebar}
          />
        )}
        <SideBar
          className={clsx({
            [styles["sidebar-show"]]: mobileSidebarIsOpen,
          })}
          onClose={mobileSidebarIsOpen ? closeMobileSidebar : undefined}
        />
        <WindowContent containerRef={contentRef} inert={mobileSidebarIsOpen}>
          <Routes>
            <Route path={Path.Home} element={<Chat />} />
            <Route path={Path.NewChat} element={<NewChat />} />
            <Route path={Path.Masks} element={<MaskPage />} />
            <Route path={Path.Plugins} element={<PluginPage />} />
            <Route path={Path.SearchChat} element={<SearchChat />} />
            <Route path={Path.Chat} element={<Chat />} />
            <Route path={Path.Settings} element={<Settings />} />
            <Route path={Path.McpMarket} element={<McpMarketPage />} />
          </Routes>
        </WindowContent>
      </>
    );
  };

  return (
    <div
      className={clsx(styles.container, {
        [styles["tight-container"]]: shouldTightBorder,
        [styles["rtl-screen"]]: getLang() === "ar",
      })}
    >
      {renderContent()}
    </div>
  );
}

export function useLoadData() {
  const providerName = useAppConfig((state) => state.modelConfig.providerName);
  const mergeModels = useAppConfig((state) => state.mergeModels);
  const syncCustomProviderModels = useAppConfig(
    (state) => state.syncCustomProviderModels,
  );

  const api: ClientApi = getClientApi(providerName);

  const mergeCustomProviderModels = useCallback(() => {
    const customs = useAccessStore.getState().customProviders ?? [];
    const models = customs.flatMap((g, i) =>
      (g.models ?? []).map((m, j) => ({
        name: m,
        available: true,
        sorted: j,
        provider: {
          id: g.id,
          providerName: g.name || g.id,
          providerType: "custom",
          sorted: 100 + i,
        },
      })),
    );
    syncCustomProviderModels(models);
  }, [syncCustomProviderModels]);

  useEffect(() => {
    return scheduleIdleTask(() => {
      void (async () => {
        const models = await api.llm.models();
        mergeModels(models);
        mergeCustomProviderModels();
      })();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return useAccessStore.subscribe((state, prev) => {
      if (
        JSON.stringify(state.customProviders) !==
        JSON.stringify(prev.customProviders)
      ) {
        mergeCustomProviderModels();
      }
    });
  }, [mergeCustomProviderModels]);
}

export function Home() {
  useSwitchTheme();
  useLoadData();
  useHtmlLang();

  useEffect(() => {
    console.log("[Config] got config from build time", getClientConfig());
    useAccessStore.getState().fetch();

    const initMcp = async () => {
      try {
        const enabled = await getMcpEnabledOnce();
        if (enabled) {
          console.log("[MCP] initializing...");
          await initializeMcpSystem(useAccessStore.getState().accessCode);
          console.log("[MCP] initialized");
        }
      } catch (err) {
        console.error("[MCP] failed to initialize:", err);
      }
    };
    return scheduleIdleTask(() => {
      void initMcp();
    });
  }, []);

  if (!useHasHydrated()) {
    return <Loading />;
  }

  return (
    <ErrorBoundary>
      <Router>
        <Screen />
      </Router>
    </ErrorBoundary>
  );
}
