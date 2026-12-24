// Co-owner invitations — a person the main owner added by email is not a
// co-owner until they ACCEPT (see server/core/co-owners.js). They answer
// here, and can change their mind any time: accept an invitation they
// declined, or leave a unit they co-own (that is a decline too).
//
// Mounted under the registrations router at /co-owner-invites:
//   GET  /?uid=&email=          — { invites: [units where I'm invited or declined] }
//   POST /:listingId/accept     — { uid, email } → { listing }
//   POST /:listingId/decline    — { uid, email } → { ok:true }  (also "leave")
//   POST /:listingId/resend     — { ownerUid, email } → { ok:true }  (main
//                                 owner: email the invitation again to a
//                                 co-owner who hasn't answered yet)
//
// Someone who asked to be a co-owner (co-owner-requests.js) already said
// yes, so the owner's approval makes them accepted at once.
//
// Same trust model as the rest of the app: the signed-in uid and Google
// email come from the client. The entry is found by that email (or, for a
// decline, by the uid already linked on it), so nobody can answer for an
// address that isn't theirs in the client.

'use strict';

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { warn } = require('../../../logger');
const { coOwnersOf, coOwnersHaving, coStatus, normEmail } = require('../../core/co-owners');
const { langOfUid, both } = require('../../core/user-lang');

const shortName = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0]}.`;
};
const personName = (c) => [c && c.firstName, c && c.middleName, c && c.lastName].filter(Boolean).join(' ').trim();

// An invitation as the invited person sees it.
const inviteFromRow = (row, entry) => ({
  listingId: row.id,
  apt: row.apt || '',
  communityId: row.community_id || 'kai',
  ownerName: shortName(row.owner),
  status: coStatus(entry),
  declinedAt: entry.declinedAt || null,
});

module.exports = function createCoOwnerInvites(deps) {
  const {
    supabase, requireSupabaseEnv, sendSupabaseError, getCommunityId,
    notificationToDb, publicAppUrl, auditEvent, listingFromDb,
    sendCoOwnerAnswerEmail, sendCoOwnerInviteEmail,
  } = deps;
  const router = express.Router();

  // Units of this community (approved) where this email is invited or has
  // declined. [] on any error.
  const invitesOf = async (email, communityId, uid = '') => {
    const e = normEmail(email);
    if (!e) return [];
    try {
      const { data, error } = await supabase.from('listings').select('*')
        .eq('status', 'approved').eq('community_id', communityId).contains('co_owners', coOwnersHaving({ email: e }));
      if (error) return [];
      return (data || []).filter(r => r.owner_uid !== String(uid)).map(r => {
        const entry = coOwnersOf(r).find(c => normEmail(c && c.email) === e);
        return entry && coStatus(entry) !== 'accepted' ? inviteFromRow(r, entry) : null;
      }).filter(Boolean).sort((a, b) => a.apt.localeCompare(b.apt));
    } catch (_e) { return []; }
  };

  router.get('/', async (req, res) => {
    if (!requireSupabaseEnv(res)) return;
    const uid = String(req.query.uid || '').trim();
    const email = normEmail(req.query.email);
    if (!uid || !email) return res.status(400).json({ error: 'uid and email are required.' });
    res.json({ invites: await invitesOf(email, getCommunityId(req), uid) });
  });

  const answer = async (req, res, accept) => {
    if (!requireSupabaseEnv(res)) return;
    const uid = String(req.body?.uid || '').trim();
    const email = normEmail(req.body?.email);
    if (!uid || (accept && !email)) return res.status(400).json({ error: 'Sign in with Google first.' });
    const { data: listing, error } = await supabase.from('listings').select('*').eq('id', req.params.listingId).maybeSingle();
    if (error) return sendSupabaseError(res, error);
    if (!listing) return res.status(404).json({ error: 'Unit not found.' });
    if (listing.owner_uid === uid) return res.status(400).json({ error: 'Ya eres el propietario principal de esta unidad.' });
    if (accept && listing.status !== 'approved') return res.status(409).json({ error: 'La unidad aún espera aprobación de un administrador.' });
    const list = coOwnersOf(listing);
    // Accepting needs the email the owner typed; leaving also works by the
    // uid already linked on the entry.
    const at = list.findIndex(c => c && ((email && normEmail(c.email) === email) || (!accept && c.uid && c.uid === uid)));
    if (at < 0) return res.status(404).json({ error: 'No tienes una invitación de copropietario para esta unidad (o el propietario te quitó).' });
    const before = list[at];
    const was = coStatus(before);
    const now = new Date().toISOString();
    const { declinedAt: _d, acceptedAt: _a, ...rest } = before;
    const entry = accept
      ? { ...rest, uid, status: 'accepted', acceptedAt: now }
      : { ...rest, ...(before.uid || uid ? { uid: before.uid || uid } : {}), status: 'declined', declinedAt: now };
    const next = list.map((c, i) => (i === at ? entry : c));
    const { error: uErr } = await supabase.from('listings').update({ co_owners: next }).eq('id', listing.id);
    if (uErr) return sendSupabaseError(res, uErr);
    listing.co_owners = next;
    const who = personName(entry) || entry.email || '';
    const action = accept ? 'co_owner_accepted' : (was === 'accepted' ? 'co_owner_left' : 'co_owner_declined');
    try { await auditEvent({ listingId: listing.id, actorUid: uid, actorName: who, action, after: { email: entry.email || '' } }); } catch (_e) { /* audit is best-effort */ }
    res.json(accept ? { listing: listingFromDb(listing) } : { ok: true, left: was === 'accepted' });

    // The main owner hears about it: in the app and by email.
    if (was === entry.status) return; // nothing changed (answered twice)
    setImmediate(async () => {
      const kind = accept ? 'accepted' : (was === 'accepted' ? 'left' : 'declined');
      // In the main owner's language when saved, else both.
      const lang = await langOfUid(supabase, listing.owner_uid);
      const apt = listing.apt;
      const title = {
        accepted: lang === 'en' ? `✅ ${who} accepted being a co-owner of Apt ${apt}` : `✅ ${who} aceptó ser copropietario del Apto ${apt}`,
        declined: lang === 'en' ? `🚫 ${who} declined being a co-owner of Apt ${apt}` : `🚫 ${who} no aceptó ser copropietario del Apto ${apt}`,
        left: lang === 'en' ? `🚪 ${who} left as co-owner of Apt ${apt}` : `🚪 ${who} dejó de ser copropietario del Apto ${apt}`,
      }[kind];
      const message = {
        accepted: both(lang, 'Ya puede administrar la unidad y recibe tus mismas alertas.', 'They can now manage the unit and get the same alerts as you.'),
        declined: both(lang, 'No tiene acceso. Puede aceptar más adelante desde la app.', 'They have no access. They can still accept later from the app.'),
        left: both(lang, 'Ya no tiene acceso ni recibe alertas. Puede volver a aceptar desde la app.', 'They no longer have access or get alerts. They can accept again from the app.'),
      }[kind];
      try {
        await supabase.from('notifications').insert(notificationToDb({
          id: 'not_' + uuidv4().slice(0, 8), communityId: listing.community_id || 'kai', ownerUid: listing.owner_uid, listingId: listing.id, incidentId: null,
          title, message, isRead: false, emailSent: false, emailError: '', createdAt: now, kind: 'co_owner_request',
        }));
      } catch (e) { warn('Co-owner answer notification failed: ' + (e?.message || e)); }
      if (sendCoOwnerAnswerEmail) {
        try {
          const r = await sendCoOwnerAnswerEmail({ listing, coOwner: entry, kind, appUrl: publicAppUrl(req) });
          if (r && r.sent === false && r.reason) warn('Co-owner answer email failed: ' + r.reason);
        } catch (e) { warn('Co-owner answer email failed: ' + (e?.message || e)); }
      }
    });
  };
  // The main owner sends a pending invitation again. At most once every
  // 10 minutes per person, so it can't be used to flood someone.
  const RESEND_GAP_MS = 10 * 60 * 1000;
  router.post('/:listingId/resend', async (req, res) => {
    if (!requireSupabaseEnv(res)) return;
    const ownerUid = String(req.body?.ownerUid || '').trim();
    const email = normEmail(req.body?.email);
    if (!ownerUid || !email) return res.status(400).json({ error: 'ownerUid and email are required.' });
    const { data: listing, error } = await supabase.from('listings').select('*').eq('id', req.params.listingId).maybeSingle();
    if (error) return sendSupabaseError(res, error);
    if (!listing) return res.status(404).json({ error: 'Unit not found.' });
    if (listing.owner_uid !== ownerUid) return res.status(403).json({ error: 'Solo el propietario principal puede reenviar invitaciones.' });
    if (listing.status !== 'approved') return res.status(409).json({ error: 'La unidad aún espera aprobación: la invitación sale cuando un administrador la apruebe.' });
    const list = coOwnersOf(listing);
    const at = list.findIndex(c => c && normEmail(c.email) === email);
    if (at < 0) return res.status(404).json({ error: 'Ese correo no está en los copropietarios de la unidad.' });
    const st = coStatus(list[at]);
    if (st === 'accepted') return res.status(409).json({ error: 'Ya aceptó: es copropietario.' });
    if (st === 'declined') return res.status(409).json({ error: 'Esta persona no aceptó. Puede aceptar desde la app cuando quiera; si quieres que lo reconsidere, escríbele.' });
    const last = Date.parse(list[at].invitedAt || '') || 0;
    if (Date.now() - last < RESEND_GAP_MS) return res.status(429).json({ error: 'Ya se envió hace poco. Espera unos minutos antes de reenviarla.' });
    if (!sendCoOwnerInviteEmail) return res.status(503).json({ error: 'El correo no está configurado en el servidor.' });
    // Send first; only a sent email counts for the 10-minute wait, so a
    // failed attempt can be retried at once.
    let r;
    try { r = await sendCoOwnerInviteEmail({ listing, emails: [email], appUrl: publicAppUrl(req), reminder: true }); }
    catch (e) { r = { sent: false, reason: e?.message || String(e) }; }
    if (!r || !r.sent) {
      const why = (r && (r.reason || (r.results || []).map(x => x && x.reason).filter(Boolean)[0])) || '';
      warn(`Co-owner invite resend to ${email} failed: ${why || 'unknown'}`);
      return res.status(502).json({ error: 'No se pudo enviar el correo' + (why ? `: ${why}` : '. Intenta más tarde.') });
    }
    const now = new Date().toISOString();
    // Re-read so a concurrent edit isn't overwritten; just stamp invitedAt.
    const { data: fresh } = await supabase.from('listings').select('co_owners').eq('id', listing.id).maybeSingle();
    const cur = coOwnersOf(fresh || listing);
    const next = cur.map(c => (c && normEmail(c.email) === email ? { ...c, invitedAt: now } : c));
    const { error: uErr } = await supabase.from('listings').update({ co_owners: next }).eq('id', listing.id);
    if (uErr) warn('Co-owner invitedAt save failed: ' + (uErr.message || uErr));
    try { await auditEvent({ listingId: listing.id, actorUid: ownerUid, actorName: listing.owner || '', action: 'co_owner_invite_resent', after: { email } }); } catch (_e) { /* best-effort */ }
    res.json({ ok: true, invitedAt: now });
  });

  router.post('/:listingId/accept', (req, res) => answer(req, res, true));
  router.post('/:listingId/decline', (req, res) => answer(req, res, false));

  return { router, invitesOf };
};
