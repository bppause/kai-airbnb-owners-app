// Areas checked at every visit.
//
// AreaChecklist (cleaning service): every area to confirm, pending
// first, each with "✓ Todo bien" right there (or "✓ Área revisada" when
// something there is off) and its name to go to it; the ones already
// checked fold under "Ver revisadas", with who and "Deshacer".
//
// ApartmentCheck (cleaning service): "🏠 ¿Todo bien en el apartamento?"
// — everything is fine unless reported, so one "✓ Todo está bien"
// confirms every area and ★ item still open; what's missing or damaged
// is reported on its area ("✗ Hay un problema") or item (⚠️, the count).
//
// AreaRules (owner): every area with a Sí/No switch for whether it must
// be confirmed at each visit, plus "Todas: Sí / Todas: No".
import React, { useState } from "react";
import { tr } from "../strings";
import { HelpTip } from "./CleanerHelp";

// "✗ Hay un problema": opens a box for what's wrong (required), then
// `onSave(note)` marks the area checked with that comment.
export function AreaProblem({ lang, busy, onSave, areaLabel = '' }) {
  const T = (k, v) => tr(lang, k, v);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  if (!open) {
    return (
      <button type="button" className="uinv-btn uinv-btn-sm uinv-btn-danger uinv-area-problem-btn" disabled={busy}
        aria-label={areaLabel ? `${T('areaProblemBtn')} — ${areaLabel}` : undefined} onClick={() => setOpen(true)}>{T('areaProblemBtn')}</button>
    );
  }
  return (
    <div className="uinv-area-problem">
      <label className="uinv-field">{T('areaProblemLabel')}
        <textarea className="uinv-textarea" rows={2} maxLength={500} value={note} autoFocus placeholder={T('areaProblemPh')} onChange={e => setNote(e.target.value)} />
      </label>
      <div className="uinv-row">
        <button type="button" className="uinv-btn uinv-btn-warn" disabled={busy || !note.trim()}
          onClick={async () => { if (await onSave(note.trim())) { setOpen(false); setNote(''); } }}>{T('areaProblemSave')}</button>
        <button type="button" className="uinv-btn" disabled={busy} onClick={() => { setOpen(false); setNote(''); }}>{T('cancel')}</button>
      </div>
    </div>
  );
}

// `open`: how many areas/★ items are still to confirm (0: done, by `who`);
// `issues`: what was reported ([{ key, text }]); `mode` 'all': the general
// comment (`note` / `onNote`) is here; `compact`: step by step, where the
// step's line explains.
// `toOpen` / `starTotal`: areas with ★ items not opened yet, of how many —
// they are opened (to count) before "✓ Todo está bien"; `onOpenNext` goes
// to the next one.
export function ApartmentCheck({ lang, open, who = '', issues = [], busy, onAllGood, onUndo, onHelp, mode = 'each', note = '', onNote, compact = false, toOpen = 0, starTotal = 0, onOpenNext }) {
  const T = (k, v) => tr(lang, k, v);
  const done = open === 0;
  return (
    <div className={`uinv-box uinv-area-check uinv-apt-check uinv-has-tip${done ? ' uinv-area-check-done' : ''}`} id="uinv-area-check">
      <HelpTip lang={lang} topic={['count', 'problem']} onHelp={onHelp} />
      <h2>{T('aptTitle')}</h2>
      {!done && <p className="uinv-help">{compact ? T('aptHelpShort') : T(mode === 'all' ? 'aptHelpAll' : 'aptHelp')}</p>}
      {done && <p className="uinv-apt-done">{T(issues.length ? 'aptDoneIssue' : 'aptDone', { who })}</p>}
      {issues.length > 0 && (
        <div className="uinv-apt-issues">
          <strong>{T('aptReported')}</strong>
          <ul>{issues.map(i => <li key={i.key}>{i.text}</li>)}</ul>
        </div>
      )}
      {mode === 'all' && onNote && (
        <label className="uinv-field uinv-area-note">{T('areaNoteLabel')}
          <textarea className="uinv-textarea" rows={2} maxLength={1000} value={note} placeholder={T('areaNotePh')} onChange={e => onNote(e.target.value)} />
        </label>
      )}
      {!done && toOpen > 0 && <p className="uinv-apt-open-first" role="status">{T('aptOpenFirst', { seen: starTotal - toOpen, n: starTotal })}</p>}
      {done
        ? <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy} onClick={onUndo}>{T('taskUndo')}</button>
        : toOpen > 0
          ? <button type="button" className="uinv-btn uinv-btn-p uinv-apt-btn uinv-apt-open-btn" disabled={busy} onClick={onOpenNext}>{T('aptOpenNext')}</button>
          : <button type="button" className="uinv-btn uinv-btn-ok uinv-apt-btn" disabled={busy} onClick={onAllGood}>{T(issues.length ? 'aptBtnIssue' : 'aptBtn')}</button>}
    </div>
  );
}

// `groups`: the areas to confirm (from groupByArea); `isDone(key)`,
// `whoOf(key)`, `hasIssue(group)`; `onGo(key)`, `onAllGood(group)`,
// `onUndo(group)` act on one. `mode` 'all' (the owner's choice): one
// "✓ Revisé todas las áreas" (`onAllGoodAll`, `onUndoAll`) instead of a
// button per area. `note` / `onNote`: the comment on the areas, sent with
// the completed count — the general comment, in mode 'all'. By area,
// each area also has "✗ Hay un problema" (`onProblem(group, note)`), and
// `problemOf(key)` is the comment saved for one.
export function AreaChecklist({ lang, groups, isDone, whoOf, hasIssue, busy, onGo, onAllGood, onUndo, onHelp, mode = 'each', note = '', onNote, onAllGoodAll, onUndoAll, onProblem, problemOf = () => '', compact = false }) {
  const T = (k, v) => tr(lang, k, v);
  const [showDone, setShowDone] = useState(false);
  if (!groups.length) return null;
  const pending = groups.filter(g => !isDone(g.key));
  const done = groups.filter(g => isDone(g.key));
  const pct = Math.round((done.length / groups.length) * 100);
  const comment = onNote && (
    <label className="uinv-field uinv-area-note">{T('areaNoteLabel')}
      <textarea className="uinv-textarea" rows={2} maxLength={1000} value={note} placeholder={T('areaNotePh')} onChange={e => onNote(e.target.value)} />
    </label>
  );
  if (mode === 'all') {
    const issue = pending.some(hasIssue);
    const who = done.length ? whoOf(done[0].key) : '';
    return (
      <div className={`uinv-box uinv-area-check uinv-has-tip${pending.length ? '' : ' uinv-area-check-done'}`} id="uinv-area-check">
        <HelpTip lang={lang} topic={['count', 'problem']} onHelp={onHelp} />
        <h2>{T('areaCheckTitle', { done: done.length, n: groups.length })}</h2>
        <div className="uinv-meter" role="progressbar" aria-valuemin={0} aria-valuemax={groups.length} aria-valuenow={done.length} aria-label={T('areaCheckTitle', { done: done.length, n: groups.length })}>
          <span style={{ width: `${pct}%` }} />
        </div>
        {(!compact || !pending.length) && <p className="uinv-help">{pending.length ? T('areaAllHelp') : (who ? T('areaAllDoneBy', { who }) : T('areasAllDone'))}</p>}
        {/* Step by step the areas are listed just above: no chips. */}
        {!compact && <div className="uinv-area-chips">
          {groups.map(g => (
            <button key={g.key} type="button" className={`uinv-area-chip${isDone(g.key) ? ' uinv-area-chip-done' : ''}`} onClick={() => onGo(g.key)}>
              <span aria-hidden="true">{isDone(g.key) ? '✓' : '⏳'}</span> {g.label}
            </button>
          ))}
        </div>}
        {comment}
        {pending.length > 0 ? (
          <button type="button" className={`uinv-btn ${issue ? 'uinv-btn-warn' : 'uinv-btn-ok'} uinv-area-all-btn`} disabled={busy} onClick={onAllGoodAll}>
            {T(issue ? 'areaAllBtnIssue' : 'areaAllBtn')}
          </button>
        ) : (
          <button type="button" className="uinv-btn uinv-btn-sm uinv-area-all-btn" disabled={busy} onClick={onUndoAll}>{T('taskUndo')}</button>
        )}
      </div>
    );
  }
  return (
    <div className={`uinv-box uinv-area-check uinv-has-tip${pending.length ? '' : ' uinv-area-check-done'}`} id="uinv-area-check">
      <HelpTip lang={lang} topic={['count', 'problem']} onHelp={onHelp} />
      <h2>{T('areaCheckTitle', { done: done.length, n: groups.length })}</h2>
      <div className="uinv-meter" role="progressbar" aria-valuemin={0} aria-valuemax={groups.length} aria-valuenow={done.length} aria-label={T('areaCheckTitle', { done: done.length, n: groups.length })}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <p className="uinv-help">{pending.length ? T('areaCheckHelp') : T('areasAllDone')}</p>
      {pending.length > 0 && (
        <ul className="uinv-area-check-list">
          {pending.map(g => {
            const issue = hasIssue(g);
            return (
              <li key={g.key} className="uinv-area-check-row uinv-area-check-row-wrap">
                <button type="button" className="uinv-area-check-name" onClick={() => onGo(g.key)}>
                  <span aria-hidden="true">⏳</span> {g.label}
                </button>
                <span className="uinv-area-check-acts">
                  <button type="button" className={`uinv-btn uinv-btn-sm ${issue ? 'uinv-btn-warn' : 'uinv-btn-ok'}`} disabled={busy}
                    aria-label={`${T(issue ? 'areaCheckIssue' : 'areaCheckOk')} — ${g.label}`}
                    onClick={() => onAllGood(g)}>{T(issue ? 'areaCheckIssue' : 'areaCheckOk')}</button>
                  {onProblem && <AreaProblem lang={lang} busy={busy} areaLabel={g.label} onSave={n => onProblem(g, n)} />}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {done.length > 0 && (
        <>
          <button type="button" className="uinv-btn uinv-btn-sm uinv-area-check-toggle" aria-expanded={showDone} onClick={() => setShowDone(v => !v)}>
            {showDone ? T('areaCheckHideDone') : T('areaCheckShowDone', { n: done.length })}
          </button>
          {showDone && (
            <ul className="uinv-area-check-list">
              {done.map(g => (
                <li key={g.key} className="uinv-area-check-row uinv-area-check-row-done">
                  <button type="button" className="uinv-area-check-name" onClick={() => onGo(g.key)}>
                    <span aria-hidden="true">{problemOf(g.key) ? '✗' : '✓'}</span> {g.label}{whoOf(g.key) ? <small> — {whoOf(g.key)}</small> : null}
                    {problemOf(g.key) ? <small className="uinv-area-problem-note">{T('areaProblemShow', { note: problemOf(g.key) })}</small> : null}
                  </button>
                  <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy} aria-label={`${T('taskUndo')} — ${g.label}`} onClick={() => onUndo(g)}>{T('taskUndo')}</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

// `groups`: every area of the unit; `isRequired(group)`;
// `onSet(groups, required)` saves one or several.
// `mode` / `onMode(mode)`: one by one ('each') or all at once ('all');
// no mode choice when `mode` is null (database not updated yet).
// `startOpen`: on the owner's Ajustes tab it opens unfolded.
export function AreaRules({ lang, groups, isRequired, busy, onSet, mode = null, onMode, startOpen = false }) {
  const hasStars = (g) => g.items.some(it => it.countRequired);
  // (Each area keeps its own "Sí/No" in either mode.)
  const T = (k, v) => tr(lang, k, v);
  // Its content is only drawn while open (a long list of areas).
  const [open, setOpen] = useState(startOpen);
  if (!groups.length) return null;
  const on = groups.filter(isRequired);
  return (
    <details className="uinv-box uinv-area-rules" id="uinv-area-rules" open={open} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary><strong>{T('areaRulesTitle', { n: on.length, total: groups.length })}</strong>{mode ? <span className="uinv-meta"> · {T(mode === 'all' ? 'areaModeAllShort' : 'areaModeEachShort')}</span> : null}</summary>
      {open && <>
      {mode && (
        <fieldset className="uinv-area-mode">
          <legend>{T('areaModeTitle')}</legend>
          {['each', 'all'].map(m => (
            <label key={m} className="uinv-check">
              <input type="radio" name="uinv-area-mode" checked={mode === m} disabled={busy} onChange={() => onMode(m)} />
              <span><strong>{T(m === 'all' ? 'areaModeAll' : 'areaModeEach')}</strong><br /><small>{T(m === 'all' ? 'areaModeAllHelp' : 'areaModeEachHelp')}</small></span>
            </label>
          ))}
        </fieldset>
      )}
      <p className="uinv-help">{T('areaRulesHelp')}</p>
      <div className="uinv-row" style={{ marginBottom: 8 }}>
        <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy || on.length === groups.length} onClick={() => onSet(groups.filter(g => !isRequired(g)), true)}>{T('areaRulesAllOn')}</button>
        <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy || on.length === 0} onClick={() => onSet(on, false)}>{T('areaRulesAllOff')}</button>
        {groups.some(hasStars) && (
          <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy || groups.every(g => isRequired(g) === hasStars(g))}
            onClick={async () => {
              // Only the areas with items counted at every checkout (★).
              const turnOff = groups.filter(g => isRequired(g) && !hasStars(g));
              const turnOn = groups.filter(g => !isRequired(g) && hasStars(g));
              if (turnOff.length && !(await onSet(turnOff, false))) return;
              if (turnOn.length) await onSet(turnOn, true);
            }}>{T('areaRulesStars')}</button>
        )}
      </div>
      <ul className="uinv-area-check-list">
        {groups.map(g => {
          const req = isRequired(g);
          return (
            <li key={g.key} className="uinv-area-check-row">
              <span className="uinv-area-check-name uinv-area-rule-name">{g.label}{hasStars(g) ? <small className="uinv-badge uinv-badge-req">★ {g.items.filter(it => it.countRequired).length}</small> : null}</span>
              <button type="button" role="switch" aria-checked={req} aria-label={`${T('areaRulesSwitch')} — ${g.label}`}
                className={`uinv-btn uinv-btn-sm uinv-area-rule-switch${req ? ' uinv-on' : ''}`} disabled={busy}
                onClick={() => onSet([g], !req)}>{req ? T('areaRulesYes') : T('areaRulesNo')}</button>
            </li>
          );
        })}
      </ul>
      </>}
    </details>
  );
}
