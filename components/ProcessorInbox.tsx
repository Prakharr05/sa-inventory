"use client";

// Files the WhatsApp processor sent with its "Send to website" button (table processor_outbox, see 010).
// Load puts one into the grid exactly as if its CSV had been uploaded; nothing is saved until Import.

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type InboxItem = { id: string; run_id: string; label: string; file_name: string; row_count: number; created_at: string };
const LABELS: Record<string, string> = { listings: "listings", needs_info: "needs info", requirements: "requirements" };

export default function ProcessorInbox({ kind, onLoad, refreshKey = 0 }: {
  kind: "properties" | "leads";
  onLoad: (table: string[][], item: InboxItem) => void;
  refreshKey?: number;
}) {
  const [items, setItems] = useState<InboxItem[]>([]);
  const [err, setErr] = useState("");

  const load = async () => {
    const { data, error } = await supabase.from("processor_outbox")
      .select("id,run_id,label,file_name,row_count,created_at").eq("kind", kind)
      .is("imported_at", null).is("dismissed_at", null)
      .order("created_at", { ascending: false }).limit(20);
    setErr(error ? `WhatsApp inbox: ${error.message}` : "");
    setItems(data ?? []);
  };
  useEffect(() => { load(); }, [kind, refreshKey]);

  const open = async (it: InboxItem) => {
    const { data, error } = await supabase.from("processor_outbox").select("rows").eq("id", it.id).single();
    if (error || !data) { setErr(`Could not load: ${error?.message ?? "not found"}`); return; }
    onLoad(data.rows as string[][], it);
  };

  const dismiss = async (it: InboxItem) => {
    if (!confirm(`Remove "${it.file_name}" from the inbox without importing it?`)) return;
    const { error } = await supabase.from("processor_outbox")
      .update({ dismissed_at: new Date().toISOString() }).eq("id", it.id);
    if (error) setErr(`Could not remove: ${error.message}`);
    load();
  };

  if (!items.length && !err) return null;
  return (
    <div className="batches">
      <strong>From the WhatsApp processor</strong>
      <ul>
        {items.map((it) => (
          <li key={it.id}>
            {new Date(it.created_at).toLocaleString("en-IN")} — run {it.run_id} — {LABELS[it.label] ?? it.label} —{" "}
            {it.row_count} rows <button onClick={() => open(it)}>Load</button>{" "}
            <button onClick={() => dismiss(it)}>Dismiss</button>
          </li>
        ))}
      </ul>
      {err && <span className="bad">{err}</span>}
    </div>
  );
}

// After a successful import of a loaded file, so it leaves the inbox and can't be imported twice.
export async function markImported(id: string) {
  await supabase.from("processor_outbox").update({ imported_at: new Date().toISOString() }).eq("id", id);
}
