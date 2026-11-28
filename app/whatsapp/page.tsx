"use client";

// Paste a WhatsApp chat; the worker on the office PC runs it (sa-inventory 012, wa-processor worker.py) and the
// results land in the Bulk add inbox, with the review report here.

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import AuthGate, { useIsAdmin } from "@/components/AuthGate";
import { ago, chatLines, jobLine, Job, MAX_CHARS, workerState } from "@/lib/waJobs";

type Worker = { name: string; last_seen: string; version: string | null };

export default function WhatsAppPage() {
  return <AuthGate><AdminOnly /></AuthGate>;
}

function AdminOnly() {
  return useIsAdmin() ? <WhatsApp /> : <main><p className="muted">This page is for admins only.</p></main>;
}

function WhatsApp() {
  const [text, setText] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [worker, setWorker] = useState<Worker | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);
  const file = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [{ data: j, error }, { data: w }] = await Promise.all([
      supabase.from("wa_jobs")
        .select("id,created_at,status,progress,stats,unknown_projects,error,started_at,finished_at,worker")
        .order("created_at", { ascending: false }).limit(15),
      supabase.from("wa_workers").select("name,last_seen,version").order("last_seen", { ascending: false }).limit(1),
    ]);
    if (error) { setMsg(error.message); return; }
    setJobs((j ?? []) as Job[]);
    setWorker(((w ?? [])[0] as Worker) ?? null);
  }, []);

  // Refresh every 3 s while a chat is waiting or running, else every 30 s (to keep "PC last seen" honest).
  const active = jobs.some((j) => j.status === "queued" || j.status === "running");
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => { load(); tick((n) => n + 1); }, active ? 3000 : 30000);
    return () => clearInterval(t);
  }, [load, active]);

  const submit = async () => {
    const t = text.trim();
    if (!t) { setMsg("Paste a chat first."); return; }
    if (t.length > MAX_CHARS) { setMsg(`That's too long for one run (${t.length.toLocaleString()} characters). Split it.`); return; }
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("wa_jobs").insert({ text: t, created_by: u.user?.id });
    setBusy(false);
    if (error) { setMsg(`Couldn't queue it: ${error.message}`); return; }
    setText(""); if (file.current) file.current.value = "";
    setMsg("Queued. The PC picks it up within a few seconds.");
    load();
  };

  const cancel = async (j: Job) => {
    if (!confirm("Cancel this chat? It hasn't started yet.")) return;
    const { error } = await supabase.from("wa_jobs").update({ status: "cancelled", finished_at: new Date().toISOString() })
      .eq("id", j.id).eq("status", "queued");
    if (error) setMsg(error.message);
    load();
  };

  const w = workerState(worker?.last_seen ?? null);
  const lines = chatLines(text);

  return (
    <main>
      <h1>WhatsApp → inventory</h1>
      <div className={w.ok ? "ok" : "bad"}>
        {worker ? `Office PC (${worker.name}) last checked in ${ago(worker.last_seen)}.` : "The office PC hasn't checked in yet."}
        {!w.ok && " Chats will wait until it's on and online."}
      </div>

      <div className="bar">
        <input ref={file} type="file" accept=".txt,text/plain" onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) setText(await f.text());
        }} />
        <span className="muted">or paste below. From the phone: WhatsApp → group → Export chat → Without media.</span>
      </div>
      <textarea className="paste" value={text} onChange={(e) => setText(e.target.value)}
        placeholder="Paste the chat here" rows={12} />
      <div className="bar">
        <button className="primary" disabled={busy || !text.trim()} onClick={submit}>Run</button>
        {text && <span className="muted">{lines.toLocaleString()} lines, {text.length.toLocaleString()} characters</span>}
        {text && <button onClick={() => setText("")}>Clear</button>}
        {msg && <span>{msg}</span>}
      </div>

      <h2>Recent runs</h2>
      {!jobs.length && <p className="muted">None yet.</p>}
      <div className="lead-list">
        {jobs.map((j) => {
          const p = j.progress ?? {};
          const pct = p.total ? Math.round((100 * (p.done ?? 0)) / p.total) : 0;
          const unknown = Object.keys(j.unknown_projects ?? {});
          return (
            <div key={j.id} className="lead-card">
              <div className="lead-top">
                <strong>{new Date(j.created_at).toLocaleString("en-IN")}</strong>
                <span className="pill">{j.status}</span>
                <span className="muted">{jobLine(j)}</span>
              </div>
              {j.status === "running" && (
                <progress max={100} value={pct} style={{ width: "100%" }} />
              )}
              {j.status === "queued" && (
                <div className="lead-actions"><button onClick={() => cancel(j)}>Cancel</button></div>
              )}
              {j.status === "failed" && <div className="bad">{j.error}</div>}
              {j.status === "done" && (
                <div className="lead-actions">
                  <a className="btn" href="/inventory/import">Bulk add</a>
                  <a className="btn" href="/leads/import">Leads bulk add</a>
                  <a className="btn" href={`/whatsapp/report?id=${j.id}`}>Report</a>
                </div>
              )}
              {unknown.length > 0 && (
                <div className="muted">
                  Unknown projects:{" "}
                  {unknown.map((u, i) => (
                    <span key={u}>{i > 0 && ", "}<a href={`/whatsapp/projects?add=${encodeURIComponent(u)}`}>{u}</a></span>
                  ))}{" "}
                  — tap one to add its sector.
                </div>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}
