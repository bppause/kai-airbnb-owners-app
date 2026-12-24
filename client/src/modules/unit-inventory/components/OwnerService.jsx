// What passes between the owner and the cleaning service, besides the
// counts:
//
// - PeopleLinks: each person of the cleaning service gets a link of their
//   own, which the owner sends them (WhatsApp or copy); what they do
//   through it carries their name.
// - OwnerTasks / CleanerTasks: the owner's notes for the next visit
//   ("Cambié las pilas del control Niños, verifica"), ticked off by the
//   cleaning service; the cleaner's box also shows how the owner closed
//   recent damage reports.
// - ResolveDamage: the owner closes a damage report saying how
//   (repaired / replaced / other), optionally answering, and — when the
//   item was replaced — putting its count back to what is expected.
// - PendingInbox: everything waiting for the owner, in one box.

import React, { useEffect, useState } from "react";
import { tr, primaryText, noteForViewer, formatWhen, formatAgo } from "../strings";
import { HelpTip } from "./CleanerHelp";

export const taskView = (lang, t) => noteForViewer(lang, { currentNote: t.text, currentNoteLang: t.textLang, currentNoteTranslation: t.textTranslation });
const itemName = (lang, items, id) => {
  const it = id ? items.find(x => x.id === id) : null;
  return it ? primaryText(lang, it.nameEn, it.nameEs) : '';
};
// Someone added by WhatsApp who hasn't registered yet (and is switched on).
export const notRegistered = (p) => p.enabled && p.whatsapp && !p.registeredAt;
// Digits for a wa.me link ("+57 300 123 4567" → "573001234567").
const waDigits = (phone) => String(phone || '').replace(/\D/g, '');

// ── People and their links (owner) ──────────────────────────────────

// `urlFor(person)` is the person's link; `onAdd({ name, phone })` and
// `onAction(person, action, fields?)` resolve true when done.
// WhatsApp first: a person is added with their WhatsApp number (unless
// the owner ticks "No usa WhatsApp") and invited from the owner's own
// WhatsApp with one tap (`onInvited(person)` notes when). Registering
// from that link gives them "Mis apartamentos" with every unit they clean,
// across owners. `ownerName` signs the message.
// `onLookup(phone)` resolves what the server knows about a WhatsApp
// number while it is typed (see GET /units/:id/people/lookup).
// Each person has a language ('es' by default, or 'en'): their WhatsApp
// messages are written in it, and their page opens in it. `unitNameFor(lang)`
// names the unit in that language ("Apto. 317" / "Apt. 317").
export function PeopleLinks({ lang, people, unitName, unitNameFor, ownerName = '', busy, urlFor, onAdd, onAction, onInvited, onLookup }) {
  const T = (k, v) => tr(lang, k, v);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState('');
  const [fields, setFields] = useState({ name: '', phone: '', lang: 'es' });
  // What the server says about the number being added: null, 'checking'
  // or { valid, exists, name, registered, invitedAt, inThisUnit }.
  const [lookup, setLookup] = useState(null);
  useEffect(() => {
    if (!adding || !onLookup) { setLookup(null); return undefined; }
    const digits = fields.phone.replace(/\D/g, '');
    if (digits.length < 8) { setLookup(null); return undefined; }
    setLookup('checking');
    let live = true;
    const t = setTimeout(() => {
      onLookup(fields.phone).then(r => { if (live) setLookup(r); }, () => { if (live) setLookup(null); });
    }, 450);
    return () => { live = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adding, fields.phone]);
  const lookupNote = () => {
    if (!lookup) return null;
    if (lookup === 'checking') return { cls: '', text: T('lookupChecking') };
    if (!lookup.valid) return { cls: ' uinv-lookup-warn', text: T('lookupBad') };
    if (lookup.inThisUnit) return { cls: ' uinv-lookup-warn', text: T('lookupHere', { name: lookup.inThisUnit }) };
    if (!lookup.exists) return { cls: ' uinv-lookup-ok', text: T('lookupNew') };
    if (lookup.registered) return { cls: ' uinv-lookup-ok', text: T('lookupRegistered', { name: lookup.name }) };
    return { cls: ' uinv-lookup-warn', text: lookup.invitedAt ? T('lookupPendingInvited', { name: lookup.name, ago: formatAgo(lookup.invitedAt, lang) }) : T('lookupPending', { name: lookup.name }) };
  };
  const [copied, setCopied] = useState('');
  const message = (p) => {
    const ml = p.lang === 'en' ? 'en' : 'es-CO';
    const v = { name: p.name, apt: unitNameFor ? unitNameFor(ml) : unitName, url: urlFor(p), owner: ownerName || '' };
    if (!p.whatsapp) return tr(ml, 'personShareText', v);
    return tr(ml, p.registeredAt ? 'personAddedText' : (p.invitedAt || p.cleanerInvitedAt) ? 'personRemindText' : 'personInviteText', v).replace(/, soy \.|, soy ,|, this is \.|, this is ,/, ',');
  };
  const status = (p) => {
    if (!p.whatsapp) return '';
    if (p.registeredAt) return T('personStatusRegistered', { when: formatWhen(p.registeredAt, lang) });
    if (p.invitedAt) return T('personStatusInvited', { ago: formatAgo(p.invitedAt, lang) });
    return p.cleanerInvitedAt ? T('personStatusInvitedBefore', { ago: formatAgo(p.cleanerInvitedAt, lang) }) : T('personStatusNew');
  };
  const copy = async (p) => {
    try { await navigator.clipboard.writeText(urlFor(p)); setCopied(p.id); setTimeout(() => setCopied(''), 1800); }
    catch (_e) { window.prompt(T('linkCopy'), urlFor(p)); }
  };
  const waHref = (p) => `https://wa.me/${waDigits(p.phone)}?text=${encodeURIComponent(message(p))}`;
  const startEdit = (p) => { setAdding(false); setEditing(p ? p.id : ''); setFields({ name: p ? p.name : '', phone: p ? p.phone : '', lang: p && p.lang === 'en' ? 'en' : 'es' }); };
  // WhatsApp is required; when adding, not a bad number or one already here.
  const phoneOk = !!fields.phone.trim() && !(adding && lookup && lookup !== 'checking' && (!lookup.valid || lookup.inThisUnit));
  const note = lookupNote();
  const form = (onSave) => (
    <div className="uinv-person-form">
      <div className="uinv-task-form">
        <label className="uinv-field">{T('personName')}
          <input value={fields.name} maxLength={120} autoCapitalize="words" onChange={e => setFields(f => ({ ...f, name: e.target.value }))} />
        </label>
        <label className="uinv-field">{T('personPhone')}
          <input value={fields.phone} maxLength={40} inputMode="tel" autoComplete="tel" placeholder="+57 300 123 4567" required aria-required="true"
            onChange={e => setFields(f => ({ ...f, phone: e.target.value }))} />
        </label>
      </div>
      <div className="uinv-field uinv-person-lang" role="radiogroup" aria-label={T('personLang')}>
        <span>{T('personLang')}</span>
        <div className="uinv-row">
          {[['es', '🇪🇸 Español'], ['en', '🇺🇸 English']].map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={fields.lang === v} className={`uinv-btn uinv-btn-sm${fields.lang === v ? ' uinv-btn-p' : ''}`}
              onClick={() => setFields(f => ({ ...f, lang: v }))}>{label}</button>
          ))}
        </div>
        <span className="uinv-meta">{T('personLangHelp')}</span>
      </div>
      {note ? <p className={`uinv-lookup${note.cls}`} role="status">{note.text}</p>
        : !fields.phone.trim() && <span className="uinv-meta">{T('personPhoneRequired')}</span>}
      <div className="uinv-row" style={{ marginTop: 8 }}>
        <button type="button" className="uinv-btn uinv-btn-p" disabled={busy || !fields.name.trim() || !phoneOk} onClick={onSave}>{T('save')}</button>
        <button type="button" className="uinv-btn" disabled={busy} onClick={() => { setAdding(false); setEditing(''); }}>{T('cancel')}</button>
      </div>
    </div>
  );
  return (
    <div className="uinv-people" id="uinv-people">
      <h3>{T('peopleTitle')}</h3>
      <p className="uinv-help">{T('peopleHelp')}</p>
      {people.filter(notRegistered).length > 0 && <p className="uinv-people-pending" role="note">{T('peoplePending', { n: people.filter(notRegistered).length })}</p>}
      {people.map(p => (
        <div key={p.id} className={`uinv-person${p.enabled ? '' : ' uinv-person-off'}`}>
          <div className="uinv-person-head">
            <strong>{p.name}</strong>
            <span className="uinv-meta">
              {p.enabled ? (p.lastSeenAt ? T('personSeen', { ago: formatAgo(p.lastSeenAt, lang), when: formatWhen(p.lastSeenAt, lang) }) : T('personNeverSeen')) : T('personOff')}
              {p.phone ? ` · ${p.phone}` : ''}
              {` · ${p.lang === 'en' ? '🇺🇸 English' : '🇪🇸 Español'}`}
            </span>
            {p.enabled && status(p) && <span className={`uinv-person-status${p.registeredAt ? ' uinv-person-status-ok' : ''}`}>{status(p)}</span>}
          </div>
          {editing === p.id ? form(async () => { if (await onAction(p, 'update', fields)) setEditing(''); }) : (
            <div className="uinv-row">
              {p.enabled && p.phone && (
                <a className="uinv-btn uinv-btn-sm uinv-btn-p" href={waHref(p)} target="_blank" rel="noopener noreferrer"
                  onClick={() => { if (p.whatsapp && onInvited) onInvited(p); }}>{T(!p.whatsapp || p.registeredAt ? 'personWhatsapp' : (p.invitedAt || p.cleanerInvitedAt) ? 'personRemind' : 'personInvite')}</a>
              )}
              {p.enabled && <button type="button" className="uinv-btn uinv-btn-sm" onClick={() => copy(p)}>{copied === p.id ? T('linkCopied') : T('linkCopy')}</button>}
              <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy} onClick={() => startEdit(p)}>{T('edit')}</button>
              <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy}
                onClick={() => (p.enabled ? window.confirm(T('personOffConfirm', { name: p.name })) && onAction(p, 'disable') : onAction(p, 'enable'))}>
                {T(p.enabled ? 'personDisable' : 'personEnable')}
              </button>
              {p.enabled && (
                <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy}
                  onClick={() => window.confirm(T('personNewLinkConfirm', { name: p.name })) && onAction(p, 'regenerate')}>{T('personNewLink')}</button>
              )}
              {p.enabled && p.registeredAt && (
                <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy}
                  onClick={() => window.confirm(T('personResetConfirm', { name: p.name })) && onAction(p, 'reset_registration')}>{T('personReset')}</button>
              )}
            </div>
          )}
        </div>
      ))}
      {adding ? form(async () => { if (await onAdd(fields)) setAdding(false); })
        : <button type="button" className="uinv-btn" disabled={busy} onClick={() => { startEdit(null); setAdding(true); }}>{T('personAdd')}</button>}
    </div>
  );
}

// ── Notes for the next visit ────────────────────────────────────────

// The owner's side: write a note (optionally about one item), see which
// were done, by whom, then file them away. `onAdd({ text, itemId })` and
// `onAction(task, 'archive' | 'reopen' | 'delete')` resolve true when done.
export function OwnerTasks({ lang, tasks, items, busy, onAdd, onAction }) {
  const T = (k, v) => tr(lang, k, v);
  const [text, setText] = useState('');
  const [itemId, setItemId] = useState('');
  const open = tasks.filter(t => t.status === 'open');
  const done = tasks.filter(t => t.status === 'done' || t.status === 'blocked');
  const sorted = [...items].sort((a, b) => primaryText(lang, a.nameEn, a.nameEs).localeCompare(primaryText(lang, b.nameEn, b.nameEs)));
  const add = async () => { if (await onAdd({ text: text.trim(), itemId })) { setText(''); setItemId(''); } };
  const line = (t) => {
    const view = taskView(lang, t);
    const about = itemName(lang, items, t.itemId);
    return (
      <div className="uinv-task-text">
        <span>{view.text}</span>
        {about && <span className="uinv-meta">{T('fnItem', { name: about })}</span>}
      </div>
    );
  };
  return (
    <div className="uinv-box uinv-tasks" id="uinv-tasks">
      <h2>{T('tasksTitle')}</h2>
      <p className="uinv-help">{T('tasksHelp')}</p>
      {done.length > 0 && (
        <>
          <h3>{T('tasksDoneTitle', { n: done.length })}</h3>
          {done.map(t => (
            <div key={t.id} className={`uinv-task-row ${t.status === 'blocked' ? 'uinv-task-blocked' : 'uinv-task-done'}`}>
              {line(t)}
              <div className={t.status === 'blocked' ? 'uinv-task-why' : 'uinv-meta'}>
                {T(t.status === 'blocked' ? 'taskBlockedBy' : 'taskDoneBy', { who: t.doneBy, when: formatWhen(t.doneAt, lang) })}{t.doneNote ? ` · “${t.doneNote}”` : ''}
              </div>
              <div className="uinv-row">
                <button type="button" className="uinv-btn uinv-btn-sm uinv-btn-p" disabled={busy} onClick={() => onAction(t, 'archive')}>{T('taskArchive')}</button>
                <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy} onClick={() => onAction(t, 'reopen')}>{T('taskReopen')}</button>
              </div>
            </div>
          ))}
        </>
      )}
      {open.length > 0 && <h3>{T('tasksOpenTitle', { n: open.length })}</h3>}
      {open.map(t => (
        <div key={t.id} className="uinv-task-row">
          {line(t)}
          <div className="uinv-row">
            <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy} aria-label={T('taskDeleteAria', { text: t.text })}
              onClick={() => onAction(t, 'delete')}>{T('taskDelete')}</button>
          </div>
        </div>
      ))}
      <div className="uinv-task-form">
        <label className="uinv-field">{T('taskNew')}
          <textarea className="uinv-textarea" value={text} maxLength={500} placeholder={T('taskNewPh')} onChange={e => setText(e.target.value)} />
        </label>
        <label className="uinv-field">{T('fnItemPick')}
          <select className="uinv-select" value={itemId} onChange={e => setItemId(e.target.value)}>
            <option value="">{T('fnItemNone')}</option>
            {sorted.map(it => <option key={it.id} value={it.id}>{primaryText(lang, it.nameEn, it.nameEs)}</option>)}
          </select>
        </label>
      </div>
      <button type="button" className="uinv-btn uinv-btn-p" style={{ marginTop: 8 }} disabled={busy || !text.trim()} onClick={add}>{T('taskAdd')}</button>
    </div>
  );
}

const RESOLUTION_KEYS = { repaired: 'resRepaired', replaced: 'resReplaced', other: 'resOther' };

// The cleaning service's side: the owner's notes, each answered — "✓
// Hecho" (with an optional word) or "✗ No se pudo" (with the reason) —
// before the count can be finished; and what the owner did about recent
// damage. `onToggle(task, 'done' | 'blocked' | 'undo', note)` resolves
// true when saved.
// `compact`: step by step, the step's own line explains; no paragraph here.
export function CleanerTasks({ lang, tasks, damageNews, items, busy, onToggle, onHelp, compact = false }) {
  const T = (k, v) => tr(lang, k, v);
  // The note being written: { id, mode: 'done' | 'blocked' }.
  const [noting, setNoting] = useState(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState('');
  if (!tasks.length && !damageNews.length) return null;
  const open = tasks.filter(t => t.status === 'open');
  const toggle = async (t, action, withNote) => {
    setSaving(t.id);
    try { if (await onToggle(t, action, withNote || '')) { setNoting(null); setNote(''); } } finally { setSaving(''); }
  };
  return (
    <div className="uinv-box uinv-owner-notes uinv-has-tip" id="uinv-owner-notes">
      {tasks.length > 0 && <HelpTip lang={lang} topic="notes" onHelp={onHelp} />}
      <h2>{T('ownerNotesTitle')}</h2>
      {tasks.length > 0 && (!compact || !open.length) && <p className="uinv-help">{open.length ? T('ownerNotesHelp', { n: open.length }) : T('ownerNotesAllDone')}</p>}
      {tasks.map(t => {
        const view = taskView(lang, t);
        const about = itemName(lang, items, t.itemId);
        const done = t.status === 'done';
        const blocked = t.status === 'blocked';
        const writing = noting && noting.id === t.id ? noting.mode : '';
        return (
          <div key={t.id} id={`uinv-note-${t.id}`} className={`uinv-task-row${done ? ' uinv-task-done' : ''}${blocked ? ' uinv-task-blocked' : ''}`}>
            <div className="uinv-task-text">
              <span>{done ? '✓ ' : blocked ? '✗ ' : '📝 '}{view.text}</span>
              {view.other && <span className="uinv-area-other">{view.other}</span>}
              {about && <span className="uinv-meta">{T('fnItem', { name: about })}</span>}
              {!done && !blocked && <span className="uinv-note-status">{T('noteStatusPending')}</span>}
              {(done || blocked) && (
                <span className="uinv-meta">
                  {T(blocked ? 'taskBlockedBy' : 'taskDoneBy', { who: t.doneBy, when: formatWhen(t.doneAt, lang) })}{t.doneNote ? ` · “${t.doneNote}”` : ''}
                </span>
              )}
            </div>
            {done || blocked ? (
              <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy || !!saving} onClick={() => toggle(t, 'undo')}>{T('taskUndo')}</button>
            ) : writing ? (
              <div className="uinv-task-note">
                <input className="uinv-input" value={note} maxLength={300} placeholder={T(writing === 'blocked' ? 'taskBlockedPh' : 'taskNotePh')}
                  aria-label={T(writing === 'blocked' ? 'taskBlockedPh' : 'taskNotePh')} onChange={e => setNote(e.target.value)} />
                <div className="uinv-row">
                  <button type="button" className={`uinv-btn ${writing === 'blocked' ? 'uinv-btn-danger' : 'uinv-btn-p'}`}
                    disabled={busy || !!saving || (writing === 'blocked' && !note.trim())} onClick={() => toggle(t, writing, note.trim())}>
                    {T(writing === 'blocked' ? 'taskBlocked' : 'taskDone')}
                  </button>
                  <button type="button" className="uinv-btn" disabled={!!saving} onClick={() => { setNoting(null); setNote(''); }}>{T('cancel')}</button>
                </div>
              </div>
            ) : (
              <div className="uinv-row">
                <button type="button" className="uinv-btn uinv-btn-p" disabled={busy || !!saving} onClick={() => toggle(t, 'done')}>{saving === t.id ? '…' : T('taskDone')}</button>
                <button type="button" className="uinv-btn" disabled={busy || !!saving} onClick={() => { setNoting({ id: t.id, mode: 'done' }); setNote(''); }}>{T('taskDoneWithNote')}</button>
                <button type="button" className="uinv-btn uinv-btn-danger" disabled={busy || !!saving} onClick={() => { setNoting({ id: t.id, mode: 'blocked' }); setNote(''); }}>{T('taskBlocked')}</button>
              </div>
            )}
          </div>
        );
      })}
      {damageNews.length > 0 && (
        <>
          <h3>{T('damageNewsTitle')}</h3>
          {damageNews.map(d => (
            <div key={d.id} className="uinv-task-row uinv-task-done">
              <div className="uinv-task-text">
                <span>✓ {d.description}</span>
                <span className="uinv-meta">
                  {[d.resolution ? T(RESOLUTION_KEYS[d.resolution]) : T('resResolved'), primaryText(lang, d.itemNameEn, d.itemNameEs), formatWhen(d.resolvedAt, lang)].filter(Boolean).join(' · ')}
                </span>
                {d.ownerReply && <span className="uinv-owner-reply">💬 {d.ownerReply}</span>}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

// ── Closing a damage report (owner) ─────────────────────────────────

// `item` is the report's item (if still on the list). `onResolve({
// resolution, reply, restoreCount })` resolves true when done.
export function ResolveDamage({ lang, damage, item, busy, onResolve }) {
  const T = (k, v) => tr(lang, k, v);
  const [open, setOpen] = useState(false);
  const [resolution, setResolution] = useState('');
  const [reply, setReply] = useState('');
  const short = item && item.currentCount < item.baselineCount;
  const [restore, setRestore] = useState(false);
  const pick = (r) => { setResolution(r); if (r === 'replaced' && short) setRestore(true); };
  if (!open) return <button type="button" className="uinv-btn" disabled={busy} onClick={() => setOpen(true)}>{T('damageResolve')}</button>;
  return (
    <div className="uinv-resolve">
      <div className="uinv-field">{T('resHow')}
        <div className="uinv-row" role="radiogroup" aria-label={T('resHow')}>
          {['repaired', 'replaced', 'other'].map(r => (
            <button key={r} type="button" role="radio" aria-checked={resolution === r} className={`uinv-btn uinv-btn-sm${resolution === r ? ' uinv-on' : ''}`} onClick={() => pick(r)}>{T(RESOLUTION_KEYS[r])}</button>
          ))}
        </div>
      </div>
      {short && (
        <label className="uinv-check">
          <input type="checkbox" checked={restore} onChange={e => setRestore(e.target.checked)} />
          <span>{T('resRestore', { name: primaryText(lang, item.nameEn, item.nameEs), a: item.currentCount, b: item.baselineCount })}</span>
        </label>
      )}
      <label className="uinv-field">{T('resReply')}
        <textarea className="uinv-textarea" value={reply} maxLength={1000} placeholder={T('resReplyPh')} onChange={e => setReply(e.target.value)} />
      </label>
      <div className="uinv-row">
        <button type="button" className="uinv-btn uinv-btn-p" disabled={busy}
          onClick={async () => { if (await onResolve({ resolution, reply: reply.trim(), restoreCount: !!(short && restore) })) setOpen(false); }}>{T('resSave')}</button>
        <button type="button" className="uinv-btn" disabled={busy} onClick={() => setOpen(false)}>{T('cancel')}</button>
      </div>
    </div>
  );
}

// ── What waits for the owner ────────────────────────────────────────

// `rows`: [{ key, icon, label, n }] with n > 0; `onJump(key)`.
export function PendingInbox({ lang, rows, onJump }) {
  const T = (k, v) => tr(lang, k, v);
  const shown = rows.filter(r => r.n > 0);
  return (
    <div className={`uinv-box uinv-inbox${shown.length ? '' : ' uinv-inbox-clear'}`}>
      <h2>{T('inboxTitle', { n: shown.reduce((s, r) => s + r.n, 0) })}</h2>
      {!shown.length && <p className="uinv-help" style={{ margin: 0 }}>{T('inboxClear')}</p>}
      {shown.length > 0 && (
        <div className="uinv-inbox-rows">
          {shown.map(r => (
            <button key={r.key} type="button" className="uinv-inbox-row" onClick={() => onJump(r.key)}>
              <span aria-hidden="true">{r.icon}</span>
              <span className="uinv-inbox-label">{r.label}</span>
              <span className="uinv-area-count">{r.n}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// For the owner, near the top of the unit's inventory: when the cleaning
// service last opened the checklist, and who — through their own link
// (`people`, last_seen_at) or the unit's general link (`link`, with the
// name typed on that phone). Says so when no count was completed since.
// "Ver cada persona" lists everyone's last open. Nothing when there is
// no link of any kind yet.
export function LastOpenedLine({ lang, link, people, lastCheck }) {
  const T = (k, v) => tr(lang, k, v);
  const opens = [
    ...(people || []).filter(p => p.enabled || p.lastSeenAt).map(p => ({ key: p.id, who: p.name, at: p.lastSeenAt || null })),
    ...(link && (link.enabled || link.lastOpenedAt) ? [{
      key: 'link', at: link.lastOpenedAt || null,
      who: link.lastOpenedName ? T('openedGeneral', { name: link.lastOpenedName }) : T('openedSomeone'),
    }] : []),
  ];
  if (!opens.length) return null;
  const seen = opens.filter(o => o.at).sort((a, b) => (a.at < b.at ? 1 : -1));
  if (!seen.length) return <p className="uinv-last uinv-opened">{T('openedNever')}</p>;
  const last = seen[0];
  const notDone = !lastCheck || (lastCheck.createdAt && lastCheck.createdAt < last.at);
  return (
    <div className="uinv-last uinv-opened">
      <span>{T('openedLast', { who: last.who, ago: formatAgo(last.at, lang), when: formatWhen(last.at, lang) })}</span>
      {notDone && <span className="uinv-opened-open"> {T('openedNotDone')}</span>}
      {opens.length > 1 && (
        <details className="uinv-opened-each">
          <summary>{T('openedEach')}</summary>
          <ul>
            {[...seen, ...opens.filter(o => !o.at)].map(o => (
              <li key={o.key}><strong>{o.who}</strong>: {o.at ? `${formatAgo(o.at, lang)} (${formatWhen(o.at, lang)})` : T('openedEachNever')}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
