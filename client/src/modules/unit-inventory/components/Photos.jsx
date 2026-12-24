// Photos — the pieces every photo feature in the inventory shares.
//
// Photos are shrunk in the browser before they go anywhere (compressImage,
// the helper incident photos use) and travel as JPEG data URLs. Lists
// never carry them: whoever wants to look at an item's or a report's
// photos fetches them then.

import React, { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { compressImage } from "../../../core/utils";
import { tr, primaryText } from "../strings";

export const MAX_ITEM_PHOTOS = 3;
export const MAX_PROOF_PHOTOS = 3;
// Proof photos are taken by the dozen at every checkout and only need to
// show the item and its state, so they are shrunk further than the rest.
const PROOF_SIZE = { maxPx: 720, quality: 0.6 };

// The photo viewer: one photo as large as the screen allows, over
// everything (rendered into <body>, so no panel clips it). With several,
// ‹ › buttons, the arrow keys and a swipe go through them ("2 / 3").
// ✕, Escape or a tap beside the photo closes it. `caption` names what
// the photos are of; `loading` says more photos are on their way.
export function Lightbox({ lang, photos, start = 0, alt, caption, loading = false, onClose }) {
  const T = (k, v) => tr(lang, k, v);
  const n = photos ? photos.length : 0;
  const [at, setAt] = useState(Math.min(Math.max(start, 0), Math.max(n - 1, 0)));
  const closeRef = useRef(null);
  const swipe = useRef(null);
  // A swipe ends in a click too: that one must not close the viewer.
  const swiped = useRef(false);
  const tapAway = (e) => { if (e.target === e.currentTarget && !swiped.current) onClose(); swiped.current = false; };
  const i = Math.min(at, Math.max(n - 1, 0));
  const go = (d) => { if (n > 1) setAt(x => (Math.min(x, n - 1) + d + n) % n); };
  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (closeRef.current) closeRef.current.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (before && typeof before.focus === 'function') before.focus();
    };
  }, []);
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); }
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    // Capture, so Escape closes the photo and not the panel behind it.
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, onClose]);
  if (!n || typeof document === 'undefined') return null;
  const photo = photos[i];
  const label = caption || alt || T('photoAlt');
  return createPortal(
    <div className="uinv-lightbox" role="dialog" aria-modal="true" aria-label={label}
      onClick={tapAway}
      onPointerDown={e => { swipe.current = { x: e.clientX, y: e.clientY }; swiped.current = false; }}
      onPointerUp={e => {
        const s = swipe.current; swipe.current = null;
        if (!s) return;
        const dx = e.clientX - s.x, dy = e.clientY - s.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { swiped.current = true; go(dx < 0 ? 1 : -1); }
      }}>
      <style>{LIGHTBOX_CSS}</style>
      <button type="button" ref={closeRef} className="uinv-lb-btn uinv-lb-close" aria-label={T('close')} onClick={onClose}>✕</button>
      {n > 1 && <button type="button" className="uinv-lb-btn uinv-lb-prev" aria-label={T('photoPrev')} onClick={() => go(-1)}>‹</button>}
      <figure className="uinv-lb-figure" onClick={tapAway}>
        <img key={photo.id || i} src={photo.data} alt={alt || label} draggable={false} />
        {(caption || n > 1 || loading) && (
          <figcaption className="uinv-lb-caption">
            {caption && <span>{caption}</span>}
            {n > 1 && <span className="uinv-lb-count">{T('photoOf', { i: i + 1, n })}</span>}
            {loading && <span className="uinv-lb-count">{T('loading')}</span>}
          </figcaption>
        )}
      </figure>
      {n > 1 && <button type="button" className="uinv-lb-btn uinv-lb-next" aria-label={T('photoNext')} onClick={() => go(1)}>›</button>}
    </div>,
    document.body,
  );
}
// Carried with the viewer: it is rendered outside the inventory's own
// styles (in <body>), so it brings what it needs.
const LIGHTBOX_CSS = `
.uinv-lightbox{position:fixed;inset:0;z-index:1000006;background:rgba(3,10,18,.94);display:flex;align-items:center;justify-content:center;padding:56px 12px 12px;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none}
.uinv-lb-figure{margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;max-width:100%;max-height:100%;min-width:0;flex:1;height:100%}
.uinv-lb-figure img{max-width:100%;max-height:calc(100% - 44px);object-fit:contain;border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,.45);background:#111}
.uinv-lb-caption{color:#f2f5f4;font:600 .95rem/1.3 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:center;display:flex;gap:12px;flex-wrap:wrap;justify-content:center}
.uinv-lb-count{color:#b9c7c2;font-weight:500}
.uinv-lb-btn{flex:none;border:0;border-radius:999px;background:rgba(255,255,255,.14);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;font:400 1.6rem/1 system-ui,sans-serif}
.uinv-lb-btn:hover,.uinv-lb-btn:focus-visible{background:rgba(255,255,255,.28);outline:none}
.uinv-lb-close{position:absolute;top:10px;right:10px;width:44px;height:44px;font-size:1.2rem}
.uinv-lb-prev,.uinv-lb-next{width:48px;height:64px;margin:0 4px;font-size:2.2rem}
@media (max-width:600px){.uinv-lb-prev,.uinv-lb-next{position:absolute;bottom:14px;width:56px;height:48px}.uinv-lb-prev{left:12px}.uinv-lb-next{right:12px}.uinv-lightbox{padding:56px 6px 72px}}
`;

// Thumbnails that open in the photo viewer on a tap. `onRemove(index)`
// adds a remove corner to each. `alt` / `removeLabel` word them for
// whatever the photos are of; `caption` titles the viewer.
export function PhotoStrip({ photos, lang, onRemove, alt, removeLabel, caption }) {
  const [open, setOpen] = useState(null);
  if (!photos || !photos.length) return null;
  const altText = alt || tr(lang, 'damagePhotoAlt');
  return (
    <>
      <div className="uinv-thumbs">
        {photos.map((p, i) => (
          <div key={p.id || i} className="uinv-thumb" role="button" tabIndex={0} onClick={() => setOpen(i)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') setOpen(i); }}>
            <img src={p.data} alt={altText} />
            {onRemove && (
              <button type="button" className="uinv-thumb-x" aria-label={removeLabel || tr(lang, 'damagePhotoRemove')}
                onClick={e => { e.stopPropagation(); onRemove(i); }}>✕</button>
            )}
          </div>
        ))}
      </div>
      {open !== null && photos[open] && (
        <Lightbox lang={lang} photos={photos} start={open} alt={altText} caption={caption} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

// A button that takes or picks photos and hands back each chosen image,
// shrunk, through `onPhoto(dataUrl)` — one at a time, at most `room` of
// them. `onError()` is told when a file can't be used.
//
// On a phone (a touch screen) it asks first: "📷 Take photo" opens the
// camera, "🖼️ Choose from gallery" the photo library — some phones offer
// no camera at all from a plain image picker. On a computer it opens the
// file picker. `camera` skips the question and goes straight to the
// camera (proof photos are taken on the spot). `size` overrides how far
// the image is shrunk; `menuAlign` ('left' | 'right') which edge of the
// button the choices line up with, so they stay on screen.
const touchScreen = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  && window.matchMedia('(pointer: coarse)').matches;

export function PhotoButton({ lang, room, disabled, busyLabel, label, ariaLabel, camera = false, size, onPhoto, onError, className = 'uinv-btn uinv-btn-sm', menuAlign = 'left', style }) {
  const cameraRef = useRef(null);
  const libraryRef = useRef(null);
  const wrapRef = useRef(null);
  const [working, setWorking] = useState(false);
  const [asking, setAsking] = useState(false);
  const ask = !camera && touchScreen();

  // The choices close on a tap elsewhere or Escape.
  useEffect(() => {
    if (!asking) return undefined;
    const away = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setAsking(false); };
    const key = (e) => { if (e.key === 'Escape') setAsking(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key); };
  }, [asking]);

  const chosen = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, room);
    e.target.value = '';
    if (!files.length) return;
    setWorking(true);
    for (const file of files) {
      let shrunk = null;
      try { shrunk = await compressImage(file, size); } catch (_e) { if (onError) onError(); }
      if (shrunk) await onPhoto(shrunk.data);
    }
    setWorking(false);
  };
  // Each choice opens its picker from the tap itself, as phones require.
  const open = (ref) => { setAsking(false); if (ref.current) ref.current.click(); };
  const tap = () => {
    if (camera) open(cameraRef);
    else if (ask) setAsking(a => !a);
    else open(libraryRef);
  };
  return (
    <span className="uinv-photo-btn" ref={wrapRef} style={style}>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" data-source="camera" style={{ display: 'none' }} onChange={chosen} />
      {!camera && <input ref={libraryRef} type="file" accept="image/*" multiple={room > 1} data-source="library" style={{ display: 'none' }} onChange={chosen} />}
      <button type="button" className={className} disabled={disabled || working} aria-label={working ? undefined : ariaLabel}
        aria-haspopup={ask ? 'menu' : undefined} aria-expanded={ask ? asking : undefined} onClick={tap}>
        {working ? (busyLabel || tr(lang, 'damagePhotoBusy')) : (label || tr(lang, 'photoAdd'))}
      </button>
      {asking && (
        <span className={`uinv-photo-menu uinv-photo-menu-${menuAlign}`} role="menu">
          <button type="button" role="menuitem" className="uinv-btn" onClick={() => open(cameraRef)}>{tr(lang, 'photoTakeCamera')}</button>
          <button type="button" role="menuitem" className="uinv-btn" onClick={() => open(libraryRef)}>{tr(lang, 'photoFromGallery')}</button>
        </span>
      )}
    </span>
  );
}

// Photos picked for something not saved yet (the add-item form): held in
// the form's state as [{ data }] until it is saved.
export function PhotoPicker({ lang, photos, onChange, max, disabled }) {
  const [bad, setBad] = useState(false);
  return (
    <div className="uinv-photos">
      <PhotoStrip photos={photos} lang={lang} alt={tr(lang, 'photoAlt')} removeLabel={tr(lang, 'photoRemove')}
        onRemove={i => onChange(photos.filter((_, j) => j !== i))} />
      {photos.length < max && (
        <PhotoButton lang={lang} room={max - photos.length} disabled={disabled} className="uinv-btn"
          onPhoto={data => { setBad(false); onChange(prev => [...(Array.isArray(prev) ? prev : photos), { data }].slice(0, max)); }}
          onError={() => setBad(true)} />
      )}
      {bad && <div className="uinv-msg uinv-msg-err" role="alert" style={{ margin: 0 }}>{tr(lang, 'damagePhotoBad')}</div>}
    </div>
  );
}

// Primary photos already fetched, by item id and photo count (a change
// in count — say the first one deleted — fetches again).
const primaryCache = new Map();

// An item's primary photo (the first the owner added) as a thumbnail on
// its card, so whoever counts sees at a glance what the item looks like.
// Fetched only once the card comes near the screen: a long list doesn't
// load every picture up front. A tap opens it in the photo viewer —
// with all the item's photos when `loadAll(item)` is given and it has
// more than one (a "📷 n" badge says so) — or, `still`, it is just a
// picture (inside something else that is tapped, like a search result);
// `small` makes it 52px.
export function ItemThumb({ lang, item, load, loadAll, still = false, small = false }) {
  const T = (k, v) => tr(lang, k, v);
  const key = `${item.id}:${item.photoCount || 0}`;
  const ref = useRef(null);
  const [photo, setPhoto] = useState(() => primaryCache.get(key) || null);
  const [gone, setGone] = useState(false);
  // The viewer's photos: null = closed.
  const [big, setBig] = useState(null);
  const [bigLoading, setBigLoading] = useState(false);
  const more = !!loadAll && (item.photoCount || 0) > 1;
  const openBig = () => {
    if (!photo) return;
    setBig([photo]);
    if (!more) return;
    setBigLoading(true);
    loadAll(item).then(list => { if (list && list.length) setBig(b => (b ? list : b)); })
      .catch(() => {}).finally(() => setBigLoading(false));
  };
  useEffect(() => {
    const cached = primaryCache.get(key);
    if (cached) { setPhoto(cached); return undefined; }
    setPhoto(null); setGone(false);
    if (!item.photoCount) { setGone(true); return undefined; }   // nothing to fetch
    let done = false;
    const fetchIt = () => {
      if (done) return;
      done = true;
      load(item).then(list => {
        const first = list && list[0];
        if (first) { primaryCache.set(key, first); setPhoto(first); } else setGone(true);
      }).catch(() => setGone(true));
    };
    if (typeof IntersectionObserver !== 'function' || !ref.current) { fetchIt(); return undefined; }
    // The owner's screen scrolls inside its own panel: watch that, so the
    // margin (load a little before it shows) applies there too.
    const root = ref.current.closest('.uinv-overlay') || null;
    const watch = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { watch.disconnect(); fetchIt(); }
    }, { root, rootMargin: '300px 0px' });
    watch.observe(ref.current);
    return () => { done = true; watch.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (gone && !still) return null;
  const name = primaryText(lang, item.nameEn, item.nameEs);
  if (still) {
    return (
      <span ref={ref} className={`uinv-primary uinv-primary-still${small ? ' uinv-primary-sm' : ''}`} aria-hidden="true">
        {photo ? <img src={photo.data} alt="" /> : <span>📦</span>}
      </span>
    );
  }
  return (
    <>
      <button type="button" ref={ref} className={`uinv-primary${small ? ' uinv-primary-sm' : ''}`} disabled={!photo} onClick={openBig}
        aria-label={T('photoPrimaryOpen', { name })}>
        {photo ? <img src={photo.data} alt={T('photoPrimaryAlt', { name })} /> : <span aria-hidden="true">📷</span>}
        {photo && more && <span className="uinv-primary-n" aria-hidden="true">📷 {item.photoCount}</span>}
      </button>
      {big && (
        <Lightbox lang={lang} photos={big} alt={T('photoPrimaryAlt', { name })} caption={name} loading={bigLoading} onClose={() => setBig(null)} />
      )}
    </>
  );
}

// An item's photos on its card. Closed, it is a "📷 Photos (n)" button
// (or, for the owner of an item that has none, "📷 Add photo"); opened,
// the photos themselves, fetched then. Only the owner — `store.add` and
// `store.remove` given — can add or delete; the cleaning service looks.
//
// `store` is { load(item) → photos, add?(item, dataUrl) → { photo,
// photoCount }, remove?(item, photo) → { photoCount } }. `onCount(item,
// n)` keeps the list's own count in step. `noFirstAdd` leaves out the
// "📷 Add photo" of an item with none (the owner's card has its own 📷
// button for that); `alwaysOpen` shows the photos straight away, with no
// hide button (the edit form).
export function ItemPhotos({ lang, item, store, onCount, onError, showLabel = 'photosShow', noFirstAdd = false, alwaysOpen = false }) {
  const T = (k, v) => tr(lang, k, v);
  const canEdit = !!store.add;
  const [photos, setPhotos] = useState(null);   // null = not opened yet
  const [loading, setLoading] = useState(false);
  const [bad, setBad] = useState(false);
  const count = photos ? photos.length : (item.photoCount || 0);

  const open = async () => {
    setLoading(true);
    try { setPhotos(await store.load(item)); } catch (e) { onError(e); } finally { setLoading(false); }
  };
  useEffect(() => {
    if (alwaysOpen && photos === null) open();
    // A photo added elsewhere (the card's 📷 button) while these are shown.
    else if (photos !== null && (item.photoCount || 0) !== photos.length) open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.photoCount, alwaysOpen]);
  const add = async (data) => {
    setBad(false);
    try {
      const d = await store.add(item, data);
      // Adding from the closed state (an item with no photos yet) opens it.
      setPhotos(prev => [...(prev || []), d.photo]);
      onCount(item, d.photoCount);
    } catch (e) { onError(e); }
  };
  const remove = async (index) => {
    if (!window.confirm(T('photoRemoveConfirm'))) return;
    const photo = photos[index];
    try {
      const d = await store.remove(item, photo);
      setPhotos(prev => prev.filter(p => p.id !== photo.id));
      onCount(item, d.photoCount);
    } catch (e) { onError(e); }
  };

  if (photos === null) {
    if (alwaysOpen) return <p className="uinv-sub">{T('loading')}</p>;
    if (count > 0) {
      // The primary photo shows straight away; the button opens them all
      // (for the owner always — that's where photos are deleted — for the
      // cleaning service only when there is more than one).
      const withPrimary = !!store.loadFirst;
      return (
        <div className={`uinv-photos${withPrimary ? ' uinv-photos-primary' : ''}`}>
          {withPrimary && <ItemThumb lang={lang} item={item} load={store.loadFirst} loadAll={store.load} />}
          {(!withPrimary || canEdit || count > 1) && (
            <button type="button" className="uinv-btn uinv-btn-sm" disabled={loading} onClick={open}>{loading ? T('loading') : T(showLabel, { n: count })}</button>
          )}
        </div>
      );
    }
    if (!canEdit || noFirstAdd) return null;
    return (
      <div className="uinv-photos uinv-photo-first">
        <PhotoButton lang={lang} room={1} busyLabel={T('photoAdding')} onPhoto={add} onError={() => setBad(true)} />
        {bad && <div className="uinv-msg uinv-msg-err" role="alert" style={{ margin: 0 }}>{T('damagePhotoBad')}</div>}
      </div>
    );
  }
  return (
    <div className="uinv-photos">
      <PhotoStrip photos={photos} lang={lang} alt={T('photoAlt')} removeLabel={T('photoRemove')} onRemove={canEdit ? remove : undefined}
        caption={primaryText(lang, item.nameEn, item.nameEs) || undefined} />
      <div className="uinv-row">
        {canEdit && photos.length < MAX_ITEM_PHOTOS && <PhotoButton lang={lang} room={MAX_ITEM_PHOTOS - photos.length} busyLabel={T('photoAdding')} onPhoto={add} onError={() => setBad(true)} />}
        {canEdit && photos.length >= MAX_ITEM_PHOTOS && <span className="uinv-meta">{T('photoMax', { n: MAX_ITEM_PHOTOS })}</span>}
        {!alwaysOpen && <button type="button" className="uinv-btn uinv-btn-sm" onClick={() => setPhotos(null)}>{T('photosHide')}</button>}
      </div>
      {bad && <div className="uinv-msg uinv-msg-err" role="alert" style={{ margin: 0 }}>{T('damagePhotoBad')}</div>}
    </div>
  );
}

// Photo(s) the cleaning service may take of an item at this checkout —
// optional, and offered above all for an item that is missing or
// damaged. Green once there is one. `count` is how many the server has
// for this visit; the pictures themselves are fetched only if the person
// asks to see them.
//
// `store` is { load(item) → photos, add(item, dataUrl) → { photo,
// proofCount }, remove(item, photo) → { proofCount } }.
export function ProofPhotos({ lang, item, count, store, onCount, onError, hint }) {
  const T = (k, v) => tr(lang, k, v);
  const [photos, setPhotos] = useState(null);   // null = not fetched
  const [loading, setLoading] = useState(false);
  const [bad, setBad] = useState(false);
  const n = photos ? photos.length : (count || 0);

  // What is already stored for this visit, so a new one is added to it.
  const current = async () => (photos !== null ? photos : (n > 0 ? await store.load(item) : []));
  const add = async (data) => {
    setBad(false);
    try {
      const before = await current();
      const d = await store.add(item, data);
      setPhotos([...before, d.photo]);
      onCount(item, d.proofCount);
    } catch (e) { onError(e); }
  };
  const show = async () => {
    setLoading(true);
    try { setPhotos(await store.load(item)); } catch (e) { onError(e); } finally { setLoading(false); }
  };
  const remove = async (index) => {
    if (!window.confirm(T('proofRemoveConfirm'))) return;
    const photo = photos[index];
    try {
      const d = await store.remove(item, photo);
      setPhotos(prev => prev.filter(p => p.id !== photo.id));
      onCount(item, d.proofCount);
    } catch (e) { onError(e); }
  };

  return (
    <div className={`uinv-proof${n ? ' uinv-proof-ok' : ' uinv-proof-opt'}`}>
      <div className="uinv-proof-state">{n ? T('proofHave', { n }) : <>{T('proofOptional')} <span className="uinv-meta">{hint || T('proofOptionalHint')}</span></>}</div>
      {photos && <PhotoStrip photos={photos} lang={lang} alt={T('photoAlt')} removeLabel={T('photoRemove')} onRemove={remove} />}
      <div className="uinv-row">
        {n < MAX_PROOF_PHOTOS && (
          <PhotoButton lang={lang} room={1} camera size={PROOF_SIZE} busyLabel={T('photoAdding')}
            label={n ? T('proofAddMore') : T('proofTake')} className="uinv-btn uinv-btn-sm"
            onPhoto={add} onError={() => setBad(true)} />
        )}
        {photos === null && n > 0 && <button type="button" className="uinv-btn uinv-btn-sm" disabled={loading} onClick={show}>{loading ? T('loading') : T('proofView')}</button>}
      </div>
      {bad && <div className="uinv-msg uinv-msg-err" role="alert" style={{ margin: 0 }}>{T('damagePhotoBad')}</div>}
    </div>
  );
}
