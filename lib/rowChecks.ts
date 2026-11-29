// The WhatsApp processor writes "[check: sector, price]" into a row's notes for the fields it's unsure of, and
// "whatsapp_text" with the broker's own lines. Bulk add tints those cells instead of showing the brackets, keeps
// the notes clean (the brackets are never saved), and shows the broker's lines in the row panel.

export type Kind = "properties" | "leads";
// Kept on each grid row next to its columns; never validated or saved.
export type RowExtras = { _checks?: string; _other?: string; _whatsapp?: string };

const FIELD_TO_COLUMN: Record<Kind, Record<string, string>> = {
  properties: {
    property_type: "property_type", type: "property_type", listing_type: "listing_type",
    sector: "sector", sector_raw: "sector", project: "sector", block: "sector",
    size: "size_sqyd", size_value: "size_sqyd", size_unit: "size_sqyd", size_sqyd: "size_sqyd",
    bhk: "bhk", floor: "floor", facing: "facing", park_facing: "park_facing",
    price: "price", price_text: "price", price_basis: "price", status: "status",
    phone: "owner_phone", owner_phone: "owner_phone", owner_name: "owner_name", name: "owner_name",
    noc: "noc", exclusive: "exclusive", notes: "notes",
  },
  leads: {
    name: "name", contact_name: "name", phone: "phone", wants: "wants", listing_type: "wants",
    property_types: "property_types", property_type: "property_types",
    sector: "sectors", sectors: "sectors", sector_raw: "sectors",
    size: "size_min", size_min: "size_min", size_max: "size_max", size_unit: "size_unit",
    budget: "budget_max", budget_min: "budget_min", budget_max: "budget_max", price: "budget_max", notes: "notes",
  },
};

// Checks that aren't one cell, in words for the row panel.
const WORDS: Record<string, string> = {
  split: "one post was split into several rows: check this is a separate property",
  pair: "a pair (joda) plot", distinct_unit: "may be a separate unit", "distinct unit": "may be a separate unit",
  unit_no: "the unit number", furnishing: "furnishing", kind: "listing or requirement",
};

export function isWhatsappHeader(h: string): boolean {
  return h.toLowerCase().replace(/[^a-z]/g, "") === "whatsapptext";
}

// "[check: sector, price]; Registry case; corner" → notes "Registry case; corner", cells sector + price.
export function splitChecks(notes: string, kind: Kind): { notes: string; cols: string[]; other: string[] } {
  const cols = new Set<string>(), other: string[] = [];
  const rest = (notes ?? "").replace(/\[check:\s*([^\]]*)\]\s*;?\s*/gi, (_, list: string) => {
    for (const f of list.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean)) {
      const col = FIELD_TO_COLUMN[kind][f];
      if (col) cols.add(col);
      else other.push(WORDS[f] ?? f.replace(/_/g, " "));
    }
    return "";
  });
  return { notes: rest.replace(/^[\s;]+|[\s;]+$/g, ""), cols: [...cols], other };
}

// Apply to a freshly loaded row (any object with a notes field).
export function withChecks<R extends { notes: string } & RowExtras>(r: R, kind: Kind): R {
  const { notes, cols, other } = splitChecks(r.notes, kind);
  return { ...r, notes, _checks: cols.join(","), _other: other.join("; ") };
}

export const checkedCols = (r: RowExtras): Set<string> => new Set((r._checks ?? "").split(",").filter(Boolean));

// Editing a tinted cell counts as checking it.
export function uncheck<R extends RowExtras>(r: R, col: string): R {
  if (!r._checks) return r;
  return { ...r, _checks: r._checks.split(",").filter((c) => c && c !== col).join(",") };
}
