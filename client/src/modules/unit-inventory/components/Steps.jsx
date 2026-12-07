// The cleaning service's page, one step at a time.
//
// StepNav: "Paso 2 de 5 · Notas del propietario" and a chip per step
// (✓ when done, or how many are left; none on the last, `final`), each going to that step.
// StepFooter: "← Atrás" / "Siguiente: …" at the end of a step.
// MoreMenu: everything that isn't a step — the whole inventory, report a
// damage, add an item, the history, and the whole page at once.
import React, { useEffect, useRef } from "react";
import { tr } from "../strings";

// `steps`: [{ key, icon, label, left }]; `current`: a step's key (or a
// side page such as 'inventory', then no step is highlighted). `hint`:
// the step's one line of what to do, with "?" (`onHint`) for the rest.
export function StepNav({ lang, steps, current, onGo, hint = '', onHint }) {
  const T = (k, v) => tr(lang, k, v);
  const i = steps.findIndex(s => s.key === current);
  const cur = steps[i];
  // Keep the current chip in view in its row (sideways only; the page
  // doesn't move).
  const rowRef = useRef(null);
  useEffect(() => {
    const row = rowRef.current; const chip = row && row.querySelector('.uinv-step-on');
    if (!row || !chip) return;
    const left = chip.offsetLeft - row.offsetLeft, right = left + chip.offsetWidth;
    if (left < row.scrollLeft) row.scrollLeft = left - 8;
    else if (right > row.scrollLeft + row.clientWidth) row.scrollLeft = right - row.clientWidth + 8;
  }, [current]);
  return (
    <nav className="uinv-steps" aria-label={T('stepsAria')}>
      {cur && <div className="uinv-steps-now">{T('stepOf', { i: i + 1, n: steps.length })} · <strong>{cur.icon} {cur.label}</strong></div>}
      <div className="uinv-steps-chips" ref={rowRef}>
        {steps.map((s, k) => (
          <button key={s.key} type="button" className={`uinv-step-chip${s.key === current ? ' uinv-step-on' : ''}${s.left || s.final ? '' : ' uinv-step-done'}`}
            aria-current={s.key === current ? 'step' : undefined} aria-label={`${k + 1}. ${s.label}${s.final ? '' : s.left ? ` (${s.left})` : ' ✓'}`} onClick={() => onGo(s.key)}>
            <span className="uinv-step-num" aria-hidden="true">{k + 1}.</span><span aria-hidden="true">{s.icon}</span> {s.label}
            {!s.final && <span className="uinv-step-mark" aria-hidden="true">{s.left ? s.left : "✓"}</span>}
          </button>
        ))}
      </div>
      {hint && (
        <p className="uinv-step-line">
          <span>{hint}</span>
          {onHint && <button type="button" className="uinv-help-tip uinv-step-help" aria-label={T('helpTipAria')} title={T('helpTipAria')} onClick={onHint}>?</button>}
        </p>
      )}
    </nav>
  );
}

export function StepFooter({ lang, steps, current, onGo }) {
  const T = (k, v) => tr(lang, k, v);
  const i = steps.findIndex(s => s.key === current);
  if (i < 0) {
    // A side page (the whole inventory, the history): back to the steps.
    return (
      <div className="uinv-step-foot">
        <button type="button" className="uinv-btn uinv-btn-p" onClick={() => onGo(null)}>{T('stepBack')}</button>
      </div>
    );
  }
  const prev = steps[i - 1], next = steps[i + 1], cur = steps[i];
  return (
    <div className="uinv-step-foot">
      {cur.left > 0 && next && <p className="uinv-meta" style={{ margin: 0 }}>{T('stepStillLeft', { n: cur.left })}</p>}
      <div className="uinv-row">
        {prev && <button type="button" className="uinv-btn" onClick={() => onGo(prev.key)}>{T('stepPrev')}</button>}
        {next && <button type="button" className="uinv-btn uinv-btn-p uinv-step-next" onClick={() => onGo(next.key)}>{T('stepNext', { label: next.label })}</button>}
      </div>
    </div>
  );
}

// `actions`: [{ key, label, onClick, danger? }].
export function MoreMenu({ lang, actions }) {
  const T = (k, v) => tr(lang, k, v);
  return (
    <details className="uinv-moremenu">
      <summary>{T('moreTitle')}</summary>
      <div className="uinv-moremenu-list">
        {actions.map(a => (
          <button key={a.key} type="button" className={`uinv-btn${a.danger ? ' uinv-btn-danger' : ''}`} onClick={e => { e.currentTarget.closest('details').open = false; a.onClick(); }}>{a.label}</button>
        ))}
      </div>
    </details>
  );
}
