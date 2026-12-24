// Co-owners as registered users.
//
// A unit (listings row) has one main owner (owner_uid) and up to 3
// co-owners in `co_owners` (JSONB): { firstName, middleName, lastName,
// whatsapp, email?, uid?, status?, acceptedAt?, declinedAt? }. The main
// owner adds a co-owner's Google email; that person must ACCEPT before
// they are a co-owner:
//
//   status 'invited'  — added by the owner, hasn't answered yet;
//   status 'accepted' — said yes (or asked to be one and the owner
//                       approved): a co-owner, with access and alerts;
//   status 'declined' — said no, or later removed themselves. They can
//                       still accept later; the owner can take them off.
//
// Entries saved before statuses existed: with a uid → accepted (they were
// already using the unit), without → invited. An entry with no email is
// only a contact. The first time the person signs in (GET
// /registrations/status with their email) their uid is written on the
// entry; once accepted, every check by uid treats them as an owner of the
// unit:
//
//   - the unit is in their "My Units", and their membership is approved
//     without a registration of their own (the unit already is);
//   - they can do what the owner does — edit the unit, the inventory,
//     incidents — except delete the unit or change the co-owner list;
//   - they get the owner's alerts: in-app notifications (once linked) and
//     emails (as soon as their email is on the unit).
//
// Pure helpers plus one DB helper (linkCoOwner). No other I/O.

'use strict';

const normEmail = (v) => String(v || '').trim().toLowerCase();

// The filter value for "co_owners has an entry with these fields", for
// supabase-js `.contains('co_owners', …)`. It must be a JSON string:
// given an array, supabase-js writes a Postgres array literal
// ({[object Object]}), which a jsonb column rejects, and the lookup fails.
const coOwnersHaving = (fields) => JSON.stringify([fields]);

const coOwnersOf = (row) => {
  const list = row && (row.co_owners !== undefined ? row.co_owners : row.coOwners);
  return Array.isArray(list) ? list : [];
};

// An entry's status (see above): 'invited' | 'accepted' | 'declined' |
// 'contact' (no email: not a user).
const coStatus = (c) => {
  if (!c) return 'contact';
  if (c.status === 'invited' || c.status === 'accepted' || c.status === 'declined') return c.status;
  if (c.uid) return 'accepted';
  return c.email ? 'invited' : 'contact';
};
const isActiveCoOwner = (c) => coStatus(c) === 'accepted' && !!(c && c.uid);

// Whether `uid` is a co-owner of the unit who has accepted.
const isCoOwner = (row, uid) => !!uid && coOwnersOf(row).some(c => isActiveCoOwner(c) && c.uid === String(uid));

// The main owner or a linked co-owner.
const isUnitOwner = (row, uid) => !!uid && !!row && (row.owner_uid === String(uid) || row.ownerUid === String(uid) || isCoOwner(row, uid));

// Accepted co-owners' uids (alerts, access); every co-owner email on the
// unit; the emails of those still to answer (invitations to send); the
// emails of accepted ones (they get the owner's emails).
const coOwnerUids = (row) => [...new Set(coOwnersOf(row).filter(isActiveCoOwner).map(c => c.uid))];
const coOwnerEmails = (row) => [...new Set(coOwnersOf(row).map(c => normEmail(c && c.email)).filter(Boolean))];
const invitedCoOwnerEmails = (row) => [...new Set(coOwnersOf(row).filter(c => coStatus(c) === 'invited').map(c => normEmail(c.email)).filter(Boolean))];
const acceptedCoOwnerEmails = (row) => [...new Set(coOwnersOf(row).filter(c => coStatus(c) === 'accepted').map(c => normEmail(c.email)).filter(Boolean))];

// Keeps each co-owner's link and answer across an edit of the list: an
// entry keeps the uid, status and dates of the entry with the same email
// before; a new or changed email starts as 'invited' (they must accept);
// a removed email loses everything (no access). Whatever the client sent
// for uid / status / dates is ignored: only the person answers.
const LINK_KEYS = ['uid', 'status', 'acceptedAt', 'declinedAt', 'invitedAt'];
const carryCoOwnerLinks = (next, before) => {
  const byEmail = new Map(coOwnersOf({ co_owners: before }).filter(c => c && c.email).map(c => [normEmail(c.email), c]));
  return (next || []).map(c => {
    const rest = Object.fromEntries(Object.entries(c || {}).filter(([k]) => !LINK_KEYS.includes(k)));
    if (!rest.email) return rest;
    const prev = byEmail.get(normEmail(rest.email));
    if (!prev) return { ...rest, status: 'invited' };
    const kept = { ...rest, status: coStatus(prev) };
    for (const k of ['uid', 'acceptedAt', 'declinedAt', 'invitedAt']) if (prev[k]) kept[k] = prev[k];
    return kept;
  });
};

// Emails on `next` that were not on `before`: the co-owners to invite.
const newCoOwnerEmails = (next, before) => {
  const had = new Set(coOwnerEmails({ co_owners: before }));
  return coOwnerEmails({ co_owners: next }).filter(e => !had.has(e));
};

// On sign-in: writes `uid` (and the status, made explicit) on every
// co-owner entry with this email (any community, approved units only)
// that doesn't have them yet — linking does NOT accept: an invited person
// stays invited. Returns { accepted: [units they co-own], invites: [units
// where they are invited or declined] }, each a listings row. Never
// throws: a database without the column, or any error, reads as nothing.
const linkCoOwner = async (supabase, uid, email, warn = () => {}) => {
  const e = normEmail(email);
  const none = { accepted: [], invites: [] };
  if (!uid || !e) return none;
  try {
    const { data, error } = await supabase.from('listings').select('*')
      .eq('status', 'approved').contains('co_owners', coOwnersHaving({ email: e }));
    if (error) { warn('Co-owner lookup failed: ' + (error.message || error)); return none; }
    const out = { accepted: [], invites: [] };
    for (const row of data || []) {
      if (row.owner_uid === String(uid)) continue; // the main owner, listed as co-owner too
      const list = coOwnersOf(row);
      const mine = list.find(c => normEmail(c && c.email) === e);
      if (!mine) continue;
      if (mine.uid !== String(uid) || !mine.status) {
        // The status is worked out before the uid is added, so a legacy
        // invited entry doesn't read as accepted once linked.
        const next = list.map(c => (normEmail(c && c.email) === e ? { ...c, status: coStatus(c), uid: String(uid) } : c));
        const { error: uErr } = await supabase.from('listings').update({ co_owners: next }).eq('id', row.id);
        if (uErr) { warn('Co-owner link failed: ' + (uErr.message || uErr)); continue; }
        row.co_owners = next;
      }
      const st = coStatus(coOwnersOf(row).find(c => normEmail(c && c.email) === e));
      (st === 'accepted' ? out.accepted : out.invites).push(row);
    }
    return out;
  } catch (err) {
    warn('Co-owner link failed: ' + (err && err.message || err));
    return none;
  }
};

// The entry of this person (by email, else uid) on a unit, or null.
const entryFor = (row, { uid, email } = {}) => {
  const e = normEmail(email);
  const list = coOwnersOf(row);
  return (e && list.find(c => normEmail(c && c.email) === e)) || (uid && list.find(c => c && c.uid === String(uid))) || null;
};

// An in-app alert for the unit's owner, plus the same alert for each
// co-owner who has accepted (alerts are per person: notifications.owner_uid).
// `newId()` makes each copy's id.
const withCoOwnerCopies = (note, row, newId) => [
  note,
  ...coOwnerUids(row).filter(uid => uid !== note.ownerUid).map(uid => ({ ...note, id: newId(), ownerUid: uid })),
];

module.exports = {
  withCoOwnerCopies,
  normEmail, coOwnersHaving, coOwnersOf, coStatus, isActiveCoOwner, isCoOwner, isUnitOwner, coOwnerUids, coOwnerEmails,
  invitedCoOwnerEmails, acceptedCoOwnerEmails, entryFor,
  carryCoOwnerLinks, newCoOwnerEmails, linkCoOwner,
};
