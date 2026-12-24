// SharedInventoryView — the cleaning service's page, reached from the
// unit's share link (/?inventory=<token>) with no login. Shows the unit's
// items by area with the expected (baseline) count, and lets the person
// correct the count and leave a note per item. Nothing else: no adding,
// deleting, history or owner details — the server's /shared routes don't
// offer them. Something found that isn't on the list can be proposed; it
// joins the inventory only if the owner approves it. Damage can be
// reported with photos, and finishing the count asks about it first.
//
// Rendered by main.jsx instead of the app, so it carries its own styles
// and language switch and must not use useApp() or anything else that
// needs the app shell.
//
// This page is used on a phone, standing in the apartment, usually in
// one long pass. So: counts that haven't been saved are kept in the
// browser and restored if the page is reloaded or the phone drops the
// tab; messages appear pinned at the bottom, where they are seen however
// far the list is scrolled; and the Save button only appears when there
// is something to save.

import React, { useCallback, useEffect, useRef, useState } from "react";
import { api, setApiLang } from "../../../core/api";
import { tr, primaryText, parseCountInput, diffFromBaseline, tallyDiffs, groupByArea, noteForViewer, formatWhen, API_BASE } from "../strings";
import { DiffSummary } from "../components/DiffMarks";
import { ItemList, Toast, ViewSwitch, FilterBar, useAreaFolding, areaKey } from "../components/ItemList";
import { CountComplete, LastCheckLine } from "../components/CountComplete";
import { ProposeItemForm, PendingProposals } from "../components/Proposals";
import { DamageForm, DamageList } from "../components/Damages";
import { ItemPhotos, ProofPhotos } from "../components/Photos";
import { VideoRecorder, formatDuration, formatMb, MAX_VIDEO_SECONDS } from "../components/Video";
import { CleanerIntro, CleanerHelp, HelpTip } from "../components/CleanerHelp";
import { FunctionCheckList, labelOf as fnLabelOf } from "../components/FunctionChecks";
import { CleanerTasks, taskView } from "../components/OwnerService";
import { PendingSummary } from "../components/PendingSummary";
import { ApartmentCheck, AreaProblem } from "../components/AreaChecklist";
import { StepNav, StepFooter, MoreMenu } from "../components/Steps";
import CheckoutReports from "../components/Reports";
import { HistoryList } from "../components/History";
import { UINV_CSS } from "../styles";
import { HUB_KEY, hubUrl, saveInWhatsappHref } from "./CleanerHubView";

const NAME_KEY = 'kai_inventory_name';
// This page's own language choice. Deliberately not the app's `kai_lang`:
// an owner who uses the app in English and opens the link on the same
// phone must not turn the cleaning service's page English.
const LANG_KEY = 'kai_inventory_lang';
// Set once the welcome card has been closed on this phone.
const INTRO_KEY = 'kai_inventory_intro_seen';
const DRAFT_KEY = 'kai_inventory_draft:';
// The comment on the areas being written this visit, per link.
const AREAS_NOTE_KEY = 'kai_inventory_areas_note:';
// By area: the problems written this visit ({ [areaKey]: { areaEn, areaEs, status, note } }).
const AREA_NOTES_KEY = 'kai_inventory_area_notes:';
// 'steps' (one step at a time, the default) or 'page' (everything at once).
const LAYOUT_KEY = 'kai_inventory_layout';
// Unsaved counts older than this are dropped rather than restored: the
// unit has likely been counted again since.
const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const readStored = (key) => { try { return localStorage.getItem(key) || ''; } catch (_e) { return ''; } };
const writeStored = (key, value) => { try { localStorage.setItem(key, value); } catch (_e) { /* ignore */ } };
const dropStored = (key) => { try { localStorage.removeItem(key); } catch (_e) { /* ignore */ } };

// Spanish unless the person has switched this page to English before.
// The phone's own language is not consulted: the people who count work
// in Spanish, whatever their phone is set to.
const initialLang = () => (readStored(LANG_KEY) === 'en' ? 'en' : 'es-CO');

// The unsaved counts kept for this link, limited to items that still
// exist and still differ from what the server has.
const restoreDraft = (token, items) => {
  let stored;
  try { stored = JSON.parse(readStored(DRAFT_KEY + token) || 'null'); } catch (_e) { stored = null; }
  if (!stored || !stored.draft || Date.now() - Date.parse(stored.at) > DRAFT_MAX_AGE_MS) return {};
  const kept = {};
  for (const it of items) {
    const v = stored.draft[it.id];
    if (!v || typeof v.count !== 'string' || typeof v.note !== 'string') continue;
    // A note counts as edited if it was marked so, or (older drafts)
    // differs from both languages of the saved note.
    const edited = v.noteEdited === true
      || (v.noteEdited === undefined && v.note !== it.currentNote && v.note !== (it.currentNoteTranslation || ''));
    if (v.count !== String(it.currentCount) || edited) kept[it.id] = { count: v.count, note: v.note, noteEdited: edited };
  }
  return kept;
};

export default function SharedInventoryView({ token }) {
  const [lang, setLang] = useState(initialLang);
  // This page's language is also the one the server answers in.
  setApiLang(lang);
  const T = (k, v) => tr(lang, k, v);
  const base = `${API_BASE}/shared/${encodeURIComponent(token)}`;

  const [state, setState] = useState({ kind: 'loading' });
  // Counts and notes as typed, keyed by item id, until saved.
  const [draft, setDraft] = useState({});
  const [name, setName] = useState(() => readStored(NAME_KEY));
  // A name kept from an earlier visit shows as one line ("👤 Luz ·
  // ✏️ Cambiar") instead of the box.
  const [nameLocked, setNameLocked] = useState(() => !!readStored(NAME_KEY).trim());
  // A registered cleaner's other apartments (from "Mis apartamentos"),
  // for switching between them from here; null until known.
  const [myUnits, setMyUnits] = useState(null);
  const myHub = readStored(HUB_KEY);
  useEffect(() => {
    if (!myHub || !(state.cleaner && state.cleaner.registered)) return;
    let live = true;
    api.get(`${API_BASE}/cleaner/${encodeURIComponent(myHub)}`)
      .then(d => { if (live) setMyUnits(d.units || []); }, () => {});
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myHub, state.cleaner && state.cleaner.registered]);
  // Registering from a personal WhatsApp link: { name, busy, err, done }.
  // The comment on the areas, sent with the completed count; kept on the
  // phone until then.
  const [areasNote, setAreasNoteState] = useState(() => readStored(AREAS_NOTE_KEY + token));
  const setAreasNote = (v) => { setAreasNoteState(v); writeStored(AREAS_NOTE_KEY + token, v); };
  const [areaNotes, setAreaNotesState] = useState(() => { try { return JSON.parse(readStored(AREA_NOTES_KEY + token) || '{}') || {}; } catch (_e) { return {}; } });
  const setAreaNotes = (fn) => setAreaNotesState(prev => { const next = typeof fn === 'function' ? fn(prev) : fn; writeStored(AREA_NOTES_KEY + token, JSON.stringify(next)); return next; });
  const [reg, setReg] = useState({ name: '', email: '', phone: null, busy: false, err: '', done: null });
  const [search, setSearch] = useState('');
  // Areas whose every item is shown in the ★ view ("Ver todos los
  // artículos" by the area's button), by key. Off by default.
  const [shownAreas, setShownAreas] = useState(() => new Set());
  const toggleShownArea = (key) => setShownAreas(prev => { const next = new Set(prev); if (next.has(key)) next.delete(key); else next.add(key); return next; });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [proposing, setProposing] = useState(false);
  // The damage form: null when closed, else { preset } — the item it was
  // opened from, if any. `seq` remounts it for each opening.
  const [damaging, setDamaging] = useState(null);
  // Which items to list: null until the person picks, which means "the
  // ones to count at every checkout, if the owner flagged any".
  const [view, setView] = useState(null);
  // One step at a time (the default) or the whole page at once; and the
  // step on screen (null: the first one with something left).
  const [layout, setLayoutState] = useState(() => (readStored(LAYOUT_KEY) === 'page' ? 'page' : 'steps'));
  const setLayout = (v) => { setLayoutState(v); writeStored(LAYOUT_KEY, v); window.scrollTo(0, 0); };
  const [stepKey, setStepKey] = useState(null);
  // When the step on screen gets done, the page moves on to the next one:
  // each render leaves the check in `autoNext.current`; the effect runs it.
  const autoNext = useRef(null);
  const stepLeftBefore = useRef({});
  useEffect(() => { if (autoNext.current) autoNext.current(); });
  // With nothing marked ★, the whole list is folded away until asked for:
  // only what's required shows by default.
  const [showAllList, setShowAllList] = useState(false);
  const folding = useAreaFolding();
  // The areas without ★ items, listed after those to count: one line
  // each, folded, opened only to report something.
  const otherFolding = useAreaFolding(true);
  // The history section: closed (''), 'reports' or 'changes'; and the
  // changes once fetched.
  const [histTab, setHistTab] = useState('');
  const [history, setHistory] = useState(null);
  // Fetched when "Todos los cambios" is open, and again after a count is
  // completed (it adds to the history).
  const lastCheckId = state.lastCheck ? state.lastCheck.id : '';
  useEffect(() => { setHistory(null); }, [lastCheckId]);
  useEffect(() => {
    if (histTab !== 'changes' || history !== null) return undefined;
    let live = true;
    api.get(`${base}/history`).then(d => { if (live) setHistory({ events: d.events || [], checks: d.checks || [] }); })
      .catch(e => { if (live) { setHistory({ events: [], checks: [] }); setMsg({ err: true, text: e?.message || String(e) }); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [histTab, history]);
  const nameRef = useRef(null);
  // Set once the first load has put any restored draft in place; until
  // then the empty starting draft must not overwrite the stored one.
  const hydrated = useRef(false);

  const load = async () => {
    // The name typed on this phone goes along, so the owner sees who
    // last opened the checklist through the general link.
    const savedName = readStored(NAME_KEY);
    const d = await api.get(savedName ? `${base}?name=${encodeURIComponent(savedName)}` : base);
    const items = d.items || [];
    setState({ kind: 'ready', unit: d.unit || {}, items, lastCheck: d.lastCheck || null, proposals: d.proposals || [], damages: d.damages || [],
      // Whether the server takes item photos (optional), and how many each
      // item already has from this visit.
      proofEnabled: d.proofEnabled === true, proofCounts: d.proofCounts || {},
      // Whether a video of the apartment is required to finish, and this
      // visit's video(s).
      videoRequired: d.videoRequired === true, videos: d.videos || [], suggestEnabled: d.suggestEnabled === true,
      // The owner's working checks, and this visit's answers ({ [id]: { status, note, by } }).
      functionChecks: d.functionChecks || [], functionAnswers: d.functionAnswers || {}, functionProofCounts: d.functionProofCounts || {},
      // A personal link's person ({ name }) or null; every open damage
      // report; how the owner closed recent ones; the owner's notes.
      person: d.person || null, openDamages: d.openDamages || [], damageNews: d.damageNews || [], tasks: d.tasks || [],
      // Confirmations of ★ items made since then belong to this visit.
      ackSince: d.ackSince || '',
      // Each person does their own visit (items carry the last count: last*).
      perVisitor: !!d.perVisitor,
      // Added by WhatsApp number: { registered } (see the registration card).
      cleaner: d.cleaner || null,
      // How the owner wants the areas confirmed: 'each' or 'all' at once.
      areaMode: d.areaMode === 'all' ? 'all' : 'each',
      // Areas the owner let off confirming; every other must be.
      areasExempt: d.areasExempt || [] });
    if (d.person && d.person.name) setName(d.person.name);
    // The language the owner picked for this person, unless they have
    // chosen one on this phone themselves.
    if (d.person && d.person.lang && !readStored(LANG_KEY)) setLang(d.person.lang === 'en' ? 'en' : 'es-CO');
    folding.decide(items.length);
    return items;
  };
  useEffect(() => {
    load().then(items => {
      const kept = restoreDraft(token, items);
      const n = Object.keys(kept).length;
      hydrated.current = true;
      if (n) { setDraft(kept); setMsg({ text: tr(lang, 'draftRestored', { n }) }); }
    }).catch(e => setState({ kind: 'error', notFound: e?.status === 404, text: e?.message || String(e) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Keep unsaved counts in the browser as they are typed.
  useEffect(() => {
    if (!hydrated.current) return;
    if (Object.keys(draft).length) writeStored(DRAFT_KEY + token, JSON.stringify({ at: new Date().toISOString(), draft }));
    else dropStored(DRAFT_KEY + token);
  }, [draft, token]);

  // A success message clears itself; an error stays until dismissed.
  useEffect(() => {
    if (!msg || msg.err) return undefined;
    const id = setTimeout(() => setMsg(null), 5000);
    return () => clearTimeout(id);
  }, [msg]);

  const changeLang = (next) => { setLang(next); writeStored(LANG_KEY, next); };
  // First visit on this phone: a short welcome. The full guide opens from
  // the ❓ button any time.
  const [showIntro, setShowIntro] = useState(() => !readStored(INTRO_KEY));
  // The guide: null (closed), 'all', or the key of one part of it (a
  // section's own ❓ opens just that part).
  const [helpTopic, setHelpTopic] = useState(null);
  const openHelp = useCallback((topic) => setHelpTopic(topic || 'all'), []);
  const dismissIntro = () => { setShowIntro(false); writeStored(INTRO_KEY, '1'); };
  const closeHelp = useCallback(() => setHelpTopic(null), []);

  const shell = (children) => (
    <div className="uinv uinv-page">
      {/* The app's global stylesheet isn't loaded on this page, so the
          browser's default body margin is reset here. */}
      <style>{`body{margin:0;background:#f7f3e9}${UINV_CSS}`}</style>
      <div className="uinv-page-inner">{children}</div>
    </div>
  );

  if (state.kind === 'loading') return shell(<p className="uinv-sub">{T('loading')}</p>);
  if (state.kind === 'error') {
    return shell(<div className="uinv-msg uinv-msg-err">{state.notFound ? T('linkInactive') : state.text}</div>);
  }

  const { unit, items, lastCheck, proposals, damages, proofEnabled, proofCounts, videoRequired, videos, suggestEnabled, functionChecks, functionAnswers, person, openDamages, damageNews, tasks, functionProofCounts, ackSince, areasExempt, cleaner, areaMode, perVisitor } = state;
  // Their "Mis apartamentos" page, when this phone registered.
  const hubToken = readStored(HUB_KEY);
  // The note box shows the note in this person's language (see
  // noteForViewer). Only a note they actually changed is sent back, so a
  // note merely shown in translation is never overwritten by it.
  const baseNote = (it) => noteForViewer(lang, it).text;
  const typed = (it) => {
    const d = draft[it.id];
    if (!d) return { count: String(it.currentCount), note: baseNote(it) };
    return d.noteEdited ? d : { ...d, note: baseNote(it) };
  };
  const noteChanged = (it) => { const d = draft[it.id]; return !!d && !!d.noteEdited && d.note !== baseNote(it); };
  const isDirty = (it) => {
    const v = draft[it.id];
    return !!v && (v.count !== String(it.currentCount) || noteChanged(it));
  };
  const dirtyItems = items.filter(isDirty);
  // Judged by the count as typed, so a row lights up as soon as its
  // number leaves the expected one.
  const diffOf = (it) => diffFromBaseline(it, draft[it.id]?.count);
  const setTyped = (it, field, value) => {
    if (msg && msg.err) setMsg(null);
    // A note typed back to what is saved is no longer an edit.
    setDraft(prev => ({ ...prev, [it.id]: { ...typed(it), [field]: value, ...(field === 'note' ? { noteEdited: value !== baseNote(it) } : {}) } }));
  };

  // Everything sent from this page carries the person's name. False,
  // with the name box brought into view, when it hasn't been filled in.
  const haveName = () => {
    if (name.trim()) return true;
    setMsg({ err: true, text: T('nameNeeded') });
    // The name box is at the top, usually far off screen by now.
    if (nameRef.current) { nameRef.current.scrollIntoView({ block: 'center' }); nameRef.current.focus({ preventScroll: true }); }
    return false;
  };
  // The unsaved counts as the server takes them, or null (with the
  // reason shown) when the name is missing or a count isn't a number.
  const pendingUpdates = () => {
    if (!haveName()) return null;
    const updates = [];
    for (const it of dirtyItems) {
      const count = parseCountInput(draft[it.id].count);
      if (count == null) { setMsg({ err: true, text: T('countInvalid') }); return null; }
      updates.push({ itemId: it.id, count, ...(noteChanged(it) ? { note: draft[it.id].note } : {}) });
    }
    return updates;
  };
  const send = async (path, body, okText) => {
    setBusy(true); setMsg(null);
    try {
      writeStored(NAME_KEY, name.trim());
      // The page language tells the server which language notes are in.
      await api.post(`${base}/${path}`, { name: name.trim(), lang, ...body });
      setDraft({});
      await load();
      setMsg({ text: okText });
      return true;
    } catch (e) {
      setMsg({ err: true, text: e?.message || String(e) });
      return false;
    } finally { setBusy(false); }
  };
  const save = () => {
    const updates = pendingUpdates();
    if (updates) send('counts', { updates }, T('sharedSaved'));
  };
  // Marks the count as complete, saving anything unsaved with it. The
  // Count complete box has already asked about damage by the time this
  // runs; the server attaches this visit's damage reports to the record.
  const complete = async () => {
    const updates = pendingUpdates();
    if (!updates) return undefined;
    // General mode: one comment on the apartment; by area: each area's problem.
    const note = state.areaMode === 'all' ? areasNote.trim() : '';
    const perArea = state.areaMode === 'all' ? [] : Object.values(areaNotes).filter(a => a && a.note);
    const ok = await send('checks', { updates, ...(note ? { areasNote: note } : {}), ...(perArea.length ? { areaNotes: perArea } : {}) }, T('countDoneSaved'));
    if (ok) { setAreasNote(''); setAreaNotes({}); }
    return ok;
  };
  // Sends a damage report (with its photos) to the owner. Unsaved counts
  // are left as they are.
  const reportDamage = async (damage) => {
    if (!haveName()) return false;
    setBusy(true); setMsg(null);
    try {
      writeStored(NAME_KEY, name.trim());
      const d = await api.post(`${base}/damages`, { name: name.trim(), damage });
      setState(prev => ({ ...prev, damages: [d.damage, ...(prev.damages || [])] }));
      setMsg({ text: T('damageSent') });
      return true;
    } catch (e) {
      setMsg({ err: true, text: e?.message || String(e) });
      return false;
    } finally { setBusy(false); }
  };
  // The owner's photos of an item, to recognise it by. View only here.
  const photoStore = {
    load: async (it) => (await api.get(`${base}/items/${encodeURIComponent(it.id)}/photos`)).photos || [],
    // Just the primary photo, shown on the card.
    loadFirst: async (it) => (await api.get(`${base}/items/${encodeURIComponent(it.id)}/photos?first=1`)).photos || [],
  };
  const photosFor = (it) => (it.photoCount > 0
    ? <ItemPhotos lang={lang} item={it} store={photoStore} showLabel="photosShowRef" onCount={() => {}} onError={e => setMsg({ err: true, text: e?.message || String(e) })} />
    : null);

  // Item photos, taken at this checkout: optional, offered on the ★ items
  // and on any item that is off its count or has a note — the missing or
  // damaged ones a photo helps most with. Saved as each is taken.
  // Each person's photos are their own: on the unit's general link the
  // server tells them apart by the name typed.
  const whoQ = () => (name.trim() ? `?name=${encodeURIComponent(name.trim())}` : '');
  const proofUrl = (it) => `${base}/items/${encodeURIComponent(it.id)}/proof`;
  const proofStore = {
    load: async (it) => (await api.get(proofUrl(it) + whoQ())).photos || [],
    add: (it, data) => api.post(proofUrl(it), { name: name.trim(), photo: data }),
    remove: (it, photo) => api.del(`${proofUrl(it)}/${encodeURIComponent(photo.id)}${whoQ()}`, {}),
  };
  // A working check's photos: the owner's examples, and the ones taken now.
  const fnUrl = (s, part) => `${base}/functions/${encodeURIComponent(s.id.slice(3))}/${part}`;
  const fnPhotos = {
    load: async (s) => (await api.get(fnUrl(s, 'photos'))).photos || [],
    loadFirst: async (s) => (await api.get(`${fnUrl(s, 'photos')}?first=1`)).photos || [],
    proofLoad: async (s) => (await api.get(fnUrl(s, 'proof') + whoQ())).photos || [],
    proofAdd: (s, data) => { if (!haveName()) return Promise.reject(new Error(T('nameNeeded'))); writeStored(NAME_KEY, name.trim()); return api.post(fnUrl(s, 'proof'), { name: name.trim(), photo: data }); },
    proofRemove: (s, photo) => api.del(`${fnUrl(s, 'proof')}/${encodeURIComponent(photo.id)}${whoQ()}`, {}),
  };
  const setProofCount = (it, n) => setState(prev => ({ ...prev, proofCounts: { ...prev.proofCounts, [it.id]: n } }));
  // Remounted after each completed count, so the next visit starts empty.
  const proofFor = (it) => (proofEnabled && (it.countRequired || diffOf(it) !== 0 || !!typed(it).note || (proofCounts[it.id] || 0) > 0)
    ? <ProofPhotos key={`${it.id}:${lastCheck ? lastCheck.id : ''}`} lang={lang} item={it} count={proofCounts[it.id] || 0} store={proofStore}
        onCount={setProofCount} onError={e => setMsg({ err: true, text: e?.message || String(e) })} />
    : null);

  // The checkout video: required to finish when the server asks for it.
  const videosUrl = `${base}/videos`;
  const videoStart = (meta) => api.post(videosUrl, { name: name.trim(), ...meta });
  const videoFinish = async (id) => (await api.post(`${videosUrl}/${encodeURIComponent(id)}/done`, {})).video;
  const videoUploaded = (video) => {
    writeStored(NAME_KEY, name.trim());
    setState(prev => ({ ...prev, videos: [...(prev.videos || []), video] }));
    setMsg({ text: T('videoSent') });
  };
  const removeVideo = async (video) => {
    if (!window.confirm(T('videoDeleteConfirm'))) return;
    try {
      await api.del(`${videosUrl}/${encodeURIComponent(video.id)}`, {});
      setState(prev => ({ ...prev, videos: (prev.videos || []).filter(v => v.id !== video.id) }));
    } catch (e) { setMsg({ err: true, text: e?.message || String(e) }); }
  };
  const videoDone = !videoRequired || videos.length > 0;
  // True when the video is in (or not asked for). Otherwise says so and
  // takes the person to the video box.
  const haveVideo = () => {
    if (videoDone) return true;
    setMsg({ err: true, text: T('videoMissing') });
    reveal('uinv-video', 'start');
    return false;
  };
  const openDamage = (preset, description) => setDamaging({ preset: preset || null, description: description || '', seq: Date.now() });
  // The owner's notes: answered done (with an optional word) or
  // couldn't-do (with the reason), or the answer taken back.
  const toggleTask = async (task, action, note) => {
    if (!haveName()) return false;
    setMsg(null);
    try {
      writeStored(NAME_KEY, name.trim());
      const body = action === 'undo' ? { done: false } : action === 'blocked' ? { blocked: true, note } : { done: true, note };
      const d = await api.post(`${base}/tasks/${encodeURIComponent(task.id)}`, { name: name.trim(), ...body });
      setState(prev => ({ ...prev, tasks: prev.tasks.map(t => (t.id === task.id ? d.task : t)) }));
      return true;
    } catch (e) {
      setMsg({ err: true, text: e?.message || String(e) });
      return false;
    }
  };
  const openDamageOf = (it) => openDamages.find(d => d.itemId === it.id) || damages.find(d => d.itemId === it.id && d.status !== 'resolved');
  // Working checks: each answered "works" / "doesn't work" (saved at once).
  const fnLeft = functionChecks.filter(c => !functionAnswers[c.id]);
  const answerFunction = async (check, status, batteries = false) => {
    if (!haveName()) return false;
    setMsg(null);
    try {
      writeStored(NAME_KEY, name.trim());
      const d = await api.post(`${base}/functions/${encodeURIComponent(check.id)}`, { name: name.trim(), status, ...(batteries ? { batteries: true } : {}) });
      setState(prev => ({ ...prev, functionAnswers: { ...prev.functionAnswers, [check.id]: d.answer } }));
      // Works: on to the next one still to answer (a failure opens the
      // damage report instead). After the last, to "Siguiente".
      if (status === 'ok') {
        const nextCheck = functionChecks.find(c => c.id !== check.id && !functionAnswers[c.id]);
        setTimeout(() => {
          const el = nextCheck ? document.getElementById(`uinv-fn-${nextCheck.id}`) : null;
          if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }, 120);
      }
      return true;
    } catch (e) {
      setMsg({ err: true, text: e?.message || String(e) });
      return false;
    }
  };
  // "✓ Probé todo y funciona": every check not yet answered, as working.
  const allFunctionsOk = async () => {
    if (!haveName()) return false;
    setMsg(null); setBusy(true);
    try {
      writeStored(NAME_KEY, name.trim());
      const d = await api.post(`${base}/functions`, { name: name.trim() });
      setState(prev => ({ ...prev, functionAnswers: { ...prev.functionAnswers, ...(d.answers || {}) } }));
      return true;
    } catch (e) {
      setMsg({ err: true, text: e?.message || String(e) });
      return false;
    } finally { setBusy(false); }
  };
  // ★ items: each must be confirmed this visit — counted and checked for
  // damage or missing — before the count can be finished. Confirming
  // saves the count (and note) as typed with it.
  const isAcked = (it) => !!it.checkedAt && (!ackSince || it.checkedAt >= ackSince);
  // Every ★ item is answered on its own: "✓ Está bien" or "✗ Problema".
  const inRequiredArea = (it) => !areasExempt.some(x => (x.areaEn || '') === (it.areaEn || '') && (x.areaEs || '') === (it.areaEs || ''));
  const unacked = items.filter(it => it.countRequired && !isAcked(it));
  const goToNextStar = () => { if (unacked.length) { setSearch(''); goToItem(unacked[0]); } };
  // A ★ item just marked: its area folds once all its ★ items are, and —
  // `move` — the page goes on to the next one to mark (or, after the
  // last, to "🏠 ¿Todo bien en el apartamento?").
  const afterStar = (it, move) => {
    const k = areaKey(it.areaEn, it.areaEs);
    const left = unacked.filter(x => x.id !== it.id);
    if (!left.some(x => areaKey(x.areaEn, x.areaEs) === k)) foldOf(k).close(k);
    if (!move) return;
    if (left.length) goToItem(left[0]);
    else setTimeout(() => { const el = document.getElementById('uinv-area-check'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 120);
  };
  const confirmItems = async (list, undo = false) => {
    if (!haveName()) return false;
    const payload = [];
    for (const { it, count, status } of list) {
      if (undo) { payload.push({ itemId: it.id }); continue; }
      // No count given: confirmed as it stands (nothing changed on it).
      const n = count === undefined ? undefined : parseCountInput(count);
      if (count !== undefined && n == null) { setMsg({ err: true, text: T('countInvalid') }); return false; }
      payload.push({ itemId: it.id, ...(n !== undefined ? { count: n } : {}), ...(noteChanged(it) ? { note: draft[it.id].note } : {}), ...(status ? { status } : {}) });
    }
    setBusy(true); setMsg(null);
    try {
      writeStored(NAME_KEY, name.trim());
      const d = await api.post(`${base}/acks`, { name: name.trim(), lang, items: payload, ...(undo ? { undo: true } : {}) });
      const fresh = new Map((d.items || []).map(r => [r.id, r]));
      setState(prev => ({ ...prev, items: prev.items.map(r => fresh.get(r.id) || r) }));
      if (!undo) setDraft(prev => { const next = { ...prev }; for (const { it } of list) delete next[it.id]; return next; });
      return true;
    } catch (e) {
      setMsg({ err: true, text: e?.message || String(e) });
      return false;
    } finally { setBusy(false); }
  };
  const goToItem = (it) => {
    const k = areaKey(it.areaEn, it.areaEs);
    folding.open(k);
    // Step by step: ★ items are in the areas step, the rest in the whole inventory.
    if (steps) { if (!it.countRequired) { setView('all'); setShowAllList(true); } setStepKey(it.countRequired ? 'areas' : 'inventory'); }
    setTimeout(() => { const el = document.getElementById(`uinv-item-${it.id}`); if (el) el.scrollIntoView({ block: 'center' }); }, 80);
  };
  // "🏠 ¿Todo bien en el apartamento?" not answered yet: says so and goes there.
  const haveApt = () => {
    if (!unacked.length && !areasLeft.length) return true;
    if (unacked.length) {
      setMsg({ err: true, text: T('aptOpenMissing', { n: unacked.length }) });
      goToNextStar();
      return false;
    }
    setMsg({ err: true, text: T('aptMissing') });
    goToAreaCheck();
    return false;
  };
  const ackFor = (it) => {
    if (!it.countRequired) return null;
    // Confirmed — unless the number or note was changed since: then the
    // button comes back to confirm the new one.
    if (isAcked(it) && !isDirty(it)) {
      const ok = it.checkedStatus === 'ok';
      return (
        <div className={`uinv-ack ${ok ? 'uinv-ack-ok' : 'uinv-ack-issue'}`}>
          <span>{T(ok ? 'ackDoneOk' : 'ackDoneIssue', { who: it.checkedBy })}</span>
          <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy} onClick={() => confirmItems([{ it }], true)}>{T('taskUndo')}</button>
        </div>
      );
    }
    // Not answered yet: "✓ Está bien" (or, with a different number or an
    // open damage report, "✓ Revisado (con faltante o daño)"), or "✗ Problema",
    // which also opens the damage report for it.
    const allThere = diffOf(it) === 0 && !openDamageOf(it);
    return (
      <div className="uinv-ack uinv-ack-two">
        <button type="button" className={`uinv-btn uinv-ack-btn${allThere ? ' uinv-btn-ok' : ' uinv-btn-warn'}`} disabled={busy}
          onClick={async () => { if (await confirmItems([{ it, count: typed(it).count }])) afterStar(it, true); }}>{T(allThere ? 'ackOk' : 'ackBtnIssue')}</button>
        <button type="button" className="uinv-btn uinv-btn-danger uinv-ack-problem" disabled={busy}
          onClick={async () => { if (await confirmItems([{ it, count: typed(it).count, status: 'issue' }])) { afterStar(it, false); openDamage(it); } }}>{T('ackProblem')}</button>
      </div>
    );
  };
  // The owner's notes still to answer; true when there are none (otherwise
  // says so and goes to them).
  const tasksLeft = tasks.filter(t => t.status === 'open');
  const haveTasks = () => {
    if (!tasksLeft.length) return true;
    setMsg({ err: true, text: T('tasksMissing', { n: tasksLeft.length }) });
    reveal('uinv-owner-notes', 'start');
    return false;
  };
  // True when every working check has an answer. Otherwise says so and
  // takes the person to the first one left.
  const haveFunctions = () => {
    if (!fnLeft.length) return true;
    setMsg({ err: true, text: T('fnMissing', { n: fnLeft.length }) });
    reveal('uinv-functions', 'start');
    return false;
  };
  // Sends an item that isn't on the list to the owner for approval.
  // Unsaved counts are left as they are: this doesn't touch the list.
  const propose = async (item) => {
    if (!haveName()) return false;
    setBusy(true); setMsg(null);
    try {
      writeStored(NAME_KEY, name.trim());
      const d = await api.post(`${base}/proposals`, { name: name.trim(), item });
      setState(prev => ({ ...prev, proposals: [...(prev.proposals || []), d.proposal] }));
      setMsg({ text: T('proposeSent') });
      return true;
    } catch (e) {
      setMsg({ err: true, text: e?.message || String(e) });
      return false;
    } finally { setBusy(false); }
  };
  const discard = () => {
    if (window.confirm(T('discardConfirm', { n: dirtyItems.length }))) { setDraft({}); setMsg(null); }
  };

  const requiredItems = items.filter(it => it.countRequired);
  const showing = requiredItems.length ? (view || 'required') : 'all';
  // Every area must be confirmed at each visit ("✓ Todo bien en esta
  // área"), unless the owner let it off; confirming an area confirms all
  // its items. The ★ view shows only ★ items, but still lists such an
  // area when it has none (its heading and the button), so it can be
  // confirmed. Areas let off have no button.
  const allGroups = groupByArea(items, lang);
  const groupByKey = new Map(allGroups.map(g => [g.key, g]));
  const isExempt = (g) => areasExempt.some(x => (x.areaEn || '') === (g.areaEn || '') && (x.areaEs || '') === (g.areaEs || ''));
  const areaConfirmed = (key) => { const g = groupByKey.get(key); return !!g && g.items.every(isAcked); };
  const listGroups = allGroups.filter(g => !isExempt(g));
  const plainAreaKeys = new Set(listGroups.filter(g => !g.items.some(it => it.countRequired)).map(g => g.key));
  // A search looks through everything in the unit, whichever view is on.
  const needle = search.trim().toLowerCase();
  const visible = needle
    ? items.filter(it => `${it.nameEn} ${it.nameEs} ${it.areaEn} ${it.areaEs}`.toLowerCase().includes(needle))
    : (showing === 'required' ? items.filter(it => it.countRequired || shownAreas.has(areaKey(it.areaEn, it.areaEs))) : items);

  const isReviewed = (key) => areaConfirmed(key);
  const nextArea = listGroups.find(g => !areaConfirmed(g.key));
  const areasLeft = listGroups.filter(g => !areaConfirmed(g.key));
  // The list hidden by default when nothing is marked ★ (see showAllList).
  const listHidden = !requiredItems.length && !showAllList && !needle;
  // Going to an area that isn't in the list shown: the ★ view switches to
  // the whole inventory, and a folded-away list unfolds.
  const revealArea = (key) => {
    setSearch('');
    if (!requiredItems.length) setShowAllList(true);
    goToArea(key);
  };
  // The areas checklist, just before the video.
  const goToAreaCheck = () => (steps ? goStep('areas') : reveal('uinv-area-check', 'start'));
  const goToArea = (key) => {
    foldOf(key).open(key);
    // Step by step, every area is in the apartment step.
    if (steps) setStepKey('areas');
    setTimeout(() => { const el = document.getElementById('uinv-area-' + encodeURIComponent(key)); if (el) el.scrollIntoView({ block: 'start' }); }, 80);
  };
  // Whether something in the area is off: a number typed that isn't the
  // expected one, or an open damage report.
  const areaHasIssue = (g) => g.items.some(it => (isDirty(it) && diffOf(it) !== 0) || !!openDamageOf(it)
    || (isAcked(it) && !isDirty(it) && it.checkedStatus && it.checkedStatus !== 'ok'));
  // What confirming an area sends: its items not yet confirmed this
  // visit (those keep their confirmation and count), each at the number
  // typed, or — nothing being off — at the expected count.
  const areaTodo = (g) => {
    const issue = areaHasIssue(g);
    return g.items.filter(it => isDirty(it) || !isAcked(it)).map(it => ({
      it, count: isDirty(it) ? typed(it).count : (issue || it.currentCount === it.baselineCount ? undefined : String(it.baselineCount)),
    }));
  };
  // "✓ Todo está bien": every area still to confirm and every ★ item not
  // yet confirmed, in one go — each at the number typed, or (nothing being
  // off) as expected. What wasn't reported counts as fine.
  const aptOpen = areasLeft.length + unacked.length;
  const allGoodApartment = async () => {
    if (msg && msg.err) setMsg(null);
    if (unacked.length) { goToNextStar(); return; }
    const todo = listGroups.filter(g => !areaConfirmed(g.key)).flatMap(areaTodo);
    if (todo.length) await confirmItems(todo);
  };
  const undoApartment = async () => {
    const all = listGroups.flatMap(g => g.items).filter(it => !it.countRequired);
    const ok = await confirmItems(all.map(it => ({ it })), true);
    if (ok) setAreaNotes({});
    return ok;
  };
  const aptWho = ((listGroups.flatMap(g => g.items).concat(items.filter(it => it.countRequired))).find(it => isAcked(it) && it.checkedBy) || {}).checkedBy || '';
  // Items off: a different number typed, or confirmed this visit with one
  // or marked "✗ Problema".
  const itemsOff = items.filter(it => (isDirty(it) ? diffOf(it) !== 0 : isAcked(it) && (it.currentCount !== it.baselineCount || it.checkedStatus === 'issue'))).length;
  const aptIssues = [
    ...Object.entries(areaNotes).filter(([, v]) => v && v.status === 'issue').map(([k, v]) => ({ key: 'a' + k, text: T('aptIssueArea', { area: (groupByKey.get(k) || {}).label || primaryText(lang, v.areaEn, v.areaEs), note: v.note }) })),
    ...(itemsOff ? [{ key: 'items', text: T('aptIssueItems', { n: itemsOff }) }] : []),
    ...(damages.length ? [{ key: 'dmg', text: T('aptIssueDamages', { n: damages.length }) }] : []),
  ];
  // "✗ Hay un problema": the area is checked, with what's wrong.
  const problemArea = async (g, note) => {
    const full = groupByKey.get(g.key) || g;
    const todo = areaTodo(full);
    const ok = todo.length ? await confirmItems(todo) : true;
    if (!ok) return false;
    setAreaNotes(prev => ({ ...prev, [full.key]: { areaEn: full.areaEn || '', areaEs: full.areaEs || '', status: 'issue', note } }));
    foldOf(full.key).close(full.key);
    return true;
  };
  const problemOf = (key) => (areaNotes[key] && areaNotes[key].status === 'issue' ? areaNotes[key].note : '');
  const undoArea = async (g) => {
    const ok = await confirmItems((groupByKey.get(g.key) || g).items.map(it => ({ it })), true);
    if (ok) setAreaNotes(prev => { const next = { ...prev }; delete next[g.key]; return next; });
    return ok;
  };

  // "📋 Lo que te falta": everything still open, by name, each a way to
  // get to it (a search is cleared first so the target is on the list).
  const jumpTo = (id, block = 'center') => { setSearch(''); reveal(id, block); };
  const pendingRows = [
    { key: 'notes', title: T('pendingNotes', { n: tasksLeft.length }), how: T('pendingNotesHow'),
      chips: tasksLeft.map(t => ({ key: t.id, label: `📝 ${taskView(lang, t).text}`, onClick: () => jumpTo(`uinv-note-${t.id}`) })) },
    { key: 'fn', title: T('pendingFn', { n: fnLeft.length }), how: T('pendingFnHow'),
      chips: fnLeft.map(c => ({ key: c.id, label: `🔌 ${fnLabelOf(lang, c)}`, onClick: () => jumpTo(`uinv-fn-${c.id}`) })) },
    { key: 'acks', title: T('pendingAcks', { n: unacked.length }), how: T('pendingAcksHow'),
      chips: unacked.map(it => ({ key: it.id, label: `★ ${primaryText(lang, it.nameEn, it.nameEs)}`, onClick: () => { setSearch(''); goToItem(it); } })) },
    { key: 'apt', title: T('pendingApt'), how: T('pendingAptHow'),
      n: areasLeft.length ? 1 : 0, chips: areasLeft.length ? [{ key: 'apt', label: T('pendingAptChip'), onClick: () => jumpTo('uinv-area-check', 'start') }] : [] },
    { key: 'video', title: T('pendingVideo'), how: T('pendingVideoHow'),
      chips: videoDone ? [] : [{ key: 'video', label: T('pendingVideoChip'), onClick: () => jumpTo('uinv-video', 'start') }] },
  ].filter(r => r.chips.length);
  const pendingTotal = pendingRows.reduce((n, r) => n + (r.n !== undefined ? r.n : r.chips.length), 0);
  // What's left: on one page, the "Lo que te falta" box; step by step,
  // the first step with something left.
  const goToPending = () => (steps ? goStep(firstLeft) : reveal('uinv-todo', 'start'));
  const goToFinish = () => {
    if (steps) { goStep('finish'); return; }
    const el = document.querySelector('.uinv-done'); if (el) el.scrollIntoView({ block: 'center' });
  };

  // Step by step (the default): one step on screen at a time, in the
  // order of the visit — the owner's notes, the checks, the areas (their
  // ★ items inside, each confirmed at its end), the video, and finishing.
  // The whole inventory and the history are side pages, from "Más".
  const steps = layout === 'steps' && items.length > 0;
  const stepsAll = [
    tasks.length > 0 && { key: 'notes', icon: '📝', label: T('stepNotes'), left: tasksLeft.length, hint: T('stepLineNotes'), help: 'notes' },
    functionChecks.length > 0 && { key: 'fn', icon: '🔌', label: T('stepFn'), left: fnLeft.length, hint: T('stepLineFn'), help: 'fn' },
    (listGroups.length > 0 || requiredItems.length > 0) && { key: 'areas', icon: '🏠', label: T('stepAreas'), left: unacked.length + (areasLeft.length ? 1 : 0),
      hint: T(areaMode === 'all' ? 'stepLineAreasAll' : requiredItems.length ? 'stepLineAreas' : 'stepLineAreasPlain'), help: ['count', 'problem'] },
    videoRequired && { key: 'video', icon: '🎥', label: T('stepVideo'), left: videoDone ? 0 : 1, hint: T('stepLineVideo'), help: 'video' },
    { key: 'finish', icon: '✅', label: T('stepFinish'), left: 0, final: true, hint: T('stepLineFinish'), help: 'finish' },
  ].filter(Boolean);
  // Each step's one line of what to do, with "?" for the rest (the
  // sections themselves then skip their own paragraphs: `compact`).
  const stepInfoOf = (k) => stepsAll.find(x => x.key === k)
    || (k === 'inventory' ? { hint: T('stepLineInventory'), help: ['count', 'problem'] } : {});
  const firstLeft = (stepsAll.find(x => x.left > 0) || stepsAll[stepsAll.length - 1]).key;
  const SIDE_PAGES = ['inventory', 'history'];
  const curStep = stepKey && (SIDE_PAGES.includes(stepKey) || stepsAll.some(x => x.key === stepKey)) ? stepKey : firstLeft;
  // The first step with something left, pinned once (finishing a step
  // doesn't move the page by itself; "Siguiente" does).
  if (steps && stepKey === null) setStepKey(firstLeft);
  const show = (key) => !steps || curStep === key;
  const scrollToId = (id, block) => setTimeout(() => { const el = document.getElementById(id); if (el) el.scrollIntoView({ block }); }, 80);
  const goStep = (key) => { setStepKey(key || firstLeft); scrollToId('uinv-steps-top', 'start'); };
  // What's still open in the step on screen (on Terminar: everything).
  const STEP_ROWS = { notes: ['notes'], fn: ['fn'], areas: ['acks', 'apt'], video: ['video'] };
  const stepRows = curStep === 'finish' ? pendingRows : pendingRows.filter(r => (STEP_ROWS[curStep] || []).includes(r.key));
  const stepLeftN = stepRows.reduce((n, r) => n + (r.n !== undefined ? r.n : r.chips.length), 0);
  autoNext.current = () => {
    if (!steps || SIDE_PAGES.includes(curStep) || curStep === 'finish') return;
    const info = stepsAll.find(x => x.key === curStep);
    if (!info) return;
    const before = stepLeftBefore.current[curStep];
    stepLeftBefore.current[curStep] = info.left;
    // Just done (it had something left a moment ago): on to the next step.
    if (before > 0 && info.left === 0) {
      const i = stepsAll.findIndex(x => x.key === curStep);
      const next = stepsAll.slice(i + 1).find(x => x.left > 0) || stepsAll[stepsAll.length - 1];
      if (!next || next.key === curStep) return;
      setMsg({ text: T('stepDoneNext', { label: info.label, next: next.label }) });
      setTimeout(() => goStep(next.key), 900);
    }
  };
  const stepOfId = (id) => (id === 'uinv-video' ? 'video'
    : id === 'uinv-owner-notes' || id.startsWith('uinv-note-') ? 'notes'
    : id === 'uinv-functions' || id.startsWith('uinv-fn-') ? 'fn'
    : id === 'uinv-area-check' ? 'areas'
    : id === 'uinv-history' ? 'history' : null);
  // Scroll to something on the page; step by step, show its step first.
  const reveal = (id, block = 'center') => {
    if (steps) { const k = stepOfId(id); if (k) setStepKey(k); }
    scrollToId(id, block);
  };
  const moreActions = [
    { key: 'inventory', label: T('moreInventory'), onClick: () => { setSearch(''); setView('all'); setShowAllList(true); goStep('inventory'); } },
    { key: 'damage', label: T('moreDamage'), danger: true, onClick: () => openDamage(null) },
    { key: 'propose', label: T('morePropose'), onClick: () => setProposing(true) },
    { key: 'history', label: T('moreHistory'), onClick: () => { setHistTab(h => h || 'reports'); goStep('history'); } },
    { key: 'page', label: T('morePage'), onClick: () => setLayout('page') },
  ];
  // Step by step, the areas step: the ★ items in their areas, the areas
  // to confirm without ★ items as a heading and the buttons, and the
  // rest of an area only when its switch is on.
  const stepItems = items.filter(it => it.countRequired || shownAreas.has(areaKey(it.areaEn, it.areaEs)));
  // The areas with ★ items first (each must be opened, to count), then
  // every other area of the apartment, one line each, folded — opened
  // only to report something missing or damaged.
  const starGroups = allGroups.filter(g => g.items.some(it => it.countRequired));
  const starKeys = new Set(starGroups.map(g => g.key));
  const otherGroups = allGroups.filter(g => !starKeys.has(g.key));
  // Split like that step by step, and on one page in the ★ view.
  const splitShown = steps || (showing === 'required' && !needle && !listHidden);
  const foldOf = (key) => (splitShown && !starKeys.has(key) ? otherFolding : folding);
  const renderList = (listItems, inStep, fold = folding) => (
        <ItemList items={listItems} lang={lang} folding={fold} listBar={fold === folding} forceOpen={!!needle && !inStep} busy={busy} expectedLabel={T('expected')}
          valueOf={typed} diffOf={diffOf} isDirty={isDirty} onChange={setTyped} moreLabel={T('addNote')} photosFor={photosFor} proofFor={proofFor}
          ackFor={ackFor}
          badgeFor={it => (<>
            {/* Each person enters their own count; the last one done shows
                with who and when. */}
            {perVisitor && it.lastAt && (
              <span className="uinv-last-by">{T('lastByLine', { n: it.lastCount, who: it.lastBy || '—', when: formatWhen(it.lastAt, lang) })}</span>
            )}
            {openDamageOf(it) ? <span className="uinv-dmg-already" title={T('damageAlreadyAria')}>{T('damageAlready')}</span> : null}
          </>)}
          areaBadge={g => (isReviewed(g.key) ? <span className="uinv-area-done">{T('areaReviewed')}</span>
            : !starKeys.has(g.key) ? null
              : ((n) => (n ? <span className="uinv-area-pend">{T('areaStarLeft', { n })}</span>
                : <span className="uinv-area-seen">{T('areaStarDone')}</span>))((groupByKey.get(g.key) || g).items.filter(it => it.countRequired && !isAcked(it)).length))}
          allItems={items}
          areaFooter={needle && !inStep ? undefined : (g => {
            const full = groupByKey.get(g.key) || g;
            if (isExempt(full)) return null;
            if (areaConfirmed(g.key)) {
              const who = (full.items.find(it => it.checkedBy) || {}).checkedBy || '';
              return (
                <div className="uinv-area-foot uinv-ack uinv-ack-ok">
                  <span>{T('areaDone', { who })}{problemOf(g.key) ? <span className="uinv-area-problem-note">{T('areaProblemShow', { note: problemOf(g.key) })}</span> : null}</span>
                  <button type="button" className="uinv-btn uinv-btn-sm" disabled={busy} onClick={() => undoArea(full)}>{T('taskUndo')}</button>
                </div>
              );
            }
            // General mode: problems go on the items or in the comment.
            if (areaMode === 'all') return null;
            // Everything is fine unless reported: here only "✗ Hay un
            // problema", and in the ★ view a switch to see everything that
            // should be in the area (off by default).
            const canShowAll = (inStep || showing === 'required') && starKeys.has(g.key) && full.items.some(it => !it.countRequired);
            const showAll = shownAreas.has(g.key);
            return (
              <div className="uinv-area-foot">
                <span className="uinv-meta uinv-area-how">{T('areaFootReport')}</span>
                {canShowAll && (
                  <button type="button" role="switch" aria-checked={showAll} className={`uinv-btn uinv-btn-sm uinv-area-showall${showAll ? ' uinv-on' : ''}`}
                    onClick={() => toggleShownArea(g.key)}>{T(showAll ? 'areaShowAllOn' : 'areaShowAllOff', { n: full.items.length })}</button>
                )}
                <AreaProblem lang={lang} busy={busy} areaLabel={g.label} onSave={n => problemArea(full, n)} />
              </div>
            );
          })}
          headActionFor={it => (
            <button type="button" className="uinv-btn uinv-btn-sm uinv-btn-danger uinv-dmg-quick" disabled={busy}
              aria-label={T('damageQuickAria', { name: primaryText(lang, it.nameEn, it.nameEs) })} onClick={() => openDamage(it)}>{T('damageQuick')}</button>
          )} />
  );

  const renderSplit = (inStep) => (
    <>
      {starGroups.length > 0 && <h3 className="uinv-split-title">{T('splitStar', { n: starGroups.length })}</h3>}
      {starGroups.length > 0 && renderList(items.filter(it => starKeys.has(areaKey(it.areaEn, it.areaEs)) && (it.countRequired || shownAreas.has(areaKey(it.areaEn, it.areaEs)))), inStep)}
      {otherGroups.length > 0 && (
        <>
          <h3 className="uinv-split-title">{T('splitOther', { n: otherGroups.length })}</h3>
          <p className="uinv-meta uinv-split-help">{T('splitOtherHelp')}</p>
          {renderList(items.filter(it => !starKeys.has(areaKey(it.areaEn, it.areaEs))), inStep, otherFolding)}
        </>
      )}
    </>
  );
  const proposeForm = proposing
    ? <ProposeItemForm onHelp={openHelp} lang={lang} areas={groupByArea(items, lang).filter(g => g.areaEn || g.areaEs)} busy={busy} onSend={propose} onCancel={() => setProposing(false)} />
    : null;
  const damageForm = damaging
    ? <DamageForm onHelp={openHelp} key={damaging.seq} lang={lang} areas={groupByArea(items, lang)} preset={damaging.preset} presetDescription={damaging.description} openDamages={[...openDamages, ...damages.filter(d => !openDamages.some(o => o.id === d.id))]} busy={busy} onSend={reportDamage} onCancel={() => setDamaging(null)}
        loadFirst={photoStore.loadFirst}
        suggest={suggestEnabled ? (photo, description) => api.post(`${base}/damages/suggest`, { name: name.trim(), photo: photo || undefined, description }) : undefined} />
    : null;
  const aptCheckOf = (compact) => (
    <ApartmentCheck lang={lang} open={aptOpen} who={aptWho} issues={aptIssues} busy={busy} mode={areaMode} compact={compact}
      toOpen={unacked.length} starTotal={requiredItems.length} onOpenNext={goToNextStar}
      onHelp={compact ? undefined : openHelp} onAllGood={allGoodApartment} onUndo={undoApartment} note={areasNote} onNote={setAreasNote} />
  );

  return shell(
    <>
      <div className="uinv-row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
        <div style={{ minWidth: 0 }}>
          <h1>📦 {T('title')}</h1>
          <p className="uinv-sub">{[unit.tower, `${T('apt')} ${unit.apt || ''}`].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="uinv-head-tools">
          <button type="button" className="uinv-btn uinv-help-btn" onClick={() => openHelp('all')}>{T('helpBtn')}</button>
          <select className="uinv-lang" value={lang} onChange={e => changeLang(e.target.value)} aria-label="Idioma / Language">
            <option value="es-CO">Español</option>
            <option value="en">English</option>
          </select>
        </div>
      </div>
      {cleaner && cleaner.registered && hubToken && (
        <div className="uinv-hub-row">
          <a className="uinv-btn uinv-hub-btn" href={hubUrl(hubToken)}>{T('hubBtn')}</a>
          {myUnits && myUnits.length > 1 && myUnits.some(u => u.token === token) && (
            <label className="uinv-unit-switch">
              <span>{T('hubSwitch', { n: myUnits.length })}</span>
              <select value={token} onChange={e => { if (e.target.value !== token) window.location.href = `/?inventory=${encodeURIComponent(e.target.value)}`; }}>
                {myUnits.map(u => (
                  <option key={u.token} value={u.token}>{[u.tower, `${T('apt')} ${u.apt}`].filter(Boolean).join(' · ')}{u.openNotes ? ` · 📝 ${u.openNotes}` : ''}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {showIntro && !steps && (
        <CleanerIntro lang={lang} videoRequired={videoRequired}
          onDismiss={dismissIntro} onHelp={() => { dismissIntro(); openHelp('all'); }} />
      )}
      {helpTopic && (
        <CleanerHelp key={[].concat(helpTopic).join()} lang={lang} required={requiredItems.length} videoRequired={videoRequired} proofEnabled={proofEnabled} functions={functionChecks.length}
          notes={tasks.length} topic={helpTopic === 'all' ? null : helpTopic} onClose={closeHelp} />
      )}
      {!steps && <div className="uinv-box uinv-task">
        <h2>{T('taskTitle')}</h2>
        <ol>
          {requiredItems.length > 0 && (
            <li>
              <strong>{T('taskCountReq', { n: requiredItems.length })}</strong>
              <small>{T('taskCountHow')}{proofEnabled ? ` ${T('taskPhotoOptional')}` : ''}</small>
            </li>
          )}
          <li>
            <strong>{T('taskDamage')}</strong>
            <small>{T(requiredItems.length ? 'taskDamageHow' : 'taskDamageHowAll')}</small>
          </li>
          {tasks.length > 0 && (
            <li>
              <strong>{T('taskStep', { n: tasks.length })}</strong>
            </li>
          )}
          {functionChecks.length > 0 && (
            <li>
              <strong>{T('taskFunctions', { n: functionChecks.length })}</strong>
            </li>
          )}
          {listGroups.length > 0 && (
            <li>
              <strong>{T('taskAreas', { n: listGroups.length })}</strong>
            </li>
          )}
          {videoRequired && (
            <li>
              <strong>{T('taskVideo')}</strong>
            </li>
          )}
          <li><strong>{T('taskFinish')}</strong></li>
        </ol>
      </div>}

      {person && cleaner && !cleaner.registered && !reg.done ? (
        <div className="uinv-box uinv-register" id="uinv-register">
          <h2 style={{ margin: 0 }}>{T('regTitle')}</h2>
          <p className="uinv-help">{T('regHelp')} {T('regConfirm')}</p>
          <div className="uinv-reg-fields">
            <label className="uinv-field">{T('yourName')}
              <input value={reg.name || person.name} maxLength={120} autoComplete="name" autoCapitalize="words"
                onChange={e => setReg(r => ({ ...r, name: e.target.value, err: '' }))} />
            </label>
            <label className="uinv-field">{T('regPhone')}
              <input value={reg.phone !== null ? reg.phone : (cleaner.phone ? '+' + cleaner.phone : '')} maxLength={40} inputMode="tel" autoComplete="tel"
                onChange={e => setReg(r => ({ ...r, phone: e.target.value, err: '' }))} />
            </label>
            <label className="uinv-field">{T('regEmail')}
              <input type="email" value={reg.email} maxLength={200} inputMode="email" autoComplete="email" autoCapitalize="none"
                onChange={e => setReg(r => ({ ...r, email: e.target.value, err: '' }))} />
            </label>
          </div>
          {reg.err && <div className="uinv-msg uinv-msg-err" style={{ marginTop: 8 }}>{reg.err}</div>}
          <button type="button" className="uinv-btn uinv-btn-p" style={{ marginTop: 10 }} disabled={reg.busy || !(reg.name || person.name).trim()}
            onClick={async () => {
              setReg(r => ({ ...r, busy: true, err: '' }));
              try {
                const d = await api.post(`${base}/register`, {
                  name: (reg.name || person.name).trim(), email: reg.email.trim(),
                  phone: (reg.phone !== null ? reg.phone : (cleaner.phone ? '+' + cleaner.phone : '')).trim(),
                });
                writeStored(HUB_KEY, d.hubToken);
                setReg(r => ({ ...r, busy: false, done: d }));
                setState(prev => ({ ...prev, cleaner: { registered: true } }));
              } catch (e) {
                setReg(r => ({ ...r, busy: false, err: e?.details?.alreadyRegistered ? T('regAlready') : (e?.message || String(e)) }));
              }
            }}>{reg.busy ? '…' : T('regBtn')}</button>
        </div>
      ) : person && reg.done ? (
        <div className="uinv-box uinv-hello uinv-register-done">
          <h2 style={{ margin: 0 }}>{T('sharedHello', { name: reg.done.name || person.name })}</h2>
          <p className="uinv-help">{T('regDone')}</p>
          <div className="uinv-row">
            <a className="uinv-btn uinv-btn-p" href={hubUrl(reg.done.hubToken)}>{T('hubBtn')}</a>
            {reg.done.phone && <a className="uinv-btn" href={saveInWhatsappHref(lang, reg.done.phone, reg.done.hubToken)} target="_blank" rel="noopener noreferrer">{T('hubSaveWa')}</a>}
          </div>
        </div>
      ) : person && steps ? (
        <p className="uinv-hello-line uinv-hello">{T('helloLine', { name: person.name })}</p>
      ) : person ? (
        <div className="uinv-box uinv-hello">
          <h2 style={{ margin: 0 }}>{T('sharedHello', { name: person.name })}</h2>
          <p className="uinv-help" style={{ marginBottom: 0 }}>{T('sharedHelloHint')}</p>
          {cleaner && cleaner.registered && !hubToken && <p className="uinv-meta" style={{ marginBottom: 0 }}>{T('regAlready')}</p>}
        </div>
      ) : nameLocked && name.trim() ? (
        <p className="uinv-hello-line uinv-name-known">
          <span>{T('nameKnown', { name: name.trim() })}</span>
          <button type="button" className="uinv-btn uinv-btn-sm" onClick={() => { setNameLocked(false); setTimeout(() => { if (nameRef.current) nameRef.current.focus(); }, 0); }}>{T('nameChange')}</button>
        </p>
      ) : (
        <div className="uinv-box">
          <label className="uinv-field">{T('yourName')}
            <input ref={nameRef} value={name} maxLength={120} autoComplete="name" autoCapitalize="words" enterKeyHint="done"
              onChange={e => { setName(e.target.value); if (msg && msg.err) setMsg(null); }} />
          </label>
          <p className="uinv-help" style={{ marginBottom: 0 }}>{T('yourNameHint')}</p>
        </div>
      )}

      {steps && (
        <div id="uinv-steps-top" className="uinv-steps-top">
          <StepNav lang={lang} steps={stepsAll} current={curStep} onGo={goStep}
            hint={stepInfoOf(curStep).hint} onHint={stepInfoOf(curStep).help ? () => openHelp(stepInfoOf(curStep).help) : undefined} />
          {!SIDE_PAGES.includes(curStep) && (stepLeftN > 0 ? (
            <div className="uinv-step-left" role="status">
              <strong>{T(curStep === 'finish' ? 'stepLeftFinish' : 'stepLeftTitle', { n: stepLeftN })}</strong>
              <div className="uinv-step-left-chips">
                {stepRows.flatMap(r => r.chips).slice(0, 3).map(c => (
                  <button key={c.key} type="button" className="uinv-chip uinv-chip-pend uinv-step-left-chip" onClick={c.onClick}>{c.label}</button>
                ))}
                {stepRows.flatMap(r => r.chips).length > 3 && <span className="uinv-meta">{T("pendingMore", { n: stepRows.flatMap(r => r.chips).length - 3 })}</span>}
              </div>
            </div>
          ) : curStep !== 'finish' && (
            <p className="uinv-step-left uinv-step-left-done" role="status">{T('stepLeftNone')}</p>
          ))}
        </div>
      )}
      {steps && proposeForm}
      {steps && damageForm}
      {!steps && items.length > 0 && (
        <div className="uinv-action uinv-layout-switch">
          <button type="button" className="uinv-btn uinv-btn-sm" onClick={() => { setStepKey(null); setLayout('steps'); }}>{T('layoutSteps')}</button>
        </div>
      )}

      {!steps && items.length > 0 && <PendingSummary lang={lang} rows={pendingRows} onFinish={goToFinish} onHelp={openHelp} />}

      {!steps && videoRequired && !videoDone && (
        <div className="uinv-box uinv-video-alert" role="note">
          <h2>{T('videoAlertTitle')}</h2>
          <p className="uinv-help" style={{ marginTop: 0 }}>{T('videoAlertBody')}</p>
          <button type="button" className="uinv-btn" onClick={() => reveal('uinv-video', 'start')}>{T('videoAlertGo')}</button>
        </div>
      )}

      {(!steps || curStep === 'notes' || (!tasks.length && curStep === stepsAll[0].key)) && (
        <CleanerTasks lang={lang} tasks={tasks} damageNews={damageNews} items={items} busy={busy} onToggle={toggleTask} onHelp={steps ? undefined : openHelp} compact={steps} />
      )}

      {items.length === 0 && <p className="uinv-sub" style={{ marginTop: 12 }}>{T('empty')}</p>}
      {steps && curStep === 'areas' && (
        <div className="uinv-step-areas" id="uinv-step-areas">
          {aptCheckOf(true)}
          {renderSplit(true)}
        </div>
      )}
      {items.length > 0 && show('inventory') && (
        <>
          <FilterBar lang={lang} search={search} onSearch={setSearch} required={requiredItems.length} view={showing} onView={setView}
            pending={pendingTotal} onPending={goToPending} />
          <DiffSummary lang={lang} total={items.length} tally={tallyDiffs(items, diffOf)} shared />
          <LastCheckLine lang={lang} lastCheck={lastCheck} />
          <ViewSwitch lang={lang} view={showing} onChange={setView} required={requiredItems.length} total={items.length} hint={T('reqHintShared')}
            labels={{ required: 'viewRequiredShared', all: 'viewAllShared' }} />
          <button type="button" className="uinv-btn uinv-btn-sm uinv-help-link" onClick={() => openHelp(['count', 'problem'])}>{T('helpListLink')}</button>
          {listHidden ? (
            <div className="uinv-box uinv-all-hidden">
              <p className="uinv-help" style={{ marginTop: 0 }}>{T('allListHidden', { n: items.length })}</p>
              <button type="button" className="uinv-btn" onClick={() => setShowAllList(true)}>{T('allListShow', { n: items.length })}</button>
            </div>
          ) : <>
          {!requiredItems.length && !needle && (
            <button type="button" className="uinv-btn uinv-btn-sm uinv-all-hide" onClick={() => setShowAllList(false)}>{T('allListHide')}</button>
          )}
          {visible.length === 0 && <p className="uinv-sub" style={{ marginTop: 12 }}>{T('noMatches')}</p>}
          {/* A search opens every area that has a match, whatever was folded. */}
          {splitShown ? renderSplit(false) : renderList(visible, false)}
          </>}
        </>
      )}

      {!steps && <>
      {proposeForm || <div className="uinv-action"><button type="button" className="uinv-btn uinv-propose-open" disabled={busy} onClick={() => setProposing(true)}>{T('proposeBtn')}</button></div>}
      <PendingProposals lang={lang} proposals={proposals} />

      {damageForm || <div className="uinv-action"><button type="button" className="uinv-btn uinv-btn-danger uinv-propose-open" disabled={busy} onClick={() => openDamage(null)}>{T('damageBtn')}</button></div>}
      <DamageList lang={lang} title={T('damagesVisit', { n: damages.length })} damages={damages} />
      </>}

      {functionChecks.length > 0 && show('fn') && (
        <FunctionCheckList onHelp={steps ? undefined : openHelp} compact={steps} lang={lang} checks={functionChecks} answers={functionAnswers} items={items} busy={busy} loadFirst={photoStore.loadFirst}
          photos={fnPhotos} proofCounts={functionProofCounts} visitKey={lastCheck ? lastCheck.id : ''}
          onProofCount={(id, n) => setState(prev => ({ ...prev, functionProofCounts: { ...prev.functionProofCounts, [id]: n } }))}
          onError={e => setMsg({ err: true, text: e?.message || String(e) })}
          onAnswer={answerFunction}
          onBroken={(check, item) => openDamage(item, T('fnFailDesc', { label: primaryText(lang, check.labelEn, check.labelEs) }))} />
      )}

      {/* The areas are confirmed last, once everything else is done, just
          before the video. */}
      {!steps && items.length > 0 && (listGroups.length > 0 || requiredItems.length > 0) && aptCheckOf(false)}

      {videoRequired && show('video') && (
        <div className="uinv-box uinv-video uinv-has-tip" id="uinv-video">
          {!steps && <HelpTip lang={lang} topic="video" onHelp={openHelp} />}
          <h2>{T('videoTitle')}</h2>
          {!steps && <p className="uinv-help">{T('videoHelp', { n: MAX_VIDEO_SECONDS / 60 })}</p>}
          {videos.map(v => (
            <div key={v.id} className="uinv-video-done">
              <span>{T('videoUploaded', { dur: formatDuration(v.durationSeconds), mb: formatMb(v.sizeBytes) })}</span>
              <button type="button" className="uinv-btn uinv-btn-sm" style={{ justifySelf: 'start' }} disabled={busy} onClick={() => removeVideo(v)}>{T('videoDelete')}</button>
            </div>
          ))}
          {/* Remounted after each completed count, so the next visit starts fresh. */}
          {videos.length === 0 && (
            <VideoRecorder key={lastCheck ? lastCheck.id : 'first'} lang={lang} canBegin={haveName}
              start={videoStart} finish={videoFinish} onUploaded={videoUploaded} />
          )}
        </div>
      )}

      {items.length > 0 && show('finish') && (
        <CountComplete onHelp={steps ? undefined : openHelp} compact={steps} lang={lang} unsaved={dirtyItems.length} busy={busy} onComplete={complete}
          missing={pendingTotal ? {
            text: T('finishMissingShort', { list: [
              unacked.length ? T('missAcks', { n: unacked.length }) : '',
              areasLeft.length ? T('missApt') : '',
              tasksLeft.length ? T('missNotes', { n: tasksLeft.length }) : '',
              fnLeft.length ? T('missFn', { n: fnLeft.length }) : '',
              !videoDone ? T('missVideo') : '',
            ].filter(Boolean).join(' · ') }),
            action: T('finishMissingGo'), onAction: goToPending,
          } : null}
          canStart={() => pendingUpdates() !== null && haveTasks() && haveFunctions() && haveApt() && haveVideo()}
          damagePrompt={{
            covers: (requiredItems.length
              ? T('finishCoversReq', { n: requiredItems.length })
              : T('finishCoversAll', { n: items.length })) + (functionChecks.length ? ` ${T('finishFunctions', { n: functionChecks.length })}` : '') + (videoRequired ? ` ${T('finishVideo')}` : '')
              + (requiredItems.length ? ` ${T('finishAlsoUnflagged')}` : ''),
            reported: damages.length,
            onReport: () => openDamage(null),
          }} />
      )}

      {steps && curStep === 'finish' && <>
        <PendingProposals lang={lang} proposals={proposals} />
        <DamageList lang={lang} title={T('damagesVisit', { n: damages.length })} damages={damages} />
      </>}

      {/* Looking back: every completed inventory and every change. */}
      {show('history') && <div className="uinv-box uinv-history" id="uinv-history">
        <h2>{T('histTitle')}</h2>
        <p className="uinv-help" style={{ marginTop: 0 }}>{T('histHelpShared')}</p>
        {!histTab ? (
          <button type="button" className="uinv-btn" onClick={() => setHistTab('reports')}>{T('histOpen')}</button>
        ) : (
          <>
            <div className="uinv-tabs">
              <button type="button" className={`uinv-tab${histTab === 'reports' ? ' uinv-tab-on' : ''}`} onClick={() => setHistTab('reports')}>{T('histTabReports')}</button>
              <button type="button" className={`uinv-tab${histTab === 'changes' ? ' uinv-tab-on' : ''}`}
                onClick={() => setHistTab('changes')}>{T('histTabChanges')}</button>
              <button type="button" className="uinv-tab" onClick={() => setHistTab('')}>{T('close')}</button>
            </div>
            {histTab === 'reports' && (
              <CheckoutReports key={lastCheck ? lastCheck.id : 'none'} lang={lang} unitBase={base} unitName={`${T('apt')} ${unit.apt || ''}`.trim()}
                onError={e => setMsg({ err: true, text: e?.message || String(e) })} />
            )}
            {histTab === 'changes' && <HistoryList history={history} lang={lang} />}
          </>
        )}
      </div>}

      {steps && (
        <div className="uinv-step-end">
          <StepFooter lang={lang} steps={stepsAll} current={curStep} onGo={goStep} />
          <MoreMenu lang={lang} actions={moreActions} />
        </div>
      )}

      <Toast msg={msg} raised={dirtyItems.length > 0} lang={lang} onDismiss={() => setMsg(null)} />

      {dirtyItems.length > 0 && (
        <div className="uinv-bar">
          <button type="button" className="uinv-btn" disabled={busy} onClick={discard}>{T('discard')}</button>
          <button type="button" className="uinv-btn uinv-btn-p" disabled={busy} onClick={save}>
            {busy ? T('saving') : T('saveCounts', { n: dirtyItems.length })}
          </button>
        </div>
      )}
    </>
  );
}
