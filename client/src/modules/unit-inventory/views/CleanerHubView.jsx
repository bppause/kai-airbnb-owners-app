// "Mis apartamentos": a registered cleaner's own page (/?cleaner=<token>),
// listing every unit any owner added them to by their WhatsApp number,
// each opening that unit's inventory. No login: the token is theirs
// alone (owners never see it), kept on their phone and, if they like, in
// a WhatsApp message to themselves.
import React, { useEffect, useState } from "react";
import { api, setApiLang } from "../../../core/api";
import { tr, formatAgo, API_BASE } from "../strings";
import { UINV_CSS } from "../styles";

export const HUB_KEY = 'kai_inventory_hub';
const LANG_KEY = 'kai_inventory_lang';
const readStored = (key) => { try { return localStorage.getItem(key) || ''; } catch (_e) { return ''; } };
const writeStored = (key, value) => { try { localStorage.setItem(key, value); } catch (_e) { /* ignore */ } };

export const hubUrl = (token) => `${window.location.origin}/?cleaner=${encodeURIComponent(token)}`;
// A WhatsApp message to their own number with the page's link, so it is
// never lost (WhatsApp opens the chat with themselves).
export const saveInWhatsappHref = (lang, phone, token) =>
  `https://wa.me/${String(phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(tr(lang, 'hubSaveText', { url: hubUrl(token) }))}`;

export default function CleanerHubView({ token }) {
  const [lang, setLang] = useState(() => (readStored(LANG_KEY) === 'en' ? 'en' : 'es-CO'));
  // This page's language is also the one the server answers in.
  setApiLang(lang);
  const T = (k, v) => tr(lang, k, v);
  const [state, setState] = useState({ kind: 'loading' });
  useEffect(() => {
    let live = true;
    api.get(`${API_BASE}/cleaner/${encodeURIComponent(token)}`)
      .then(d => { if (!live) return; writeStored(HUB_KEY, token); setState({ kind: 'ready', ...d }); })
      .catch(e => { if (live) setState({ kind: 'error', text: e?.message || String(e) }); });
    return () => { live = false; };
  }, [token]);
  const changeLang = (next) => { setLang(next); writeStored(LANG_KEY, next); };
  // "✏️ Mis datos": null (closed) or the form's { name, email, phone }.
  const [edit, setEdit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState({ err: false, text: '' });
  const saveProfile = async () => {
    setSaving(true); setNote({ err: false, text: '' });
    try {
      const d = await api.post(`${API_BASE}/cleaner/${encodeURIComponent(token)}/profile`, edit);
      setState(prev => ({ ...prev, cleaner: { ...prev.cleaner, ...d.cleaner } }));
      setEdit(null); setNote({ err: false, text: T('profileSaved') });
    } catch (e) { setNote({ err: true, text: e?.message || String(e) }); }
    finally { setSaving(false); }
  };
  const shell = (children) => (
    <div className="uinv uinv-page">
      <style>{`body{margin:0;background:#f7f3e9}${UINV_CSS}`}</style>
      <div className="uinv-page-inner">
        <div className="uinv-row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <h1>🏠 {T('hubTitle')}</h1>
          <select className="uinv-lang" value={lang} onChange={e => changeLang(e.target.value)} aria-label="Idioma / Language">
            <option value="es-CO">Español</option>
            <option value="en">English</option>
          </select>
        </div>
        {children}
      </div>
    </div>
  );
  if (state.kind === 'loading') return shell(<p className="uinv-sub">{T('loading')}</p>);
  if (state.kind === 'error') return shell(<div className="uinv-msg uinv-msg-err">{state.text}</div>);
  const { cleaner, units } = state;
  return shell(
    <>
      <div className="uinv-box uinv-hello">
        <h2 style={{ margin: 0 }}>{T('sharedHello', { name: cleaner.name })}</h2>
        <p className="uinv-help" style={{ marginBottom: 0 }}>{units.length > 1 ? `${T('hubCount', { n: units.length })} ` : ''}{T('hubHelp')}</p>
      </div>
      {units.length === 0 && <p className="uinv-sub">{T('hubEmpty')}</p>}
      <div className="uinv-hub-list">
        {units.map(u => (
          <div key={u.token} className="uinv-box uinv-hub-unit">
            <h2 style={{ margin: 0 }}>{[u.tower, `${T('apt')} ${u.apt}`].filter(Boolean).join(' · ')}</h2>
            {u.owner && <span className="uinv-meta">{T('hubOwner', { owner: u.owner })}</span>}
            <span className="uinv-meta">{u.lastCheckAt ? T('hubLastCheck', { ago: formatAgo(u.lastCheckAt, lang) }) : T('hubNoCheck')}</span>
            {u.openNotes > 0 && <span className="uinv-hub-notes">{T('hubNotes', { n: u.openNotes })}</span>}
            <a className="uinv-btn uinv-btn-p" href={`/?inventory=${encodeURIComponent(u.token)}`}>{T('hubOpen')}</a>
          </div>
        ))}
      </div>
      <div className="uinv-box uinv-profile" id="uinv-profile">
        <h2 style={{ margin: 0 }}>{T('profileTitle')}</h2>
        <p className="uinv-help">{T('profileHelp')}</p>
        {note.text && <div className={`uinv-msg ${note.err ? 'uinv-msg-err' : 'uinv-msg-ok'}`} style={{ marginBottom: 8 }}>{note.text}</div>}
        {edit ? (
          <>
            <div className="uinv-reg-fields">
              <label className="uinv-field">{T('yourName')}
                <input value={edit.name} maxLength={120} autoComplete="name" autoCapitalize="words" onChange={e => setEdit(f => ({ ...f, name: e.target.value }))} />
              </label>
              <label className="uinv-field">{T('regPhone')}
                <input value={edit.phone} maxLength={40} inputMode="tel" autoComplete="tel" onChange={e => setEdit(f => ({ ...f, phone: e.target.value }))} />
              </label>
              <label className="uinv-field">{T('regEmail')}
                <input type="email" value={edit.email} maxLength={200} inputMode="email" autoComplete="email" autoCapitalize="none" onChange={e => setEdit(f => ({ ...f, email: e.target.value }))} />
              </label>
            </div>
            <div className="uinv-row" style={{ marginTop: 10 }}>
              <button type="button" className="uinv-btn uinv-btn-p" disabled={saving || !edit.name.trim() || !edit.phone.trim()} onClick={saveProfile}>{saving ? '…' : T('save')}</button>
              <button type="button" className="uinv-btn" disabled={saving} onClick={() => { setEdit(null); setNote({ err: false, text: '' }); }}>{T('cancel')}</button>
            </div>
          </>
        ) : (
          <>
            <p className="uinv-profile-now">
              <strong>{cleaner.name}</strong><br />
              {cleaner.phone ? `+${cleaner.phone}` : ''}{' · '}{cleaner.email || T('profileNoEmail')}
            </p>
            <button type="button" className="uinv-btn" onClick={() => { setNote({ err: false, text: '' }); setEdit({ name: cleaner.name || '', phone: cleaner.phone ? '+' + cleaner.phone : '', email: cleaner.email || '' }); }}>{T('profileEdit')}</button>
          </>
        )}
      </div>
      <div className="uinv-box">
        <p className="uinv-help" style={{ marginTop: 0 }}>{T('hubKeep')}</p>
        {cleaner.phone && <a className="uinv-btn" href={saveInWhatsappHref(lang, cleaner.phone, token)} target="_blank" rel="noopener noreferrer">{T('hubSaveWa')}</a>}
      </div>
    </>
  );
}
