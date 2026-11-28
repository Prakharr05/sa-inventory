// The WhatsApp processor's project list (table wa_projects): helpers for the Projects page.

export type ProjectDraft = { project: string; aliases: string; sector: string; block: string };

// "81", "sec 81", "Sector-81" → "Sector 81"; "Other: Prithla Sector 6" and named areas stay as typed.
export function cleanSector(s: string): string {
  const t = s.trim().replace(/\s+/g, " ");
  const m = t.match(/^(?:sector|sec|s)?[\s\-.]*(\d{1,3})$/i);
  return m ? `Sector ${parseInt(m[1], 10)}` : t;
}

// What the form holds → the row saved: spellings split on ; (duplicates dropped), block in capitals.
export function toProjectRow(d: ProjectDraft) {
  return {
    project: d.project.trim().replace(/\s+/g, " "),
    aliases: [...new Set(d.aliases.split(/[;\n]/).map((a) => a.trim()).filter(Boolean))],
    sector: cleanSector(d.sector),
    block: d.block.trim().toUpperCase(),
  };
}
