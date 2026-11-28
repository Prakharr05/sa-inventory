"use client";

// The review report of one WhatsApp run, as the processor wrote it. Shown in a sandboxed frame: no scripts run.

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import AuthGate, { useIsAdmin } from "@/components/AuthGate";

export default function ReportPage() {
  return <AuthGate><AdminOnly /></AuthGate>;
}

function AdminOnly() {
  return useIsAdmin() ? <Report /> : <main><p className="muted">This page is for admins only.</p></main>;
}

function Report() {
  const [html, setHtml] = useState<string | null>(null);
  const [msg, setMsg] = useState("Loading…");

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) { setMsg("No run given."); return; }
    supabase.from("wa_jobs").select("report_html").eq("id", id).single().then(({ data, error }) => {
      if (error) { setMsg(error.message); return; }
      if (!data?.report_html) { setMsg("This run has no report."); return; }
      setHtml(data.report_html);
    });
  }, []);

  return (
    <main>
      <div className="bar"><a className="btn" href="/whatsapp">← WhatsApp</a></div>
      {html ? <iframe className="report" sandbox="" srcDoc={html} title="Review report" />
            : <p className="muted">{msg}</p>}
    </main>
  );
}
