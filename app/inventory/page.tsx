"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import AuthGate, { useIsAdmin } from "@/components/AuthGate";
import NotesPopup from "@/components/NotesPopup";
import { formatINR, parsePrice, parseSize, sizeUnit, unitLabel, formatSize, nocApplies, NOC_TYPES } from "@/lib/normalize";

const TYPES = ["plot", "builder_floor", "kothi", "flat", "shop", "office", "land", "other"];
const STATUSES = ["available", "token", "sold", "withdrawn"];
const STALE_DAYS = 30;
const PAGE = 200;

type Row = {
  id: string; property_type: string; listing_type: string; sector: string; size_sqyd: number | null; bhk: string | null;
  floor: string | null; facing: string | null; park_facing: boolean; price_inr: number | null;
  status: string; source: string; exclusive: boolean; notes: string | null; is_public: boolean; entry_method: string; noc: string | null;
  last_verified_at: string; owner: { name: string | null; phone: string | null } | null;
};

type Filters = {
  q: string; sector: string; type: string; listing: string; status: string;
  minPrice: string; maxPrice: string; minSize: string; maxSize: string; staleOnly: boolean; entry: string; noc: string;
  bhk: string; week: boolean;
};
const EMPTY: Filters = { q: "", sector: "", type: "", listing: "", status: "available",
  minPrice: "", maxPrice: "", minSize: "", maxSize: "", staleOnly: false, entry: "", noc: "", bhk: "", week: false };

const label = (s: string) => s.replace(/_/g, " ");

// "₹1.71 L / sq yd": for sale plots, floors and kothis with a price and a size.
function perSqyd(r: Row): string | null {
  if (r.listing_type !== "sale" || !r.price_inr || !r.size_sqyd || sizeUnit(r.property_type) !== "sqyd") return null;
  return `${formatINR(Math.round(r.price_inr / r.size_sqyd))} / sq yd`;
}

// WhatsApp chat with the owner, starting with "Hi, is your 350 sq yd plot in Sector 85 still available?"
function whatsappLink(r: Row): string {
  const first = (r.owner?.name ?? "").split(/[\s(]/)[0];
  const what = [formatSize(r.size_sqyd, r.property_type, r.bhk), label(r.property_type)].filter(Boolean).join(" ");
  const text = `Hi${first ? ` ${first}` : ""}, is your ${what} in ${r.sector} still available? — Sharma Associates`;
  return `https://wa.me/91${r.owner?.phone}?text=${encodeURIComponent(text)}`;
}
const daysAgo = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
// Budget fields accept "1.5 cr", "90 L", "@110" or plain rupees.
const budget = (s: string) => (s.trim() ? parsePrice(s, null, "rent").value : null);

export default function InventoryPage() {
  return <AuthGate><Inventory /></AuthGate>;
}

function Inventory() {
  const isAdmin = useIsAdmin();
  const [f, setF] = useState<Filters>(EMPTY);
  const [rows, setRows] = useState<Row[]>([]);
  const [count, setCount] = useState(0);
  const [sectors, setSectors] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("sector");
    if (s) setF((x) => ({ ...x, sector: s }));
    supabase.from("sectors").select("name").then(({ data }) =>
      setSectors((data ?? []).map((d) => d.name).sort((a, b) => a.localeCompare(b, "en", { numeric: true }))));
  }, []);

  const load = useCallback(async (filters: Filters) => {
    setLoading(true);
    let q = supabase.from("properties")
      .select("*, owner:contacts(name,phone)", { count: "exact" })
      .order("updated_at", { ascending: false })
      .range(0, PAGE - 1);
    if (filters.sector) q = q.eq("sector", filters.sector);
    if (filters.type) q = q.eq("property_type", filters.type);
    if (filters.listing) q = q.eq("listing_type", filters.listing);
    if (filters.status) q = q.eq("status", filters.status);
    const minP = budget(filters.minPrice), maxP = budget(filters.maxPrice);
    if (minP) q = q.gte("price_inr", minP);
    if (maxP) q = q.lte("price_inr", maxP);
    // Size filter is in sq ft when the type filter is a sq-ft type (flat), else sq yd.
    const su = sizeUnit(filters.type);
    const minS = filters.minSize ? parseSize(filters.minSize, su).value : null;
    const maxS = filters.maxSize ? parseSize(filters.maxSize, su).value : null;
    if (minS) q = q.gte("size_sqyd", minS);
    if (maxS) q = q.lte("size_sqyd", maxS);
    // "3" matches 3 and 3+1, 3+2…
    if (filters.bhk) q = q.or(`bhk.eq.${filters.bhk},bhk.like.${filters.bhk}+*`);
    if (filters.entry) q = q.eq("entry_method", filters.entry);
    // NOC only applies to plots for sale, so a NOC filter limits results to those.
    if (filters.noc) q = q.eq("listing_type", "sale").in("property_type", NOC_TYPES);
    if (filters.noc === "unknown") q = q.is("noc", null);
    else if (filters.noc) q = q.eq("noc", filters.noc);
    if (filters.staleOnly) q = q.lt("last_verified_at", new Date(Date.now() - STALE_DAYS * 864e5).toISOString());
    if (filters.q.trim()) q = q.ilike("notes", `%${filters.q.trim()}%`);
    if (filters.week) q = q.gte("created_at", new Date(Date.now() - 7 * 864e5).toISOString());
    const { data, count, error } = await q;
    setLoading(false);
    if (error) { setMsg(error.message); return; }
    setRows((data ?? []) as Row[]); setCount(count ?? 0); setMsg("");
  }, []);

  // Reload shortly after filters stop changing.
  useEffect(() => { const t = setTimeout(() => load(f), 300); return () => clearTimeout(t); }, [f, load]);

  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((x) => ({ ...x, [k]: v }));

  // Phones: the filter panel, the number of filters in use (shown on its button), and the quick chips.
  const [sheet, setSheet] = useState(false);
  const active = (Object.keys(EMPTY) as (keyof Filters)[]).filter((k) => f[k] !== EMPTY[k]).length;
  const chip = (text: string, on: boolean, click: () => void) =>
    <button key={text} className={`chip ${on ? "on" : ""}`} onClick={click}>{text}</button>;

  // Notes pop-up: the property whose notes are open.
  const [notesFor, setNotesFor] = useState<Row | null>(null);
  const saveNotes = async (r: Row, notes: string): Promise<string | null> => {
    const { data, error } = await supabase.from("properties").update({ notes: notes || null }).eq("id", r.id).select("id");
    if (error) return `Save failed: ${error.message}`;
    if (!data?.length) return "You can't edit this property's notes";
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, notes: notes || null } : x)));
    return null;
  };

  const update = async (id: string, patch: Partial<Row>) => {
    const { error } = await supabase.from("properties").update(patch).eq("id", id);
    if (error) { setMsg(`Save failed: ${error.message}`); return; }
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const savePrice = (r: Row, input: string) => {
    if (!input.trim() || input === String(r.price_inr)) return;
    const p = parsePrice(input, r.size_sqyd, r.listing_type);
    if (p.error || !p.value) { setMsg(`Price: ${p.error}`); return; }
    update(r.id, { price_inr: p.value, last_verified_at: new Date().toISOString() });
  };

  const filterControls = (
    <>
      <select value={f.sector} onChange={(e) => set("sector", e.target.value)}>
        <option value="">All sectors</option>
        {sectors.map((s) => <option key={s}>{s}</option>)}
      </select>
      <select value={f.type} onChange={(e) => set("type", e.target.value)}>
        <option value="">All types</option>
        {TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}
      </select>
      <select value={f.bhk} onChange={(e) => set("bhk", e.target.value)}>
        <option value="">Any BHK</option>
        {["1", "2", "3", "4", "5"].map((n) => <option key={n} value={n}>{n} BHK</option>)}
      </select>
      <select value={f.listing} onChange={(e) => set("listing", e.target.value)}>
        <option value="">Sale + rent</option><option value="sale">Sale</option><option value="rent">Rent</option>
      </select>
      <select value={f.status} onChange={(e) => set("status", e.target.value)}>
        <option value="">Any status</option>
        {STATUSES.map((s) => <option key={s}>{s}</option>)}
      </select>
      <input placeholder="Min price (90 L)" value={f.minPrice} onChange={(e) => set("minPrice", e.target.value)} />
      <input placeholder="Max price (1.5 cr)" value={f.maxPrice} onChange={(e) => set("maxPrice", e.target.value)} />
      <input placeholder={`Min ${unitLabel(sizeUnit(f.type))}`} inputMode="numeric" value={f.minSize} onChange={(e) => set("minSize", e.target.value)} />
      <input placeholder={`Max ${unitLabel(sizeUnit(f.type))}`} inputMode="numeric" value={f.maxSize} onChange={(e) => set("maxSize", e.target.value)} />
      <select value={f.noc} onChange={(e) => set("noc", e.target.value)}>
        <option value="">NOC: any</option>
        <option value="yes">NOC: yes</option>
        <option value="applied">NOC: applied</option>
        <option value="no">NOC: no</option>
        <option value="unknown">NOC: not sure</option>
      </select>
      <select value={f.entry} onChange={(e) => set("entry", e.target.value)}>
        <option value="">Manual + bulk</option>
        <option value="manual">Manual only</option>
        <option value="bulk">Bulk only</option>
      </select>
      <input placeholder="Search notes" value={f.q} onChange={(e) => set("q", e.target.value)} />
      <label><input type="checkbox" checked={f.staleOnly} onChange={(e) => set("staleOnly", e.target.checked)} /> Needs re-check</label>
      <label className="week phone-only"><input type="checkbox" checked={f.week} onChange={(e) => set("week", e.target.checked)} /> Added this week</label>
      <button className="desk-only" onClick={() => setF(EMPTY)}>Reset</button>
    </>
  );

  return (
    <main>
      <h1>Inventory</h1>
      <div className="muted">{loading ? "Loading…" : `${count} matching${count > PAGE ? ` (showing ${PAGE})` : ""}`}</div>

      <div className="filters desk-only">
        {filterControls}
      </div>

      {/* Phones: search, a Filters button (all of the above, in a panel), and quick chips. */}
      <div className="phone-only">
        <div className="ph-search">
          <input placeholder="Search notes…" value={f.q} onChange={(e) => set("q", e.target.value)} />
          <button onClick={() => setSheet(true)}>⚙ Filters{active > 0 && <span className="badge">{active}</span>}</button>
        </div>
        <div className="ph-chips">
          {chip("All", !f.type && !f.maxPrice && !f.week, () => setF((x) => ({ ...x, type: "", maxPrice: "", week: false })))}
          {chip("Plots", f.type === "plot", () => set("type", f.type === "plot" ? "" : "plot"))}
          {chip("Floors", f.type === "builder_floor", () => set("type", f.type === "builder_floor" ? "" : "builder_floor"))}
          {chip("Flats", f.type === "flat", () => set("type", f.type === "flat" ? "" : "flat"))}
          {chip("Under ₹3 Cr", f.maxPrice === "3 cr", () => set("maxPrice", f.maxPrice === "3 cr" ? "" : "3 cr"))}
          {chip("This week", f.week, () => set("week", !f.week))}
        </div>
      </div>
      {sheet && (
        <div className="sheet-back" onMouseDown={(e) => { if (e.target === e.currentTarget) setSheet(false); }}>
          <div className="sheet">
            <div className="grab" />
            <div className="sheet-head"><strong>Filters</strong><button onClick={() => setF(EMPTY)}>Reset</button></div>
            <div className="filters sheet-filters">
        {filterControls}
            </div>
            <div className="sheet-foot">
              <button onClick={() => setSheet(false)}>Close</button>
              <button className="primary" onClick={() => setSheet(false)}>{loading ? "Loading…" : `Show ${count} ${count === 1 ? "property" : "properties"}`}</button>
            </div>
          </div>
        </div>
      )}
      {msg && <div className="bad">{msg}</div>}

      <div className="grid-wrap desk-only">
        <table>
          <thead>
            <tr>
              <th>Sector</th><th>Type</th><th>Size</th><th>Floor / facing</th><th>Price</th>
              <th>Status</th><th>Owner</th><th>Notes</th><th>Website</th><th>Verified</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const age = daysAgo(r.last_verified_at);
              const stale = age > STALE_DAYS;
              return (
                <tr key={r.id} className={stale ? "stale" : ""}>
                  <td className="c"><a href={`/inventory/property?id=${r.id}`}>{r.sector}</a></td>
                  <td className="c">
                    {label(r.property_type)}{r.listing_type === "rent" && <span className="pill"> rent</span>}
                    {r.exclusive && <span className="pill"> excl.</span>}
                    {nocApplies(r.property_type, r.listing_type) && r.noc === "yes" && <span className="pill ok-pill"> NOC</span>}
                    {nocApplies(r.property_type, r.listing_type) && r.noc === "applied" && <span className="pill warn"> NOC applied</span>}
                    {nocApplies(r.property_type, r.listing_type) && r.noc === "no" && <span className="pill"> no NOC</span>}
                    {r.entry_method === "bulk" && <span className="pill" title="Added via bulk import"> bulk</span>}
                  </td>
                  <td className="c">{formatSize(r.size_sqyd, r.property_type, r.bhk)}</td>
                  <td className="c">
                    {[r.floor, r.facing && label(r.facing), r.park_facing && "park"].filter(Boolean).join(" · ") || "—"}
                  </td>
                  <td className="c">
                    <input className="cell-input" defaultValue={r.price_inr == null ? "" : formatINR(r.price_inr)} key={r.price_inr ?? "none"}
                      placeholder="add price"
                      title="Edit: 1.2 cr / 95 L / @120"
                      onFocus={(e) => e.target.select()}
                      onBlur={(e) => e.target.value !== (r.price_inr == null ? "" : formatINR(r.price_inr)) && savePrice(r, e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
                  </td>
                  <td className="c">
                    <select className={`status s-${r.status}`} value={r.status} onChange={(e) => update(r.id, { status: e.target.value })}>
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="c">
                    {r.owner?.name ?? "—"}{" "}
                    {r.owner?.phone && <a href={`tel:+91${r.owner.phone}`}>{r.owner.phone}</a>}
                    {r.source === "co_broker" && <span className="pill"> broker</span>}
                  </td>
                  <td className="c notes-td">
                    <button className="notes-cell" title="Open notes" onClick={() => setNotesFor(r)}>
                      {r.notes || <span className="muted">+ note</span>}
                    </button>
                  </td>
                  <td className="c">
                    <input type="checkbox" checked={r.is_public} disabled={!isAdmin}
                      title={isAdmin ? "Show on website" : "Only admins can publish"}
                      onChange={(e) => update(r.id, { is_public: e.target.checked })} />
                  </td>
                  <td className="c">
                    <span className={stale ? "pill warn" : "pill"}>{age === 0 ? "today" : `${age}d ago`}</span>{" "}
                    <button onClick={() => update(r.id, { last_verified_at: new Date().toISOString() })}>✓</button>
                  </td>
                </tr>
              );
            })}
            {!rows.length && !loading && <tr><td className="c muted" colSpan={10}>No properties match.</td></tr>}
          </tbody>
        </table>
      </div>

      {/* Phones: one card per property (PCs get the table above). */}
      <div className="pcards phone-only">
        {rows.map((r) => {
          const age = daysAgo(r.last_verified_at);
          const stale = age > STALE_DAYS;
          const rate = perSqyd(r);
          const wa = r.owner?.phone ? whatsappLink(r) : null;
          return (
            <div key={r.id} className={`pcard ${stale ? "stale" : ""}`}>
              <div className="pc-top">
                <div>
                  <a className="pc-title" href={`/inventory/property?id=${r.id}`}>{r.sector}</a>
                  <div className="pc-type">{label(r.property_type)} · {r.listing_type === "rent" ? "Rent" : "Sale"}</div>
                </div>
                <div className="pc-price-box">
                  <input className="pc-price" defaultValue={r.price_inr == null ? "" : formatINR(r.price_inr)} key={r.price_inr ?? "none"}
                    placeholder="add price" title="Tap to edit: 1.2 cr / 95 L / @120"
                    onFocus={(e) => e.target.select()}
                    onBlur={(e) => e.target.value !== (r.price_inr == null ? "" : formatINR(r.price_inr)) && savePrice(r, e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
                  {rate && <div className="pc-rate">{rate}</div>}
                  {r.listing_type === "rent" && r.price_inr != null && <div className="pc-rate">per month</div>}
                </div>
              </div>
              <div className="pc-meta">
                {[formatSize(r.size_sqyd, r.property_type, r.bhk), r.floor, r.facing && label(r.facing), r.park_facing && "park"].filter(Boolean).join(" · ")}
              </div>
              {(r.exclusive || r.listing_type === "rent" || r.entry_method === "bulk" || (nocApplies(r.property_type, r.listing_type) && r.noc)) && (
                <div className="pc-pills">
                  {r.exclusive && <span className="pill excl">Exclusive</span>}
                  {r.listing_type === "rent" && <span className="pill rent">rent</span>}
                  {nocApplies(r.property_type, r.listing_type) && r.noc === "yes" && <span className="pill ok-pill">NOC</span>}
                  {nocApplies(r.property_type, r.listing_type) && r.noc === "applied" && <span className="pill warn">NOC applied</span>}
                  {nocApplies(r.property_type, r.listing_type) && r.noc === "no" && <span className="pill">no NOC</span>}
                  {r.entry_method === "bulk" && <span className="pill">bulk</span>}
                </div>
              )}
              <div className="pc-owner">
                <span className="name">{r.owner?.name || r.owner?.phone || "No owner"}</span>
                {r.source === "co_broker" && <span className="pill">broker</span>}
                {r.owner?.phone && <a className="btn ic" href={`tel:+91${r.owner.phone}`}>📞 Call</a>}
                {wa && <a className="btn ic wa" href={wa} target="_blank" rel="noreferrer">WhatsApp</a>}
              </div>
              <button className="pc-notes" onClick={() => setNotesFor(r)}>{r.notes || <span className="muted">+ note</span>}</button>
              <div className="pc-foot">
                <select className={`status s-${r.status}`} value={r.status} onChange={(e) => update(r.id, { status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
                <span className="grow" />
                <span className={stale ? "pill warn" : "pill"}>{age === 0 ? "today" : `${age}d ago`}</span>
                <button onClick={() => update(r.id, { last_verified_at: new Date().toISOString() })} title="Still available: mark verified">✓</button>
                {isAdmin && (
                  <label className="pc-web"><input type="checkbox" checked={r.is_public}
                    onChange={(e) => update(r.id, { is_public: e.target.checked })} /> Web</label>
                )}
              </div>
            </div>
          );
        })}
        {!rows.length && !loading && <p className="muted">No properties match. <button onClick={() => setF(EMPTY)}>Reset filters</button></p>}
      </div>
      {notesFor && (
        <NotesPopup notes={notesFor.notes ?? ""} onClose={() => setNotesFor(null)} onSave={(n) => saveNotes(notesFor, n)}
          title={[notesFor.sector, label(notesFor.property_type), formatSize(notesFor.size_sqyd, notesFor.property_type, notesFor.bhk),
                  notesFor.owner?.name].filter(Boolean).join(" · ")} />
      )}
    </main>
  );
}
