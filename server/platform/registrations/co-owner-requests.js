// Co-owner requests — someone asks to be a co-owner of a unit that already
// has an owner (they typed its number in the registration or add-unit
// form and answered "yes, I'm a co-owner"). Only the unit's MAIN owner
// approves: approving adds them to listings.co_owners (with their email and
// uid, as 'accepted': they asked, so they already said yes) and from then
// on they are a co-owner
// like one the owner added (see server/core/co-owners.js). Declining tells
// them so. Table: co_owner_requests (supabase/schema.sql).
//
// Mounted under the registrations router at /co-owner-requests:
//   POST /                 — { uid, email, firstName, lastName, whatsapp, apt } → { request } | { linked:true }
//   GET  /?uid=            — { incoming: [pending requests for units I own], outgoing: [my recent requests] }
//   POST /:id/approve      — { ownerUid, ownerName }  (main owner only)
//   POST /:id/decline      — { ownerUid, ownerName, reason? }  (main owner only)
//   POST /:id/cancel       — { uid }  (the person who asked)

'use strict';

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { warn } = require('../../../logger');
const { coOwnersOf, coStatus, normEmail } = require('../../core/co-owners');
const { langOfUid, both } = require('../../core/user-lang');

const MAX_CO_OWNERS = 3;
const clip = (v, n = 120) => String(v == null ? '' : v).trim().slice(0, n);
// "Brian O." — enough for someone to recognise the owner, no more.
const shortName = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0]}.`;
};

const requestFromDb = (r, listing = null) => ({
  id: r.id,
  listingId: r.listing_id,
  apt: listing ? listing.apt || '' : (r.apt || ''),
  ownerName: listing ? shortName(listing.owner) : '',
  requesterUid: r.requester_uid,
  requesterEmail: r.requester_email || '',
  firstName: r.first_name || '',
  middleName: r.middle_name || '',
  lastName: r.last_name || '',
  whatsapp: r.whatsapp || '',
  status: r.status,
  reason: r.reason || '',
  createdAt: r.created_at,
  decidedAt: r.decided_at || null,
});

module.exports = function createCoOwnerRequests(deps) {
  const {
    supabase, requireSupabaseEnv, sendSupabaseError, getCommunityId, isValidEmail,
    notificationToDb, publicAppUrl, auditEvent,
    sendCoOwnerRequestEmail, sendCoOwnerRequestReceivedEmail, sendCoOwnerDecisionEmail,
  } = deps;
  const router = express.Router();
  const tableMissing = (res) => res.status(503).json({ error: 'Co-owner requests need the latest database update: run supabase/schema.sql in the Supabase SQL Editor.' });

  const notify = async (row) => {
    try { await supabase.from('notifications').insert(notificationToDb(row)); }
    catch (e) { warn('Co-owner request notification failed: ' + (e?.message || e)); }
  };
  const listingsById = async (ids) => {
    if (!ids.length) return new Map();
    const { data } = await supabase.from('listings').select('*').in('id', [...new Set(ids)]);
    return new Map((data || []).map(l => [l.id, l]));
  };

  // A requester's recent requests (newest first) for the status screen.
  // [] when the table isn't there yet.
  const requestsOf = async (uid, communityId) => {
    const { data, error } = await supabase.from('co_owner_requests').select('*')
      .eq('requester_uid', String(uid)).eq('community_id', communityId)
      .order('created_at', { ascending: false }).limit(10);
    if (error || !data) return [];
    const ls = await listingsById(data.map(r => r.listing_id));
    return data.filter(r => r.status === 'pending' || r.status === 'declined').map(r => requestFromDb(r, ls.get(r.listing_id)));
  };

  router.post('/', async (req, res) => {
    if (!requireSupabaseEnv(res)) return;
    const b = req.body || {};
    const uid = clip(b.uid, 200);
    const email = normEmail(b.email);
    const apt = clip(b.apt, 10);
    const whatsapp = clip(b.whatsapp, 40);
    const communityId = getCommunityId(req);
    if (!uid || !email || !isValidEmail(email)) return res.status(400).json({ error: 'Sign in with Google first.' });
    if (!/^[0-9]{3}$/.test(apt)) return res.status(400).json({ error: 'El apartamento debe tener 3 dígitos.' });
    if (whatsapp.replace(/\D/g, '').length < 10) return res.status(400).json({ error: 'Tu WhatsApp con código de país es requerido (mín. 10 dígitos).' });
    const { data: listing, error: lErr } = await supabase.from('listings').select('*')
      .eq('community_id', communityId).eq('apt', apt).eq('status', 'approved').limit(1).maybeSingle();
    if (lErr) return sendSupabaseError(res, lErr);
    if (!listing) return res.status(404).json({ error: `El Apto ${apt} no tiene un propietario aprobado todavía: no hay a quién pedirle acceso.` });
    if (listing.owner_uid === uid) return res.status(400).json({ error: 'Ya eres el propietario de este apartamento.' });
    const cos = coOwnersOf(listing);
    // Already on the list by this email (the owner added them): asking is
    // saying yes, so they are linked and accepted now.
    const mine = cos.findIndex(c => c && normEmail(c.email) === email);
    if (mine >= 0) {
      if (cos[mine].uid !== uid || coStatus(cos[mine]) !== 'accepted') {
        const { declinedAt: _d, ...prev } = cos[mine];
        const next = cos.map((c, i) => (i === mine ? { ...prev, uid, status: 'accepted', acceptedAt: new Date().toISOString() } : c));
        const { error } = await supabase.from('listings').update({ co_owners: next }).eq('id', listing.id);
        if (error) return sendSupabaseError(res, error);
      }
      return res.json({ linked: true, apt });
    }
    if (cos.some(c => c && c.uid === uid && coStatus(c) === 'accepted')) return res.json({ linked: true, apt });
    if (cos.length >= MAX_CO_OWNERS) return res.status(400).json({ error: `El Apto ${apt} ya tiene ${MAX_CO_OWNERS} copropietarios, el máximo. Pídele al propietario que quite uno.` });
    const { data: open, error: oErr } = await supabase.from('co_owner_requests').select('*')
      .eq('listing_id', listing.id).eq('requester_uid', uid).eq('status', 'pending').limit(1).maybeSingle();
    if (oErr) return tableMissing(res);
    if (open) return res.json({ request: requestFromDb(open, listing), existing: true });
    const now = new Date().toISOString();
    const row = {
      id: 'cor_' + uuidv4().slice(0, 12), community_id: communityId, listing_id: listing.id,
      requester_uid: uid, requester_email: email,
      first_name: clip(b.firstName), middle_name: clip(b.middleName), last_name: clip(b.lastName),
      whatsapp, status: 'pending', reason: '', created_at: now, updated_at: now,
    };
    if (!row.first_name && !row.last_name) row.first_name = email.split('@')[0];
    const { error } = await supabase.from('co_owner_requests').insert(row);
    if (error) return tableMissing(res);
    await auditEvent({ listingId: listing.id, actorUid: uid, actorName: [row.first_name, row.last_name].filter(Boolean).join(' '), action: 'co_owner_requested', after: { email, whatsapp } });
    res.json({ request: requestFromDb(row, listing) });
    setImmediate(async () => {
      const who = [row.first_name, row.last_name].filter(Boolean).join(' ');
      const lang = await langOfUid(supabase, listing.owner_uid); // the main owner's
      await notify({
        id: 'not_' + uuidv4().slice(0, 8), communityId, ownerUid: listing.owner_uid, listingId: listing.id, incidentId: null,
        title: lang === 'en' ? `👥 Action required: ${who} asks to be a co-owner of Apt ${listing.apt}` : `👥 Acción requerida: ${who} pide ser copropietario del Apto ${listing.apt}`,
        message: both(lang, `${who} (${email}) pide acceso como copropietario. Apruébalo o recházalo en Mis Unidades → "Solicitudes de copropietario".`, `${who} (${email}) asks for co-owner access. Approve or decline under My Units → "Co-owner requests".`),
        isRead: false, emailSent: false, emailError: '', createdAt: now, kind: 'co_owner_request',
      });
      if (sendCoOwnerRequestEmail) {
        const r = await sendCoOwnerRequestEmail({ listing, request: row, appUrl: publicAppUrl(req) });
        if (r && r.sent === false && r.reason) warn('Co-owner request email failed: ' + r.reason);
      }
      // And to them: sent, nothing to do but wait.
      if (sendCoOwnerRequestReceivedEmail) {
        const r = await sendCoOwnerRequestReceivedEmail({ listing, request: row, appUrl: publicAppUrl(req) });
        if (r && r.sent === false && r.reason) warn('Co-owner request-sent email failed: ' + r.reason);
      }
    });
  });

  router.get('/', async (req, res) => {
    if (!requireSupabaseEnv(res)) return;
    const uid = clip(req.query.uid, 200);
    if (!uid) return res.status(400).json({ error: 'uid is required.' });
    const communityId = getCommunityId(req);
    const { data: owned, error: oErr } = await supabase.from('listings').select('*')
      .eq('community_id', communityId).eq('owner_uid', uid).eq('status', 'approved');
    if (oErr) return sendSupabaseError(res, oErr);
    let incoming = [];
    if ((owned || []).length) {
      const { data, error } = await supabase.from('co_owner_requests').select('*')
        .in('listing_id', owned.map(l => l.id)).eq('status', 'pending').order('created_at', { ascending: true });
      if (!error) {
        const ls = new Map(owned.map(l => [l.id, l]));
        incoming = (data || []).map(r => requestFromDb(r, ls.get(r.listing_id)));
      }
    }
    res.json({ incoming, outgoing: await requestsOf(uid, communityId) });
  });

  // The pending request and its unit, for the main owner deciding on it.
  const forOwner = async (req, res) => {
    const ownerUid = clip(req.body?.ownerUid, 200);
    if (!ownerUid) { res.status(400).json({ error: 'ownerUid is required.' }); return null; }
    const { data: r, error } = await supabase.from('co_owner_requests').select('*').eq('id', req.params.id).maybeSingle();
    if (error) { tableMissing(res); return null; }
    if (!r) { res.status(404).json({ error: 'Solicitud no encontrada.' }); return null; }
    const { data: listing, error: lErr } = await supabase.from('listings').select('*').eq('id', r.listing_id).maybeSingle();
    if (lErr) { sendSupabaseError(res, lErr); return null; }
    if (!listing || listing.owner_uid !== ownerUid) { res.status(403).json({ error: 'Solo el propietario principal de la unidad puede aprobar o rechazar copropietarios.' }); return null; }
    if (r.status !== 'pending') { res.status(409).json({ error: 'Esta solicitud ya fue respondida o cancelada.' }); return null; }
    return { r, listing, ownerUid };
  };

  const decide = async (req, res, approved) => {
    if (!requireSupabaseEnv(res)) return;
    const found = await forOwner(req, res);
    if (!found) return;
    const { r, listing, ownerUid } = found;
    const now = new Date().toISOString();
    const ownerName = clip(req.body?.ownerName) || listing.owner || 'Owner';
    if (approved) {
      const cos = coOwnersOf(listing);
      const email = normEmail(r.requester_email);
      const at = cos.findIndex(c => c && (normEmail(c.email) === email || c.uid === r.requester_uid));
      if (at < 0 && cos.length >= MAX_CO_OWNERS) return res.status(400).json({ error: `El Apto ${listing.apt} ya tiene ${MAX_CO_OWNERS} copropietarios. Quita uno (✏️ Editar) antes de aprobar.` });
      const entry = { firstName: r.first_name || '', middleName: r.middle_name || '', lastName: r.last_name || '', whatsapp: r.whatsapp || '', email, uid: r.requester_uid, status: 'accepted', acceptedAt: now };
      const next = at >= 0 ? cos.map((c, i) => {
        if (i !== at) return c;
        const { declinedAt: _d, ...prev } = c;
        return { ...prev, email, uid: r.requester_uid, whatsapp: c.whatsapp || entry.whatsapp, status: 'accepted', acceptedAt: now };
      }) : [...cos, entry];
      const { error: uErr } = await supabase.from('listings').update({ co_owners: next }).eq('id', listing.id);
      if (uErr) return sendSupabaseError(res, uErr);
      listing.co_owners = next;
    }
    const patch = { status: approved ? 'approved' : 'declined', reason: approved ? '' : clip(req.body?.reason, 500), decided_by_uid: ownerUid, decided_at: now, updated_at: now };
    const { error } = await supabase.from('co_owner_requests').update(patch).eq('id', r.id);
    if (error) return sendSupabaseError(res, error);
    // Any other pending request of theirs for this unit is settled too.
    await supabase.from('co_owner_requests').update({ status: 'cancelled', updated_at: now }).eq('listing_id', listing.id).eq('requester_uid', r.requester_uid).eq('status', 'pending');
    const done = { ...r, ...patch };
    await auditEvent({ listingId: listing.id, actorUid: ownerUid, actorName: ownerName, action: approved ? 'co_owner_request_approved' : 'co_owner_request_declined', reason: patch.reason, after: { email: r.requester_email } });
    res.json({ request: requestFromDb(done, listing), listing: approved ? deps.listingFromDb(listing) : undefined });
    setImmediate(async () => {
      const lang = await langOfUid(supabase, r.requester_uid); // the requester's
      const en = lang === 'en';
      await notify({
        id: 'not_' + uuidv4().slice(0, 8), communityId: listing.community_id || 'kai', ownerUid: r.requester_uid, listingId: listing.id, incidentId: null,
        title: approved
          ? (en ? `✅ You're a co-owner of Apt ${listing.apt}` : `✅ Eres copropietario del Apto ${listing.apt}`)
          : (en ? `🚫 Co-owner request not approved — Apt ${listing.apt}` : `🚫 Solicitud de copropietario no aprobada — Apto ${listing.apt}`),
        message: approved
          ? both(lang, 'El propietario aprobó tu solicitud.', 'The owner approved your request.')
          : both(lang, `El propietario no aprobó tu solicitud.${patch.reason ? ' Motivo: ' + patch.reason : ''}`, `The owner declined your request.${patch.reason ? ' Reason: ' + patch.reason : ''}`),
        isRead: false, emailSent: false, emailError: '', createdAt: now, kind: 'co_owner_request',
      });
      if (sendCoOwnerDecisionEmail) {
        const m = await sendCoOwnerDecisionEmail({ listing, request: done, approved, appUrl: publicAppUrl(req) });
        if (m && m.sent === false && m.reason) warn('Co-owner decision email failed: ' + m.reason);
      }
    });
  };
  router.post('/:id/approve', (req, res) => decide(req, res, true));
  router.post('/:id/decline', (req, res) => decide(req, res, false));

  router.post('/:id/cancel', async (req, res) => {
    if (!requireSupabaseEnv(res)) return;
    const uid = clip(req.body?.uid, 200);
    const { data: r, error } = await supabase.from('co_owner_requests').select('*').eq('id', req.params.id).maybeSingle();
    if (error) return tableMissing(res);
    if (!r || r.requester_uid !== uid) return res.status(404).json({ error: 'Solicitud no encontrada.' });
    if (r.status === 'pending' || r.status === 'declined') {
      const { error: uErr } = await supabase.from('co_owner_requests').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', r.id);
      if (uErr) return sendSupabaseError(res, uErr);
    }
    res.json({ ok: true });
  });

  return { router, requestsOf };
};
