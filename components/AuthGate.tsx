"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

const AdminCtx = createContext(false);
export const useIsAdmin = () => useContext(AdminCtx);

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    supabase.from("profiles").select("role").eq("id", session.user.id).single()
      .then(({ data }) => setIsAdmin(data?.role === "admin"));
  }, [session]);

  if (!ready) return null;
  if (!session) return <Login />;
  return (
    <AdminCtx.Provider value={isAdmin}>
      <Nav isAdmin={isAdmin} email={session.user.email ?? ""} />
      {children}
    </AdminCtx.Provider>
  );
}

const LOGO = "https://thesharmaassociates.com/images/logo.png";

// Which menu item the current page belongs to.
function section(path: string): string {
  if (path.startsWith("/inventory/import")) return "bulk";
  if (path.startsWith("/inventory/property")) return "add";
  if (path.startsWith("/whatsapp/projects")) return "projects";
  if (path.startsWith("/whatsapp")) return "whatsapp";
  if (path.startsWith("/leads")) return "leads";
  return "inventory";
}

function Nav({ isAdmin, email }: { isAdmin: boolean; email: string }) {
  const [path, setPath] = useState("");
  const [more, setMore] = useState(false);
  useEffect(() => setPath(window.location.pathname), []);
  const on = section(path);
  const cls = (k: string) => (on === k ? "on" : "");
  // Forms keep their own Save bar at the bottom of the screen, so the phone tab bar steps aside there.
  const form = path.startsWith("/inventory/property") || path.startsWith("/leads/lead");
  const phoneAdd = on === "leads" ? { href: "/leads/lead", label: "+ New lead" } : { href: "/inventory/property", label: "+ Add" };

  return (
    <>
      <nav className="nav">
        <a className="brand" href="/inventory">
          <img src={LOGO} alt="" />
          <span><div className="brand-name">Sharma Associates</div><div className="brand-sub">{on === "leads" ? "Leads" : "Inventory"}</div></span>
        </a>
        <span className="nav-links">
          <a className={cls("inventory")} href="/inventory">Inventory</a>
          <a className={cls("leads")} href="/leads">Leads</a>
          <a className={cls("add")} href="/inventory/property">+ Add</a>
          {isAdmin && <a className={cls("bulk")} href="/inventory/import">Bulk add</a>}
          {isAdmin && <a className={cls("whatsapp")} href="/whatsapp">WhatsApp</a>}
          {isAdmin && <a className={cls("projects")} href="/whatsapp/projects">Projects</a>}
        </span>
        <span className="spacer" />
        <span className="muted nav-desk">{email}</span>
        <button className="nav-desk" onClick={() => supabase.auth.signOut()}>Sign out</button>
        {!form && <a className="btn primary nav-phone" href={phoneAdd.href}>{phoneAdd.label}</a>}
      </nav>

      {!form && (
        <nav className="tabbar" aria-label="Main">
          <Tab k="inventory" on={on} href="/inventory" label="Inventory"
            d={<><path d="M3 11 12 4l9 7v9H3z" /><path d="M9 20v-6h6v6" /></>} />
          <Tab k="leads" on={on} href="/leads" label="Leads"
            d={<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c1.9.6 3 2.4 3.5 5.5" /></>} />
          {isAdmin && <Tab k="whatsapp" on={on} href="/whatsapp" label="WhatsApp" d={<path d="M4 20l1.4-4A8 8 0 1 1 8.5 19z" />} />}
          {isAdmin
            ? <Tab k="bulk" on={on} href="/inventory/import" label="Bulk add" d={<path d="M12 5v14M5 12h14" />} />
            : <Tab k="add" on={on} href="/inventory/property" label="Add" d={<path d="M12 5v14M5 12h14" />} />}
          <button className={`tab ${more || on === "projects" ? "on" : ""}`} onClick={() => setMore(true)}>
            <span className="dot" /><Icon d={<><circle cx="5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="19" cy="12" r="1.3" /></>} />More
          </button>
        </nav>
      )}

      {more && (
        <div className="sheet-back" onMouseDown={(e) => { if (e.target === e.currentTarget) setMore(false); }}>
          <div className="sheet">
            <div className="grab" />
            <div className="sheet-list">
              <a href="/inventory/property">+ Add property</a>
              <a href="/leads/lead">+ New lead</a>
              {isAdmin && <a href="/whatsapp/projects">Projects (WhatsApp sectors)</a>}
              {isAdmin && <a href="/leads/import">Leads bulk add</a>}
              <div className="muted">{email}</div>
              <button onClick={() => supabase.auth.signOut()}>Sign out</button>
              <button onClick={() => setMore(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Icon({ d }: { d: React.ReactNode }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
}

function Tab({ k, on, href, label, d }: { k: string; on: string; href: string; label: string; d: React.ReactNode }) {
  return <a className={`tab ${on === k ? "on" : ""}`} href={href}><span className="dot" /><Icon d={d} />{label}</a>;
}

function Login() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  return (
    <form className="login" onSubmit={async (e) => {
      e.preventDefault();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg(error.message);
    }}>
      <img src={LOGO} alt="" style={{ width: 56, height: 56, justifySelf: "center" }} />
      <h1 style={{ textAlign: "center" }}>Sharma Associates</h1>
      <div className="brand-sub" style={{ textAlign: "center", marginTop: -6, marginBottom: 8 }}>Inventory</div>
      <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="primary">Sign in</button>
      {msg && <span className="bad">{msg}</span>}
    </form>
  );
}
