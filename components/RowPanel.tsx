"use client";

// One Bulk add row, opened from its row number: every field on its own line, the full notes, and the broker's
// own WhatsApp lines it came from. Edits go straight into the grid row.

import { ReactNode, useEffect } from "react";

type Col = { key: string; label: string; hint?: string; required?: boolean };

export default function RowPanel({ index, total, columns, row, errors, checks, other, whatsapp, status,
  onChange, onPrev, onNext, onRemove, onClose }: {
  index: number; total: number; columns: readonly Col[]; row: Record<string, string>;
  errors: Partial<Record<string, string>>; checks: Set<string>; other: string; whatsapp?: string; status: ReactNode;
  onChange: (key: string, v: string) => void; onPrev: () => void; onNext: () => void; onRemove: () => void; onClose: () => void;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const unsure = columns.filter((c) => checks.has(c.key)).map((c) => c.label);

  return (
    <aside className="row-panel" role="dialog" aria-label={`Row ${index + 1}`}>
      <div className="row-panel-top">
        <strong>Row {index + 1} of {total}</strong>
        <span>
          <button onClick={onPrev} disabled={index === 0} title="Previous row">↑</button>{" "}
          <button onClick={onNext} disabled={index >= total - 1} title="Next row">↓</button>{" "}
          <button onClick={onClose} title="Close (Esc)">Close</button>
        </span>
      </div>
      <div className="row-panel-state">{status}</div>

      {whatsapp && (
        <div className="row-panel-wa">
          <div className="muted">From WhatsApp</div>
          <pre>{whatsapp}</pre>
        </div>
      )}
      {(unsure.length > 0 || other) && (
        <div className="row-panel-check">
          Please check{unsure.length ? `: ${unsure.join(", ")}` : ""}{other ? `${unsure.length ? "; also " : ": "}${other}` : ""}
        </div>
      )}

      <div className="row-panel-fields">
        {columns.map((c) => {
          const e = errors[c.key];
          const cls = e ? "err" : checks.has(c.key) ? "chk" : "";
          return (
            <label key={c.key} className={cls} title={e ?? ""}>
              <span>{c.label}{c.required && <span className="req"> *</span>}</span>
              {c.key === "notes"
                ? <textarea rows={5} value={row[c.key] ?? ""} onChange={(ev) => onChange(c.key, ev.target.value)} />
                : <input value={row[c.key] ?? ""} placeholder={c.hint ?? ""} onChange={(ev) => onChange(c.key, ev.target.value)} />}
              {e && <small className="bad">{e}</small>}
            </label>
          );
        })}
      </div>
      <div className="bar">
        <button onClick={onRemove}>Remove this row</button>
      </div>
    </aside>
  );
}
