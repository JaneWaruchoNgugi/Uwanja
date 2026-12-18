import { describe, expect, it } from "vitest";
import { CATALOG, DEFAULT_LIVERY_ID, GEM_PACKS, getCatalogItem, isValidIdempotencyKey, totalGems, txIds } from "./index";

describe("catalogue", () => {
  it("has unique ids and a free default livery", () => {
    const ids = CATALOG.map((i) => i.itemId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(getCatalogItem(DEFAULT_LIVERY_ID)?.price).toBeNull();
  });
  it("prices every non-default item positively", () => {
    for (const item of CATALOG.filter((i) => i.itemId !== DEFAULT_LIVERY_ID)) {
      expect(item.price?.amount).toBeGreaterThan(0);
    }
  });
});

describe("gem packs", () => {
  it("never gives fewer gems per shilling for bigger packs", () => {
    const rates = GEM_PACKS.map((p) => totalGems(p) / p.priceKes);
    for (let i = 1; i < rates.length; i++) expect(rates[i]!).toBeGreaterThanOrEqual(rates[i - 1]!);
  });
});

describe("idempotency", () => {
  it("builds deterministic transaction ids", () => {
    expect(txIds.purchase("u1", "k_12345678")).toBe(txIds.purchase("u1", "k_12345678"));
    expect(txIds.runReward("s1")).toBe("run_s1");
  });
  it("rejects unsafe keys", () => {
    expect(isValidIdempotencyKey("abc")).toBe(false);
    expect(isValidIdempotencyKey("../../etc/passwd")).toBe(false);
    expect(isValidIdempotencyKey("a1b2c3d4-e5f6")).toBe(true);
  });
});

describe("Hatari skins", () => {
  it("are kept out of the Nganya Rush catalogue, each with a wrap and a windscreen name", async () => {
    const { HATARI_SKIN_IDS, getHatariSkin, liveryStyle, DEFAULT_HATARI_SKIN_ID } = await import("./index");
    expect(HATARI_SKIN_IDS).toHaveLength(6);
    expect(HATARI_SKIN_IDS).toContain(DEFAULT_HATARI_SKIN_ID);
    for (const id of HATARI_SKIN_IDS) {
      expect(getCatalogItem(id)).toBeUndefined();
      const item = getHatariSkin(id);
      expect(item?.style.wrap).toBeTruthy();
      expect(item?.style.visorText).toBe("Uwanja");
      expect(liveryStyle(id)).toBe(item?.style);
    }
  });
});
