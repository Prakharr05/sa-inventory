// Helpers for the WhatsApp page (table wa_jobs, see 012).

export type Job = {
  id: string; created_at: string; status: "queued" | "running" | "done" | "failed" | "cancelled";
  progress: { stage?: string; messages?: number; done?: number; total?: number; items?: number; failed?: number } | null;
  stats: Record<string, unknown> | null; unknown_projects: Record<string, number> | null;
  error: string | null; started_at: string | null; finished_at: string | null; worker: string | null;
};

export const MAX_CHARS = 3_000_000;        // the table's own limit
const PC_LATE_SECONDS = 90;                 // the worker checks in every 10 s while idle

export function ago(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

// The worker checks in while idle and with every progress update while it runs.
export function workerState(lastSeen: string | null, now = Date.now()): { ok: boolean } {
  if (!lastSeen) return { ok: false };
  return { ok: (now - new Date(lastSeen).getTime()) / 1000 < PC_LATE_SECONDS };
}

export const chatLines = (t: string) => (t ? t.split(/\r?\n/).filter((l) => l.trim()).length : 0);

const n = (v: unknown) => (typeof v === "number" ? v : 0);

// One line for a job in the list.
export function jobLine(j: Job): string {
  const p = j.progress ?? {};
  if (j.status === "queued") return "Waiting for the office PC…";
  if (j.status === "running") {
    if (p.stage === "sending") return "Sending to Bulk add…";
    if (!p.total) return "Starting…";
    return `Reading messages: ${p.done ?? 0} of ${p.total}` + (p.items ? ` · ${p.items} found so far` : "");
  }
  if (j.status === "done" && j.stats) {
    const s = j.stats;
    const secs = n(s.seconds);
    return `${n(s.listings)} listings · ${n(s.needs_info)} need info · ${n(s.requirements)} requirements` +
      ` · ₹${n(s.cost_inr).toFixed(2)}` + (secs ? ` · ${secs < 90 ? `${Math.round(secs)} s` : `${Math.round(secs / 60)} min`}` : "");
  }
  if (j.status === "failed") return "Failed";
  return "Cancelled";
}
