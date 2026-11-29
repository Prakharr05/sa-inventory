import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { checkedCols, isWhatsappHeader, splitChecks, uncheck, withChecks } from "../lib/rowChecks";
import RowPanel from "../components/RowPanel";
import { COLUMNS, emptyRow } from "../lib/validate";

describe("processor checks in Bulk add", () => {
  it("moves [check: …] out of the notes into cells", () => {
    const r = splitChecks("[check: sector, price, split]; possible duplicate G4 (2 posts); Registry case", "properties");
    expect(r.notes).toBe("possible duplicate G4 (2 posts); Registry case");
    expect(r.cols).toEqual(["sector", "price"]);
    expect(r.other[0]).toMatch(/split into several rows/);
    expect(splitChecks("[check: phone]", "properties")).toEqual({ notes: "", cols: ["owner_phone"], other: [] });
    expect(splitChecks("[check: sector, wants]; Bptp Resort", "leads").cols).toEqual(["sectors", "wants"]);
    expect(splitChecks("Corner; park facing", "properties").notes).toBe("Corner; park facing");
  });
  it("editing a tinted cell clears it", () => {
    const r = withChecks({ ...emptyRow(), notes: "[check: sector, price_text]; corner" }, "properties");
    expect(r.notes).toBe("corner");
    expect([...checkedCols(r)]).toEqual(["sector", "price"]);
    expect([...checkedCols(uncheck(r, "sector"))]).toEqual(["price"]);
  });
  it("knows the processor's WhatsApp column", () => {
    expect(isWhatsappHeader("whatsapp_text")).toBe(true);
    expect(isWhatsappHeader("notes")).toBe(false);
  });
  it("renders the row panel", () => {
    const row = { ...emptyRow(), property_type: "plot", sector: "", notes: "Registry case" };
    const html = renderToStaticMarkup(
      <RowPanel index={4} total={20} columns={COLUMNS} row={row} errors={{ sector: "Required" }}
        checks={new Set(["price"])} other="a pair (joda) plot" whatsapp={"DISTRICT 2\nSIZE - 166 sq yd"}
        status={<span>✕ 1 error(s)</span>} onChange={() => {}} onPrev={() => {}} onNext={() => {}}
        onRemove={() => {}} onClose={() => {}} />);
    expect(html).toContain("Row 5 of 20");
    expect(html).toContain("SIZE - 166 sq yd");
    expect(html).toContain("Please check: Price; also a pair (joda) plot");
    expect(html).toContain("Required");
    expect(html).toContain("<textarea");
  });
});
