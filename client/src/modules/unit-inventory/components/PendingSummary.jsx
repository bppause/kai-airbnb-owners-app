// What the cleaning service still has to do before the count can be
// completed, near the top of the page: one row per kind of thing (areas,
// ★ items, the owner's notes, working checks, the video), each saying
// what to do and listing what is left by name — tapping a name goes to
// it. When nothing is left it says so and points to "Conteo completo".
// The sticky search bar carries a "📋 N" chip that comes back here.
import { useState } from "react";
import { tr } from "../strings";
import { HelpTip } from "./CleanerHelp";

const SHOW = 4;

// `rows`: [{ key, title, how, chips: [{ key, label, onClick }] }] — only
// rows with something left. `onFinish` goes to the finish box.
export function PendingSummary({ lang, rows, onFinish, onHelp }) {
  const T = (k, v) => tr(lang, k, v);
  const [expanded, setExpanded] = useState({});
  // A row may count more than its buttons (`n`: all areas, one button).
  const total = rows.reduce((n, r) => n + (r.n !== undefined ? r.n : r.chips.length), 0);
  if (!total) {
    return (
      <div className="uinv-box uinv-todo uinv-todo-none uinv-has-tip" id="uinv-todo">
        <HelpTip lang={lang} topic="todo" onHelp={onHelp} />
        <h2>{T('pendingNoneTitle')}</h2>
        <p className="uinv-help">{T('pendingNone')}</p>
        <button type="button" className="uinv-btn uinv-btn-p" onClick={onFinish}>{T('pendingFinishGo')}</button>
      </div>
    );
  }
  return (
    <div className="uinv-box uinv-todo uinv-has-tip" id="uinv-todo">
      <HelpTip lang={lang} topic="todo" onHelp={onHelp} />
      <h2>{T('pendingTitle', { n: total })}</h2>
      <p className="uinv-help">{T('pendingHelp')}</p>
      {rows.map(r => {
        const all = !!expanded[r.key];
        const chips = all ? r.chips : r.chips.slice(0, SHOW);
        return (
          <div key={r.key} className="uinv-pend-row">
            <strong className="uinv-pend-title">{r.title}</strong>
            {r.how && <span className="uinv-meta">{r.how}</span>}
            <div className="uinv-pend-chips">
              {chips.map(c => (
                <button key={c.key} type="button" className="uinv-btn uinv-btn-sm uinv-pend-chip" onClick={c.onClick}>{c.label}</button>
              ))}
              {r.chips.length > SHOW && (
                <button type="button" className="uinv-btn uinv-btn-sm uinv-pend-more" aria-expanded={all}
                  onClick={() => setExpanded(e => ({ ...e, [r.key]: !all }))}>
                  {all ? T('pendingLess') : T('pendingMore', { n: r.chips.length - SHOW })}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
