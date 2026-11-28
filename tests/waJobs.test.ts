import { describe, expect, it } from "vitest";
import { ago, chatLines, jobLine, workerState, Job } from "../lib/waJobs";

const base: Job = { id: "j", created_at: "2026-11-28T10:00:00Z", status: "queued", progress: null, stats: null,
  unknown_projects: null, error: null, started_at: null, finished_at: null, worker: null };

describe("whatsapp page", () => {
  it("says how long ago", () => {
    const now = Date.parse("2026-11-28T10:00:00Z");
    expect(ago("2026-11-28T09:59:48Z", now)).toBe("12 s ago");
    expect(ago("2026-11-28T09:50:00Z", now)).toBe("10 min ago");
    expect(ago("2026-11-27T10:00:00Z", now)).toBe("1 days ago");
  });
  it("calls the PC late after 90 s", () => {
    const now = Date.parse("2026-11-28T10:00:00Z");
    expect(workerState("2026-11-28T09:59:00Z", now).ok).toBe(true);
    expect(workerState("2026-11-28T09:58:00Z", now).ok).toBe(false);
    expect(workerState(null, now).ok).toBe(false);
  });
  it("describes each state", () => {
    expect(jobLine(base)).toMatch(/Waiting/);
    expect(jobLine({ ...base, status: "running", progress: { done: 12, total: 44, items: 30 } }))
      .toBe("Reading messages: 12 of 44 · 30 found so far");
    expect(jobLine({ ...base, status: "done", stats: { listings: 113, needs_info: 73, requirements: 8, cost_inr: 2.1, seconds: 54 } }))
      .toBe("113 listings · 73 need info · 8 requirements · ₹2.10 · 54 s");
    expect(chatLines("a\n\n b \r\nc")).toBe(3);
  });
});
