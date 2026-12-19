import { IconButton } from "@/components/ui/button";
import { ListItem, PasswordInput } from "@/components/ui/ui-lib";
import Locale from "@/i18n/locales";
import type { CustomProvider } from "@/features/authentication/store/access";
import { useAccessStore } from "@/app/store";

const A = Locale.Settings.Access.CustomProviders;

function slugify(name: string, taken: string[]): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "gateway";
  let id = base;
  let i = 2;
  while (taken.includes(id)) {
    id = `${base}-${i++}`;
  }
  return id;
}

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
  const update = (updater: (p: CustomProvider) => void) =>
    accessStore.update((access) => {
      const p = access.customProviders[index];
      if (p) updater(p);
    });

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

  return (
    <>
      <ListItem title={A.Title} subTitle={A.SubTitle}>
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
                id: slugify(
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
      </ListItem>
      {providers.map((p, i) => (
        <GatewayEditor key={p.id || i} provider={p} index={i} />
      ))}
    </>
  );
}
