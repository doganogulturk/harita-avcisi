import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LOCALES } from "@/lib/i18n";
import { APP_STORE_BADGE_HEIGHT, APP_STORE_BADGE_WIDTH, appStoreBadge, appStoreUrl, OTHER_APPS, otherApps } from "@/lib/other-apps";
import { APP_STORE_ID } from "@/lib/site";

const publicFile = (path: string) => new URL(`../public${path}`, import.meta.url);

describe("diğer uygulamalarım", () => {
  it("Sence yalnızca Türkçede, öbürleri her dilde", () => {
    expect(otherApps("tr").map((app) => app.id)).toEqual(["sence", "siralama", "mangala", "ringful"]);
    for (const locale of LOCALES.filter((id) => id !== "tr")) {
      expect(otherApps(locale).map((app) => app.id), locale).toEqual(["siralama", "mangala", "ringful"]);
    }
  });

  it("bağlantılar birbirinden ve bu uygulamadan farklı", () => {
    const urls = OTHER_APPS.map(appStoreUrl);
    expect(new Set(urls).size).toBe(OTHER_APPS.length);
    expect(urls.some((url) => url.includes(APP_STORE_ID))).toBe(false);
  });

  it("her uygulamanın simgesi, her dilin rozeti var; rozet kendi oranında", () => {
    for (const app of OTHER_APPS) expect(existsSync(publicFile(`/apps/${app.id}.png`)), app.id).toBe(true);
    for (const locale of LOCALES) {
      const svg = readFileSync(publicFile(appStoreBadge(locale)), "utf8");
      const [, width, height] = svg.match(/<svg[^>]* width="([\d.]+)" height="([\d.]+)"/) ?? [];
      expect(Number(height), locale).toBe(APP_STORE_BADGE_HEIGHT);
      expect(Math.round(Number(width)), locale).toBe(APP_STORE_BADGE_WIDTH[locale]);
    }
  });
});
