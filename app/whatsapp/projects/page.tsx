"use client";

// The WhatsApp processor's project list (table wa_projects, see 011): project → sector, with the other
// spellings brokers use. The processor reads it at the start of each run.

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import AuthGate, { useIsAdmin } from "@/components/AuthGate";
import { ProjectDraft, cleanSector, toProjectRow } from "@/lib/waProjects";

type Proj = { id: string; project: string; aliases: string[]; sector: string; block: string };
type Draft = ProjectDraft;

const toDraft = (p: Proj): Draft => ({ project: p.project, aliases: p.aliases.join("; "), sector: p.sector, block: p.block });
const blank: Draft = { project: "", aliases: "", sector: "", block: "" };
const toRow = toProjectRow;

export default function ProjectsPage() {
  return <AuthGate><AdminOnly /></AuthGate>;
}

function AdminOnly() {
  return useIsAdmin() ? <Projects /> : <main><p className="muted">Projects are for admins only.</p></main>;
}

function Projects() {
  const [rows, setRows] = useState<Proj[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [add, setAdd] = useState<Draft>(blank);
  const [sectors, setSectors] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");

  const load = async () => {
    const { data, error } = await supabase.from("wa_projects").select("id,project,aliases,sector,block")
      .order("project").order("block").limit(5000);
    if (error) { setMsg(error.message); return; }
    setRows((data ?? []) as Proj[]);
    setDrafts({});
  };
  useEffect(() => {
    // From the WhatsApp page's "Unknown projects": /whatsapp/projects?add=Bhumika fills in the Add row.
    const add = new URLSearchParams(window.location.search).get("add");
    if (add) setAdd({ ...blank, project: add });
    load();
    supabase.from("sectors").select("name").then(({ data }) => setSectors((data ?? []).map((d) => d.name)));
  }, []);

  const sectorNote = (s: string) => {
    const c = cleanSector(s);
    if (!c || /^other\b/i.test(c) || !sectors.length) return "";
    return sectors.some((k) => k.toLowerCase() === c.toLowerCase()) ? "" : `"${c}" isn't in the sectors list`;
  };

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) => [r.project, r.sector, r.block, ...r.aliases].some((x) => x.toLowerCase().includes(s)));
  }, [rows, q]);

  const save = async (p: Proj) => {
    const d = drafts[p.id];
    if (!d) return;
    const row = toRow(d);
    if (!row.project || !row.sector) { setMsg("A project needs a name and a sector."); return; }
    const { error } = await supabase.from("wa_projects").update(row).eq("id", p.id);
    if (error) { setMsg(`Save failed: ${error.code === "23505" ? "that project and block already exist" : error.message}`); return; }
    setMsg(`Saved ${row.project}.`);
    setRows((rs) => rs.map((r) => (r.id === p.id ? { ...r, ...row } : r)));
    setDrafts(({ [p.id]: _, ...rest }) => rest);
  };

  const remove = async (p: Proj) => {
    if (!confirm(`Delete ${p.project}${p.block ? ` (block ${p.block})` : ""}?`)) return;
    const { error } = await supabase.from("wa_projects").delete().eq("id", p.id);
    if (error) { setMsg(`Delete failed: ${error.message}`); return; }
    setMsg(`Deleted ${p.project}.`);
    setRows((rs) => rs.filter((r) => r.id !== p.id));
  };

  const create = async () => {
    const row = toRow(add);
    if (!row.project || !row.sector) { setMsg("A project needs a name and a sector."); return; }
    const { error } = await supabase.from("wa_projects").insert(row);
    if (error) { setMsg(`Add failed: ${error.code === "23505" ? "that project and block already exist" : error.message}`); return; }
    setMsg(`Added ${row.project}. The processor uses it from its next run.`);
    setAdd(blank);
    load();
  };

  const edit = (p: Proj, k: keyof Draft, v: string) =>
    setDrafts((ds) => ({ ...ds, [p.id]: { ...(ds[p.id] ?? toDraft(p)), [k]: v } }));

  const cells = (d: Draft, on: (k: keyof Draft, v: string) => void) => (
    <>
      <td><input value={d.project} placeholder="Project" onChange={(e) => on("project", e.target.value)} /></td>
      <td><input value={d.aliases} placeholder="Other spellings; separated by ;" onChange={(e) => on("aliases", e.target.value)} /></td>
      <td className={sectorNote(d.sector) ? "err" : ""} title={sectorNote(d.sector)}>
        <input value={d.sector} placeholder="81 / Other: Prithla Sector 6" onChange={(e) => on("sector", e.target.value)} />
      </td>
      <td><input value={d.block} placeholder="(blank)" onChange={(e) => on("block", e.target.value)} /></td>
    </>
  );

  return (
    <main>
      <h1>WhatsApp processor: projects</h1>
      <div className="muted">
        Project or society → sector. The processor fills a listing's sector from here when the post doesn't give one.
        A project spread over several sectors gets one row per block. Changes apply from the processor's next run.
      </div>

      <div className="bar">
        <input className="search" placeholder="Search name, spelling, sector" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="muted">{shown.length} of {rows.length}</span>
        {msg && <span>{msg}</span>}
      </div>

      <div className="grid-wrap">
        <table>
          <thead>
            <tr><th>Project</th><th>Other spellings</th><th>Sector</th><th>Block</th><th></th></tr>
          </thead>
          <tbody>
            <tr>
              {cells(add, (k, v) => setAdd((a) => ({ ...a, [k]: v })))}
              <td><button className="primary" onClick={create}>Add</button></td>
            </tr>
            {shown.map((p) => {
              const d = drafts[p.id];
              return (
                <tr key={p.id}>
                  {cells(d ?? toDraft(p), (k, v) => edit(p, k, v))}
                  <td>
                    {d && <button className="primary" onClick={() => save(p)}>Save</button>}{" "}
                    {d && <button onClick={() => setDrafts(({ [p.id]: _, ...rest }) => rest)}>Cancel</button>}{" "}
                    {!d && <button onClick={() => remove(p)}>Delete</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
