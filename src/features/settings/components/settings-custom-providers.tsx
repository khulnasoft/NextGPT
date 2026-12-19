import { useState } from "react";
import { IconButton } from "@/components/ui/button";
import {
  Input,
  ListItem,
  PasswordInput,
  Select,
  showToast,
} from "@/components/ui/ui-lib";
import Locale from "@/i18n/locales";
import type { CustomProvider } from "@/features/authentication/store/access";
import { useAccessStore } from "@/app/store";
import {
  normalizeBaseUrl,
  parseCustomProvidersImport,
  slugifyProviderId,
} from "@/app/client/platforms/custom";

const A = Locale.Settings.Access.CustomProviders;
const UI = Locale.UI;

function TextInput(props: {
  title: string;
  subTitle?: string;
  value: string;
  placeholder?: string;
  secret?: boolean;
  onChange: (v: string) => void;
}) {
  const common = {
    "aria-label": props.title,
    value: props.value,
    placeholder: props.placeholder,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      props.onChange(e.currentTarget.value),
  };
  return (
    <ListItem title={props.title} subTitle={props.subTitle}>
      {props.secret ? (
        <PasswordInput
          aria={Locale.Settings.ShowPassword}
          type="text"
          {...common}
        />
      ) : (
        <input type="text" {...common} />
      )}
    </ListItem>
  );
}

function GatewayEditor({
  provider,
  index,
}: {
  provider: CustomProvider;
  index: number;
}) {
  const accessStore = useAccessStore();
  const [fetchingModels, setFetchingModels] = useState(false);
  const update = (updater: (p: CustomProvider) => void) =>
    accessStore.update((access) => {
      const p = access.customProviders[index];
      if (p) updater(p);
    });

  const fetchModels = async () => {
    if (fetchingModels || !provider.baseUrl.trim()) return;
    setFetchingModels(true);
    try {
      const base = normalizeBaseUrl(provider.baseUrl);
      const format = provider.format ?? "openai";
      const headers: Record<string, string> = { Accept: "application/json" };
      const apiKey = provider.apiKey.trim();
      if (format === "anthropic") {
        headers["anthropic-version"] = "2023-06-01";
        if (apiKey) headers["x-api-key"] = apiKey;
      } else if (apiKey) {
        headers["Authorization"] = `Bearer ${apiKey}`;
        if (format === "gemini") {
          headers["x-goog-api-key"] = apiKey;
        }
      }

      const listPath =
        format === "anthropic"
          ? "/v1/models"
          : format === "gemini"
            ? "/v1beta/models"
            : "/models";

      const res = await fetch(`${base}${listPath}`, { headers });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        data?: Array<{ id?: string }>;
        models?: Array<{ name?: string }>;
      };
      const fetched =
        format === "gemini"
          ? (json.models ?? [])
              .map((m) => m?.name?.replace(/^models\//, "").trim())
              .filter((id): id is string => !!id)
          : (json.data ?? [])
              .map((m) => m?.id?.trim())
              .filter((id): id is string => !!id);
      if (fetched.length === 0) {
        throw new Error("no models in response");
      }

      update((p) => {
        const existing = new Set(p.models);
        p.models = [...p.models, ...fetched.filter((id) => !existing.has(id))];
      });
      showToast(A.FetchModels.Success(fetched.length));
    } catch (e) {
      console.error("[CustomProviders] fetch models failed", e);
      showToast(A.FetchModels.Error);
    } finally {
      setFetchingModels(false);
    }
  };

  return (
    <>
      <TextInput
        title={A.Name.Title}
        value={provider.name}
        placeholder={A.Name.Placeholder}
        onChange={(v) => update((p) => (p.name = v))}
      />
      <TextInput
        title={A.Endpoint.Title}
        subTitle={A.Endpoint.SubTitle}
        value={provider.baseUrl}
        placeholder={A.Endpoint.Placeholder}
        onChange={(v) => update((p) => (p.baseUrl = v))}
      />
      <TextInput
        title={A.ApiKey.Title}
        subTitle={A.ApiKey.SubTitle}
        value={provider.apiKey}
        placeholder={A.ApiKey.Placeholder}
        secret
        onChange={(v) => update((p) => (p.apiKey = v))}
      />
      <ListItem title={A.Format.Title} subTitle={A.Format.SubTitle}>
        <Select
          aria-label={A.Format.Title}
          value={provider.format ?? "openai"}
          onChange={(e) =>
            update(
              (p) =>
                (p.format = e.target.value as CustomProvider["format"]),
            )
          }
        >
          <option value="openai">{A.Format.OpenAI}</option>
          <option value="anthropic">{A.Format.Anthropic}</option>
          <option value="gemini">{A.Format.Gemini}</option>
        </Select>
      </ListItem>
      <TextInput
        title={A.Models.Title}
        subTitle={A.Models.SubTitle}
        value={provider.models.join(",")}
        placeholder={A.Models.Placeholder}
        onChange={(v) =>
          update(
            (p) =>
              (p.models = v
                .split(",")
                .map((m) => m.trim())
                .filter(Boolean)),
          )
        }
      />
      <ListItem title={A.FetchModels.Title}>
        <IconButton
          aria={A.FetchModels.Title}
          bordered
          disabled={fetchingModels || !provider.baseUrl.trim()}
          icon={
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              width="16"
              height="16"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" />
            </svg>
          }
          text={A.FetchModels.Title}
          onClick={fetchModels}
        />
      </ListItem>
      <ListItem title={A.Delete.Title}>
        <IconButton
          aria={A.Delete.Title}
          type="danger"
          bordered
          icon={
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              width="16"
              height="16"
            >
              <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
            </svg>
          }
          text={A.Delete.Title}
          onClick={() =>
            accessStore.update((access) => {
              access.customProviders.splice(index, 1);
            })
          }
        />
      </ListItem>
    </>
  );
}

export function CustomProvidersSection() {
  const accessStore = useAccessStore();
  const providers = accessStore.customProviders ?? [];
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");

  const exportProviders = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(providers, null, 2),
      );
      showToast(A.Export.Success);
    } catch (e) {
      console.error("[CustomProviders] export failed", e);
      showToast(A.Import.Error);
    }
  };

  const runImport = () => {
    try {
      const parsed = parseCustomProvidersImport(
        importText,
        accessStore.customProviders.map((p) => p.id),
      );
      if (parsed.length === 0) {
        showToast(A.Import.Error);
        return;
      }
      accessStore.update((access) => {
        access.customProviders.push(...parsed);
      });
      setImportText("");
      setImportOpen(false);
      showToast(A.Import.Success(parsed.length));
    } catch (e) {
      console.error("[CustomProviders] import failed", e);
      showToast(A.Import.Error);
    }
  };

  return (
    <>
      <ListItem title={A.Title} subTitle={A.SubTitle}>
        <div style={{ display: "flex", gap: 8 }}>
          <IconButton
            aria={UI.Export}
            bordered
            icon={
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                width="16"
                height="16"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
            }
            text={UI.Export}
            onClick={exportProviders}
          />
          <IconButton
            aria={UI.Import}
            bordered
            icon={
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                width="16"
                height="16"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
              </svg>
            }
            text={UI.Import}
            onClick={() => setImportOpen(!importOpen)}
          />
          <IconButton
            aria={A.Add.Title}
            bordered
            icon={
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                width="16"
                height="16"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
            }
            text={A.Add.Title}
            onClick={() =>
              accessStore.update((access) => {
                access.customProviders.push({
                  id: slugifyProviderId(
                    "gateway",
                    access.customProviders.map((p) => p.id),
                  ),
                  name: "",
                  baseUrl: "",
                  apiKey: "",
                  models: [],
                });
              })
            }
          />
        </div>
      </ListItem>
      {importOpen && (
        <ListItem title={A.Import.Title} subTitle={A.Import.Hint}>
          <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
            <div style={{ flex: 1 }}>
              <Input
                aria-label={A.Import.Title}
                value={importText}
                placeholder={A.Import.Placeholder}
                onChange={(e) => setImportText(e.currentTarget.value)}
              />
            </div>
            <IconButton
              aria={A.Import.Action}
              bordered
              text={A.Import.Action}
              onClick={runImport}
            />
            <IconButton
              aria={UI.Cancel}
              bordered
              text={UI.Cancel}
              onClick={() => {
                setImportOpen(false);
                setImportText("");
              }}
            />
          </div>
        </ListItem>
      )}
      {providers.map((p, i) => (
        <GatewayEditor key={p.id || i} provider={p} index={i} />
      ))}
    </>
  );
}
