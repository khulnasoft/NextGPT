import en from "@/i18n/locales/en";
import ar from "@/i18n/locales/ar";
import bn from "@/i18n/locales/bn";
import cn from "@/i18n/locales/cn";
import cs from "@/i18n/locales/cs";
import da from "@/i18n/locales/da";
import de from "@/i18n/locales/de";
import es from "@/i18n/locales/es";
import fr from "@/i18n/locales/fr";
import id from "@/i18n/locales/id";
import it from "@/i18n/locales/it";
import jp from "@/i18n/locales/jp";
import ko from "@/i18n/locales/ko";
import no from "@/i18n/locales/no";
import pt from "@/i18n/locales/pt";
import ru from "@/i18n/locales/ru";
import sk from "@/i18n/locales/sk";
import tr from "@/i18n/locales/tr";
import tw from "@/i18n/locales/tw";
import vi from "@/i18n/locales/vi";

const locales: Record<string, Record<string, unknown>> = {
  ar,
  bn,
  cn,
  cs,
  da,
  de,
  es,
  fr,
  id,
  it,
  jp,
  ko,
  no,
  pt,
  ru,
  sk,
  tr,
  tw,
  vi,
};

function flattenKeys(obj: unknown, prefix = ""): string[] {
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    return [prefix];
  }
  return Object.keys(obj as Record<string, unknown>).flatMap((key) =>
    flattenKeys((obj as Record<string, unknown>)[key], `${prefix}${key}.`),
  );
}

const enKeys = new Set(flattenKeys(en));

describe("locale files", () => {
  test("en defines a non-trivial key set", () => {
    expect(enKeys.size).toBeGreaterThan(100);
  });

  test.each(Object.keys(locales))("%s has no keys missing from en", (lang) => {
    const locale = locales[lang];
    expect(locale).toBeDefined();
    const deadKeys = flattenKeys(locale).filter(
      (key) => !enKeys.has(key) && key !== "",
    );
    expect(deadKeys).toEqual([]);
  });
});
