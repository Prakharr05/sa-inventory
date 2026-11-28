import { describe, expect, it } from "vitest";
import { cleanSector, toProjectRow } from "../lib/waProjects";

describe("projects page", () => {
  it("cleans sectors", () => {
    expect(["81", "sec 81", "Sector-81", " sector 081 "].map(cleanSector)).toEqual(Array(4).fill("Sector 81"));
    expect(cleanSector("Other: Prithla  Sector 6")).toBe("Other: Prithla Sector 6");
    expect(cleanSector("NIT")).toBe("NIT");
  });
  it("splits spellings and capitalises the block", () => {
    expect(toProjectRow({ project: " Bhumika ", aliases: "Bhumika 114; ;Bhumika 114;Bhoomika", sector: "114", block: " r " }))
      .toEqual({ project: "Bhumika", aliases: ["Bhumika 114", "Bhoomika"], sector: "Sector 114", block: "R" });
  });
});
