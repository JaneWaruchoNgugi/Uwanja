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
  /** 14-seat van or 33-seat nganya bus. Defaults to van. */
  body?: "van" | "bus";
  /** Wrap art over the paint: painted faces, sticker bombing or cartoon characters. */
  mural?: "none" | "portraits" | "stickers" | "cartoons";
  /** Spoiler, side skirts and a deeper bumper. */
  bodyKit?: boolean;
  rims?: "steel" | "chrome";
  whitewalls?: boolean;
  /** Roof speaker stack. */
  sound?: boolean;
  /** LED light bars across the roof. */
  lightBars?: boolean;
  /** LED visor with emoji faces along the top of the windscreen. */
  emojiVisor?: boolean;
  /** Second line painted on the side, a slogan or route. */
  tagline?: string;
  /** A full showroom wrap painted over the whole body in place of the pattern and murals. */
  wrap?: ShowroomWrap;
  /** Text lit across the top of the windscreen. Defaults to the side name. */
  visorText?: string;
}

/** The six showroom skins from the Matatu Skins design. */
export type ShowroomWrap = "kenyan-royal" | "lion-pride" | "kenya-flag" | "safari-vibes" | "benga" | "mtaani";

/**
 * How much a matatu gets at each rarity:
 * standard = everyday matatus, rare = special paint and body designs,
 * epic = unique wraps, rims and sound systems, legendary = exclusive and highly detailed.
 */
export const RARITY_INFO = {
  standard: "Everyday matatus.",
  rare: "Special paint and body designs.",
  epic: "Unique wraps, rims and sound systems.",
  legendary: "Exclusive, highly detailed matatus.",
} as const;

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
      body: "van",
      mural: "none",
      rims: "steel",
      tagline: "Route 33 · Embakasi",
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
      body: "van",
      mural: "none",
      bodyKit: true,
      rims: "steel",
      tagline: "Rongai · Late route",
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
      body: "van",
      mural: "none",
      bodyKit: true,
      rims: "steel",
      tagline: "Mai Mahiu · Naivasha",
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
      body: "van",
      mural: "stickers",
      bodyKit: true,
      rims: "chrome",
      whitewalls: true,
      sound: true,
      tagline: "Shuka gang",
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
      body: "van",
      mural: "none",
      bodyKit: true,
      rims: "chrome",
      whitewalls: true,
      sound: true,
      tagline: "Mombasa Road",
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
      body: "bus",
      mural: "portraits",
      bodyKit: true,
      rims: "chrome",
      sound: true,
      lightBars: true,
      emojiVisor: true,
      tagline: "Kings of the CBD",
    },
  },
  {
    itemId: "livery-mtaa-mural",
    category: "liveries",
    name: "Mtaa Mural",
    description: "Electric teal wrap with hand-painted faces from the hood, a sticker-bombed rear window and whitewall chrome.",
    price: { currency: "kiboGems", amount: 90 },
    rarity: "epic",
    style: {
      base: "#14c8d4",
      accents: ["#ff3d9a", "#1b2a6b", "#ffffff"],
      glow: "#5ef2ff",
      pattern: "graffiti",
      sideText: "MTAA",
      body: "van",
      mural: "portraits",
      bodyKit: true,
      rims: "chrome",
      whitewalls: true,
      sound: true,
      tagline: "Tru gang · Eastlands",
    },
  },
  {
    itemId: "livery-purple-reign",
    category: "liveries",
    name: "Purple Reign",
    description: "A 33-seater in candy purple, wall-to-wall cartoon murals, roof light bars and an emoji LED visor. The whole stage turns to look.",
    price: { currency: "kiboGems", amount: 220 },
    rarity: "legendary",
    style: {
      base: "#8a1fd1",
      accents: ["#c8ff3a", "#ff6ad5", "#3ad7ff"],
      glow: "#c86bff",
      pattern: "graffiti",
      sideText: "PURPLE REIGN",
      body: "bus",
      mural: "cartoons",
      bodyKit: true,
      rims: "chrome",
      sound: true,
      lightBars: true,
      emojiVisor: true,
      tagline: "Umoja · Kencom · Rongai",
    },
  },
];

/**
 * Hatari's own matatu skins, from the Matatu Skins Showroom design. They are
 * kept apart from the Nganya Rush garage: they are not in the catalogue, can't
 * be bought in the shop, and are picked inside Hatari, where all of them are
 * free while the game runs on demo KSh. `price` is what they would cost later.
 */
export const HATARI_SKINS: CatalogItem[] = [
  {
    itemId: "livery-kenyan-royal",
    category: "liveries",
    name: "Kenyan Royal",
    description: "Wall-to-wall neon splash art, big KENYA lettering and savannah wildlife, with roof light bars and a speaker stack.",
    price: { currency: "kiboGems", amount: 200 },
    rarity: "legendary",
    style: {
      base: "#ffcc00",
      accents: ["#ffe600", "#ff2fb3", "#22d3ff"],
      glow: "#ff2fb3",
      pattern: "graffiti",
      sideText: "KENYA",
      body: "van",
      wrap: "kenyan-royal",
      visorText: "Uwanja",
      bodyKit: true,
      rims: "chrome",
      sound: true,
      lightBars: true,
    },
  },
  {
    itemId: "livery-lion-pride",
    category: "liveries",
    name: "Lion Pride",
    description: "Gloss black with neon green slashes and a golden lion roaring down the side.",
    price: { currency: "kiboGems", amount: 80 },
    rarity: "epic",
    style: {
      base: "#0b0d0b",
      accents: ["#39ff14", "#f5a623", "#b6ff00"],
      glow: "#39ff14",
      pattern: "graffiti",
      sideText: "SIMBA",
      body: "van",
      wrap: "lion-pride",
      visorText: "Uwanja",
      bodyKit: true,
      rims: "chrome",
      sound: true,
    },
  },
  {
    itemId: "livery-kenya-flag",
    category: "liveries",
    name: "Kenya Flag",
    description: "Red, black, white and green sweeping down the body, with the shield and spears at the centre.",
    price: { currency: "shillings", amount: 1600 },
    rarity: "rare",
    style: {
      base: "#c8102e",
      accents: ["#0a0a0a", "#ffffff", "#1a7f37"],
      glow: "#ff3d57",
      pattern: "graffiti",
      sideText: "HARAMBEE",
      body: "van",
      wrap: "kenya-flag",
      visorText: "Uwanja",
      bodyKit: true,
      rims: "steel",
    },
  },
  {
    itemId: "livery-safari-vibes",
    category: "liveries",
    name: "Safari Vibes",
    description: "Sunset orange with elephants, giraffes and acacias marching along the side.",
    price: { currency: "shillings", amount: 400 },
    rarity: "standard",
    style: {
      base: "#ff8a00",
      accents: ["#111111", "#ffd166", "#7a2e12"],
      glow: "#ffb000",
      pattern: "waves",
      sideText: "SAFARI",
      body: "van",
      wrap: "safari-vibes",
      visorText: "Uwanja",
      rims: "steel",
    },
  },
  {
    itemId: "livery-benga-express",
    category: "liveries",
    name: "Benga Express",
    description: "Purple-to-blue blend with dancers, music swirls and gold Benga lettering. Chrome rims and a roof sound system.",
    price: { currency: "kiboGems", amount: 85 },
    rarity: "epic",
    style: {
      base: "#4a1fd1",
      accents: ["#ffe600", "#ff2fb3", "#22d3ff"],
      glow: "#7b5cff",
      pattern: "graffiti",
      sideText: "Benga",
      body: "van",
      wrap: "benga",
      visorText: "Uwanja",
      bodyKit: true,
      rims: "chrome",
      sound: true,
    },
  },
  {
    itemId: "livery-mtaani-style",
    category: "liveries",
    name: "Mtaani Style",
    description: "Clean white with red and green street graffiti and MTAANI in bold tags.",
    price: { currency: "shillings", amount: 1800 },
    rarity: "rare",
    style: {
      base: "#f4f4f4",
      accents: ["#e11d2a", "#16a34a", "#ffe600"],
      glow: "#22ff88",
      pattern: "graffiti",
      sideText: "MTAANI",
      body: "van",
      wrap: "mtaani",
      visorText: "Uwanja",
      bodyKit: true,
      rims: "steel",
    },
  },
];

/** Hatari's skins, in the order of the Matatu Skins design. */
export const HATARI_SKIN_IDS = HATARI_SKINS.map((i) => i.itemId);
/** @deprecated Use HATARI_SKIN_IDS. */
export const SHOWROOM_LIVERY_IDS = HATARI_SKIN_IDS;
export const DEFAULT_HATARI_SKIN_ID = "livery-kenyan-royal";

export function getHatariSkin(itemId: string): CatalogItem | undefined {
  return HATARI_SKINS.find((i) => i.itemId === itemId);
}

/** A Nganya Rush item from the shop catalogue. Hatari skins are not in it. */
export function getCatalogItem(itemId: string): CatalogItem | undefined {
  return CATALOG.find((i) => i.itemId === itemId);
}

/** The look of any matatu, Nganya Rush livery or Hatari skin. */
export function liveryStyle(itemId: string | undefined): LiveryStyle {
  const id = itemId ?? DEFAULT_LIVERY_ID;
  return (getCatalogItem(id) ?? getHatariSkin(id) ?? CATALOG[0]!).style;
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
