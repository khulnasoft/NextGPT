import {
  OpenAPIClientAxios,
  type OpenAPIV3,
  type UnknownParamsObject,
} from "openapi-client-axios";
import { StoreKey } from "@/constants";
import { nanoid } from "nanoid";
import { createPersistStore } from "@/app/utils/store";
import { getClientConfig } from "@/config/client";
import yaml from "js-yaml";
import { adapter } from "@/app/utils/network";
import { getOperationId } from "@/app/utils/api";
import { useAccessStore } from "@/features/authentication/store/access";

const isApp = getClientConfig()?.isApp !== false;

export type Plugin = {
  id: string;
  createdAt: number;
  title: string;
  version: string;
  content: string;
  builtin: boolean;
  authType?: string;
  authLocation?: string;
  authHeader?: string;
  authToken?: string;
};

type PluginRegistryItem = {
  id: string;
  name: string;
  schema: string;
  authType?: string;
  authLocation?: string;
  authHeader?: string;
};

type PluginParameters = {
  type?: string;
  required?: string[];
  properties?: Record<string, { type?: string; description?: string }>;
  [key: string]: unknown;
};

export type FunctionToolItem = {
  type: string;
  function: {
    name: string;
    description?: string;
    parameters: Object;
  };
};

type FunctionToolServiceItem = {
  api: OpenAPIClientAxios;
  length: number;
  tools: FunctionToolItem[];
  funcs: Record<string, Function>;
};

export const FunctionToolService = {
  tools: {} as Record<string, FunctionToolServiceItem>,
  add(plugin: Plugin, replace = false) {
    if (!replace && this.tools[plugin.id]) return this.tools[plugin.id];
    const headerName = (
      plugin?.authType == "custom" ? plugin?.authHeader : "Authorization"
    ) as string;
    const tokenValue =
      plugin?.authType == "basic"
        ? `Basic ${plugin?.authToken}`
        : plugin?.authType == "bearer"
        ? `Bearer ${plugin?.authToken}`
        : plugin?.authToken;
    const authLocation = plugin?.authLocation || "header";
    const definition = yaml.load(plugin.content) as OpenAPIV3.Document;
    const serverURL = definition?.servers?.[0]?.url;
    const baseURL = !isApp ? "/api/proxy" : serverURL;
    const headers: Record<string, string | undefined> = {
      "X-Base-URL": !isApp ? serverURL : undefined,
    };
    if (authLocation == "header") {
      headers[headerName] = tokenValue;
    }
    // try using openaiApiKey for Dalle3 Plugin.
    if (!tokenValue && plugin.id === "dalle3") {
      const openaiApiKey = useAccessStore.getState().openaiApiKey;
      if (openaiApiKey) {
        headers[headerName] = `Bearer ${openaiApiKey}`;
      }
    }
    const api = new OpenAPIClientAxios({
      definition,
      axiosConfigDefaults: {
        adapter: (window.__TAURI__ ? adapter : ["xhr"]) as any,
        baseURL,
        headers,
      },
    });
    try {
      api.initSync();
    } catch (e) {}
    const operations = api.getOperations();
    return (this.tools[plugin.id] = {
      api,
      length: operations.length,
      tools: operations.map((o) => {
        const requestBody = o.requestBody;
        const bodySchema =
          requestBody && !("$ref" in requestBody)
            ? requestBody.content?.["application/json"]?.schema
            : undefined;
        const parameters = (bodySchema ?? {
          type: "object",
          properties: {},
        }) as PluginParameters;
        const required = (parameters.required ??= []);
        const properties = (parameters.properties ??= {});
        if (o.parameters instanceof Array) {
          o.parameters.forEach((p) => {
            if (
              "in" in p &&
              (p.in === "query" || p.in === "path") &&
              "name" in p &&
              p.name
            ) {
              const name = p.name;
              properties[name] = {
                type:
                  "schema" in p && p.schema && "type" in p.schema
                    ? p.schema.type
                    : undefined,
                description: p.description,
              };
              if (p.required) {
                required.push(name);
              }
            }
          });
        }
        return {
          type: "function",
          function: {
            name: getOperationId(o),
            description: o.description || o.summary,
            parameters: parameters,
          },
        } as FunctionToolItem;
      }),
      funcs: operations.reduce((s, o) => {
        s[getOperationId(o)] = function (args: Record<string, unknown>) {
          const parameters: Record<string, unknown> = {};
          if (o.parameters instanceof Array) {
            o.parameters.forEach((p) => {
              if ("name" in p && p.name) {
                parameters[p.name] = args[p.name];
                delete args[p.name];
              }
            });
          }
          if (authLocation == "query") {
            parameters[headerName] = tokenValue;
          } else if (authLocation == "body") {
            args[headerName] = tokenValue;
          }
          const operation = api.client.paths[o.path]?.[o.method];
          if (!operation) {
            return Promise.reject(
              new Error(`Operation ${o.method} ${o.path} not found`),
            );
          }
          return operation(
            parameters as UnknownParamsObject,
            args,
            api.axiosConfigDefaults,
          );
        };
        return s;
      }, {} as Record<string, Function>),
    });
  },
  get(id: string) {
    return this.tools[id];
  },
};

export const createEmptyPlugin = () =>
  ({
    id: nanoid(),
    title: "",
    version: "1.0.0",
    content: "",
    builtin: false,
    createdAt: Date.now(),
  }) as Plugin;

export const DEFAULT_PLUGIN_STATE = {
  plugins: {} as Record<string, Plugin>,
};

export const usePluginStore = createPersistStore(
  { ...DEFAULT_PLUGIN_STATE },

  (set, get) => ({
    create(plugin?: Partial<Plugin>) {
      const plugins = get().plugins;
      const id = plugin?.id || nanoid();
      plugins[id] = {
        ...createEmptyPlugin(),
        ...plugin,
        id,
        builtin: false,
      };

      set(() => ({ plugins }));
      get().markUpdate();

      return plugins[id];
    },
    updatePlugin(id: string, updater: (plugin: Plugin) => void) {
      const plugins = get().plugins;
      const plugin = plugins[id];
      if (!plugin) return;
      const updatePlugin = { ...plugin };
      updater(updatePlugin);
      plugins[id] = updatePlugin;
      FunctionToolService.add(updatePlugin, true);
      set(() => ({ plugins }));
      get().markUpdate();
    },
    delete(id: string) {
      const plugins = get().plugins;
      delete plugins[id];
      set(() => ({ plugins }));
      get().markUpdate();
    },

    getAsTools(
      ids: string[],
    ): [FunctionToolItem[], Record<string, Function>] {
      const plugins = get().plugins;
      const selected = (ids || [])
        .map((id) => plugins[id])
        .filter((i) => i)
        .map((p) => FunctionToolService.add(p));
      return [
        selected.reduce<FunctionToolItem[]>((s, i) => s.concat(i.tools), []),
        selected.reduce((s, i) => Object.assign(s, i.funcs), {}),
      ];
    },
    get(id?: string) {
      return get().plugins[id ?? 1145141919810];
    },
    getAll() {
      return Object.values(get().plugins).sort(
        (a, b) => b.createdAt - a.createdAt,
      );
    },
  }),
  {
    name: StoreKey.Plugin,
    version: 1,
    onRehydrateStorage(state) {
      // Skip store rehydration on server side
      if (typeof window === "undefined") {
        return;
      }

      fetch("./plugins.json")
        .then((res) => res.json())
        .then((res) => {
          Promise.all(
            res.map((item: PluginRegistryItem) =>
              // skip get schema
              state.get(item.id)
                ? item
                : fetch(item.schema)
                    .then((res) => res.text())
                    .then((content) => ({
                      ...item,
                      content,
                    }))
                    .catch((e) => item),
            ),
          ).then((builtinPlugins) => {
            builtinPlugins
              .filter((item) => item?.content)
              .forEach((item) => {
                const plugin = state.create(item);
                state.updatePlugin(plugin.id, (plugin) => {
                  const tool = FunctionToolService.add(plugin, true);
                  plugin.title = tool.api.definition.info.title;
                  plugin.version = tool.api.definition.info.version;
                  plugin.builtin = true;
                });
              });
          });
        });
    },
  },
);
