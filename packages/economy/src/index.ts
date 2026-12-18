/**
 * @uwanja/economy — the platform's item catalogue, gem packs and price rules.
 * Server routes are the only code that applies these to balances.
 */

export type CatalogCurrency = "shillings" | "kiboGems";

export interface LiveryStyle {
  /** Main body colour. */
  base: string;
  /** Stripe / graffiti colours. */
  accents: [string, string, string];
  /** Underglow colour. */
  glow: string;
  pattern: "stripes" | "graffiti" | "shuka" | "waves" | "kitenge" | "gold";
  /** Name painted on the side, matatu style. */
  sideText: string;
}

export interface CatalogItem {
  itemId: string;
  category: "liveries";
  name: string;
  description: string;
  price: { currency: CatalogCurrency; amount: number } | null;
  rarity: "standard" | "rare" | "epic" | "legendary";
  style: LiveryStyle;
}

export const DEFAULT_LIVERY_ID = "livery-gengetone-glow";

export const CATALOG: CatalogItem[] = [
  {
    itemId: DEFAULT_LIVERY_ID,
    category: "liveries",
    name: "Gengetone Glow",
    description: "The starter nganya. Electric green stripes and a bass you can feel from Kencom.",
    price: null,
    rarity: "standard",
    style: {
      base: "#14161c",
      accents: ["#2bff88", "#f5b841", "#ff3d57"],
      glow: "#2bff88",
      pattern: "stripes",
      sideText: "NGANYA",
    },
  },
  {
    itemId: "livery-rongai-night",
    category: "liveries",
    name: "Rongai Night Rider",
    description: "Deep violet bodywork with hand-tagged chrome lettering. Built for the late route.",
    price: { currency: "shillings", amount: 900 },
    rarity: "rare",
    style: {
      base: "#2a1446",
      accents: ["#b26bff", "#5ef2ff", "#ffffff"],
      glow: "#b26bff",
      pattern: "graffiti",
      sideText: "NIGHT RIDER",
    },
  },
  {
    itemId: "livery-savannah-sunset",
    category: "liveries",
    name: "Savannah Sunset",
    description: "Burnt orange and acacia silhouettes, straight off the Mai Mahiu escarpment.",
    price: { currency: "shillings", amount: 1400 },
    rarity: "rare",
    style: {
      base: "#e8641c",
      accents: ["#2b120a", "#ffd166", "#7a2e12"],
      glow: "#ff9a3c",
      pattern: "waves",
      sideText: "SAFARI",
    },
  },
  {
    itemId: "livery-shuka-red",
    category: "liveries",
    name: "Shuka Check",
    description: "Bold red-and-blue check inspired by the shuka cloth. Unmissable at any stage.",
    price: { currency: "kiboGems", amount: 40 },
    rarity: "epic",
    style: {
      base: "#c8102e",
      accents: ["#1b3a8a", "#111111", "#f2f2f2"],
      glow: "#ff3d57",
      pattern: "shuka",
      sideText: "MORAN",
    },
  },
  {
    itemId: "livery-kitenge-wave",
    category: "liveries",
    name: "Kitenge Wave",
    description: "Wax-print geometry in teal and saffron. A moving gallery on Mombasa Road.",
    price: { currency: "kiboGems", amount: 60 },
    rarity: "epic",
    style: {
      base: "#0f6d6b",
      accents: ["#ffb703", "#fb5607", "#fefae0"],
      glow: "#3cf0d0",
      pattern: "kitenge",
      sideText: "KITENGE",
    },
  },
  {
    itemId: "livery-kibo-gold",
    category: "liveries",
    name: "Kibo Gold",
    description: "Brushed gold and midnight black. Reserved for the kings of the CBD.",
    price: { currency: "kiboGems", amount: 150 },
    rarity: "legendary",
    style: {
      base: "#0b0b0f",
      accents: ["#f5b841", "#fff1c1", "#8a5a00"],
      glow: "#f5b841",
      pattern: "gold",
      sideText: "KIBO",
    },
  },
];

export function getCatalogItem(itemId: string): CatalogItem | undefined {
  return CATALOG.find((i) => i.itemId === itemId);
}

export function liveryStyle(itemId: string | undefined): LiveryStyle {
  return (getCatalogItem(itemId ?? DEFAULT_LIVERY_ID) ?? CATALOG[0]!).style;
}

export interface GemPack {
  packId: string;
  name: string;
  gems: number;
  bonusGems: number;
  /** Price in KES (whole shillings) for M-Pesa. */
  priceKes: number;
  /** Price in US cents for Stripe card payments. */
  priceUsdCents: number;
}

export const GEM_PACKS: GemPack[] = [
  { packId: "gems-60", name: "Pocket Pack", gems: 60, bonusGems: 0, priceKes: 100, priceUsdCents: 99 },
  { packId: "gems-320", name: "Stage Pack", gems: 300, bonusGems: 20, priceKes: 500, priceUsdCents: 499 },
  { packId: "gems-700", name: "Route Pack", gems: 600, bonusGems: 100, priceKes: 1000, priceUsdCents: 999 },
  { packId: "gems-1500", name: "Fleet Pack", gems: 1200, bonusGems: 300, priceKes: 2000, priceUsdCents: 1999 },
];

export function getGemPack(packId: string): GemPack | undefined {
  return GEM_PACKS.find((p) => p.packId === packId);
}

export function totalGems(pack: GemPack): number {
  return pack.gems + pack.bonusGems;
}

/** Welcome bonus credited once when a profile is created. */
export const WELCOME_BONUS_SHILLINGS = 250;

/** Deterministic transaction ids make every credit/debit idempotent. */
export const txIds = {
  welcome: (uid: string) => `welcome_${uid}`,
  runReward: (sessionId: string) => `run_${sessionId}`,
  purchase: (uid: string, idempotencyKey: string) => `buy_${uid}_${idempotencyKey}`,
  payment: (reference: string) => `pay_${reference}`,
};

/** Idempotency keys come from clients; constrain them before using them in document ids. */
export function isValidIdempotencyKey(key: unknown): key is string {
  return typeof key === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(key);
}
