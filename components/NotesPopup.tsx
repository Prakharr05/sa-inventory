"use client";

// A property's or lead's notes in full, from the Notes cell on Inventory or the 📝 line on Leads.
// Copy, or Edit → Save. Esc or a click outside closes it (after asking, if there are unsaved changes).

import { useEffect, useRef, useState } from "react";

export default function NotesPopup({ title, notes, onSave, onClose }: {
  title: string;                                       // which property / lead, e.g. "Sector 85 · Plot · 350 sq yd"
  notes: string;
  onSave: (notes: string) => Promise<string | null>;   // an error message, or null when saved
  onClose: () => void;
}) {
  const [editing, setEditing] = useState(!notes);      // no notes yet: straight to typing
  const [text, setText] = useState(notes);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const dirty = editing && text.trim() !== notes.trim();

  const close = () => { if (!dirty || confirm("Discard your changes to these notes?")) onClose(); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  useEffect(() => { if (editing) box.current?.focus(); }, [editing]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(notes); setMsg("Copied"); }
    catch { setMsg("Couldn't copy: select the text and copy it"); }
  };

  const save = async () => {
    setBusy(true);
    const err = await onSave(text.trim());
    setBusy(false);
    if (err) { setMsg(err); return; }
    onClose();
  };

  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="modal" role="dialog" aria-label="Notes">
        <div className="modal-top">
          <strong>Notes</strong>
          <button onClick={close}>Close</button>
        </div>
        <div className="modal-sub muted">{title}</div>
        {editing
          ? <textarea ref={box} className="modal-edit" rows={7} value={text} onChange={(e) => setText(e.target.value)}
              placeholder="Corner, registry ready, owner wants a quick deal…" />
          : <div className="modal-body">{notes}</div>}
        <div className="modal-actions">
          {msg && <span className="muted" style={{ marginRight: "auto" }}>{msg}</span>}
          {editing ? (
            <>
              {notes && <button onClick={() => { setText(notes); setEditing(false); setMsg(""); }}>Cancel</button>}
              <button className="primary" disabled={busy || !dirty} onClick={save}>{busy ? "Saving…" : "Save"}</button>
            </>
          ) : (
            <>
              <button onClick={copy}>Copy</button>
              <button className="primary" onClick={() => { setEditing(true); setMsg(""); }}>Edit</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
