import { equipmentCategories } from "@/app/data/categories";

export const META_DATASET_ID = "1119554894250654";
export const ADVERTISING_KEY = "newta.meta-advertising.v1";
export const ADVERTISING_EVENT = "newta:advertising-preference";
export const CONSENT_VERSION = 1;
export type AdvertisingChoice = "accepted" | "declined";
const storageFailures = new WeakSet<Window>();

export function readAdvertisingChoice(win: Window): AdvertisingChoice | null {
  if (storageFailures.has(win)) return null;
  try {
    const raw = win.localStorage.getItem(ADVERTISING_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (value.version !== CONSENT_VERSION || !["accepted", "declined"].includes(value.choice) ||
        !Number.isFinite(value.time) || value.time > Date.now()) return null;
    // Do not revive an old acceptance when storage has become read-only.
    win.localStorage.setItem(ADVERTISING_KEY, raw);
    return value.choice;
  } catch { return null; }
}

export function saveAdvertisingChoice(win: Window, choice: AdvertisingChoice): boolean {
  let saved = false;
  try {
    const raw = JSON.stringify({ version: CONSENT_VERSION, choice, time: Date.now() });
    win.localStorage.setItem(ADVERTISING_KEY, raw);
    saved = win.localStorage.getItem(ADVERTISING_KEY) === raw;
  } catch { /* Fail closed, including withdrawal when an old acceptance remains. */ }
  if (saved) storageFailures.delete(win); else storageFailures.add(win);
  win.dispatchEvent(new Event(ADVERTISING_EVENT));
  return saved;
}

const publicPaths = new Set(["/", "/equipment", "/direct-sales", "/online-auctions-south-africa",
  "/online-truck-auctions-south-africa", "/online-machinery-auctions-south-africa"]);
const categorySlugs = new Set(equipmentCategories.map(category => category.slug));
const subcategorySlugs = new Set(equipmentCategories.flatMap(category => category.subcategories.map(value => value.slug)));

function safePublicUrl(url: URL): boolean {
  if (url.protocol !== "https:" || url.hostname !== "newtacommercialsales.com" || url.port ||
      url.username || url.password || url.hash) return false;
  const path = url.pathname;
  if (!(publicPaths.has(path) || /^\/equipment\/[a-z0-9-]+-for-sale-south-africa$/.test(path) ||
      /^\/equipment\/[a-z0-9-]+-newta-\d{4}-\d{4}$/.test(path) ||
      /^\/direct-sales\/portfolios\/[a-z0-9-]+$/.test(path))) return false;
  // Do not rely on an empty custom payload to hide the SDK's automatic page URL.
  const seen = new Set<string>();
  for (const [key, value] of url.searchParams) {
    if (seen.has(key)) return false;
    seen.add(key);
    if (key === "fbclid" && /^[A-Za-z0-9_-]{1,512}$/.test(value)) continue;
    if (key === "page" && /^(?:[1-9]\d{0,2}|1000)$/.test(value)) continue;
    if (key === "category" && categorySlugs.has(value)) continue;
    if (key === "subcategory" && subcategorySlugs.has(value)) continue;
    return false;
  }
  return true;
}

export function metaPageEligible(production: boolean, href: string, referrer: string): boolean {
  if (!production) return false;
  try {
    if (!safePublicUrl(new URL(href))) return false;
    if (!referrer) return true;
    const from = new URL(referrer);
    if (from.origin === "https://newtacommercialsales.com") return safePublicUrl(from);
    // External origin-only referrers are allowed; do not forward arbitrary paths/queries.
    return from.protocol === "https:" && !from.username && !from.password && !from.port &&
      from.pathname === "/" && !from.search && !from.hash;
  } catch { return false; }
}

type Pixel = ((...args: unknown[]) => void) & { queue: unknown[][]; callMethod?: (...args: unknown[]) => void;
  push?: Pixel; loaded?: boolean; version?: string };
type PixelWindow = Window & { fbq?: Pixel; _fbq?: Pixel };
export type PixelController = { update: () => void; pause: () => void };
const controllers = new WeakMap<Window, PixelController>();

export function metaController(win: Window, doc: Document, production: boolean): PixelController {
  const existing = controllers.get(win);
  if (existing) return existing;
  const browser = win as PixelWindow;
  let owned: Pixel | undefined, loading: Promise<boolean> | undefined, ready = false;
  let enabled = false, granted = false, generation = 0, pathname = "", visit = 0, sent = -1;
  const eligible = () => readAdvertisingChoice(win) === "accepted" &&
    metaPageEligible(production, win.location.href, doc.referrer);
  const pause = () => {
    enabled = false; generation++;
    if (owned && granted) { owned("consent", "revoke"); granted = false; }
  };
  const load = () => {
    if (loading) return loading;
    if (browser.fbq || browser._fbq) return Promise.resolve(false); // Never overwrite an unexpected integration.
    const pixel: Pixel = Object.assign((...args: unknown[]) => {
      if (pixel.callMethod) pixel.callMethod(...args); else pixel.queue.push(args);
    }, { queue: [] as unknown[][], loaded: true, version: "2.0" });
    pixel.push = pixel;
    browser.fbq = browser._fbq = owned = pixel;
    pixel("consent", "revoke");
    pixel("set", "autoConfig", false, META_DATASET_ID);
    pixel("init", META_DATASET_ID);
    loading = new Promise<boolean>(resolve => {
      const script = doc.createElement("script");
      script.id = "newta-meta-pixel";
      script.async = true;
      script.src = "https://connect.facebook.net/en_US/fbevents.js";
      script.onload = () => { ready = true; resolve(true); };
      script.onerror = () => { pause(); resolve(false); };
      try { doc.head.appendChild(script); } catch { pause(); resolve(false); }
    });
    return loading;
  };
  const update = () => {
    const next = win.location.pathname;
    if (next !== pathname) { pathname = next; visit++; }
    const current = ++generation;
    if (!eligible()) { pause(); return; }
    enabled = true;
    const send = () => {
      if (current !== generation || !enabled || !ready || !owned || !eligible()) return;
      if (!granted) { owned("consent", "grant"); granted = true; }
      if (sent === visit) return;
      // Single dispatcher: no PageView in the loader and no form/URL parameters in custom data.
      owned("trackSingle", META_DATASET_ID, "PageView");
      sent = visit;
    };
    if (ready) send(); else void load().then(ok => { if (ok) send(); });
  };
  const controller = { update, pause };
  controllers.set(win, controller);
  return controller;
}
