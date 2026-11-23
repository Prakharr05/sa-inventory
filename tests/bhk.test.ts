import { describe, it, expect } from "vitest";
import * as N from "../lib/normalize";
import { validateRow, emptyRow, isLikelyDup, mapHeader } from "../lib/validate";

const SECTORS = ["Sector 86", "Sector 21"];
const flat = (p: Record<string, string>) =>
  validateRow({ ...emptyRow(), property_type: "flat", sector: "86", owner_phone: "9811012345", ...p }, SECTORS);

describe("BHK", () => {
  it("reads the ways brokers write it", () => {
    expect(["3", "3bhk", "3 BHK", "3+1", "3 + 1 bhk", "2+2 B.H.K", ""].map((x) => N.parseBhk(x).value))
      .toEqual(["3", "3", "3", "3+1", "3+1", "2+2", null]);
    expect(N.parseBhk("three").error).toBeTruthy();
    expect(N.parseBhk("0").error).toBeTruthy();
  });

  it("a flat needs a size or a BHK", () => {
    expect(flat({ bhk: "3+1", price: "1.35 cr" }).clean).toMatchObject({ size_sqyd: null, bhk: "3+1" });
    expect(flat({ bhk: "3", size_sqyd: "1576" }).clean).toMatchObject({ size_sqyd: 175.11, bhk: "3" });
    expect(flat({}).errors.size_sqyd).toBe("Size or BHK required");
  });

  it("other types still need a size", () => {
    const r = validateRow({ ...emptyRow(), property_type: "bf", sector: "21", bhk: "3", owner_phone: "9811012345" }, SECTORS);
    expect(r.errors.size_sqyd).toBe("Required");
  });

  it("formats size and BHK together", () => {
    expect(N.formatSize(175.11, "flat", "3")).toBe("3 BHK · 1576 sq ft");
    expect(N.formatSize(null, "flat", "3+1")).toBe("3+1 BHK");
    expect(N.formatSize(200, "plot")).toBe("200 sq yd");
  });

  it("duplicates: flats without size compare by BHK and floor", () => {
    const a = flat({ bhk: "3", floor: "GF", price: "1.35 cr" }).clean!;
    expect(isLikelyDup(a, { ...a })).toBe(true);
    expect(isLikelyDup(a, { ...a, bhk: "3+1" })).toBe(false);
    expect(isLikelyDup(a, { ...a, floor: "5th" })).toBe(false);
    expect(isLikelyDup(a, { ...a, floor: null })).toBe(true);
    expect(isLikelyDup(a, { ...a, size_sqyd: 175 })).toBe(false);       // one has a size, one doesn't
  });

  it("maps a BHK header", () => {
    expect(["bhk", "BHK", "Config"].map(mapHeader)).toEqual(["bhk", "bhk", "bhk"]);
  });
});
