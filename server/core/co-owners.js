// Co-owners as registered users.
//
// A unit (listings row) has one main owner (owner_uid) and up to 3
// co-owners in `co_owners` (JSONB): { firstName, middleName, lastName,
// whatsapp, email?, uid? }. The main owner adds a co-owner's Google email;
// the first time that person signs in with it (GET /registrations/status
// with their email) their uid is written on the entry, and from then on
// every check by uid treats them as an owner of the unit:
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

const coOwnersOf = (row) => {
  const list = row && (row.co_owners !== undefined ? row.co_owners : row.coOwners);
  return Array.isArray(list) ? list : [];
};

// Whether `uid` is a linked co-owner of the unit.
const isCoOwner = (row, uid) => !!uid && coOwnersOf(row).some(c => c && c.uid && c.uid === String(uid));

// The main owner or a linked co-owner.
const isUnitOwner = (row, uid) => !!uid && !!row && (row.owner_uid === String(uid) || row.ownerUid === String(uid) || isCoOwner(row, uid));

// Co-owners' uids (only those who have signed in) and emails.
const coOwnerUids = (row) => [...new Set(coOwnersOf(row).map(c => c && c.uid).filter(Boolean))];
const coOwnerEmails = (row) => [...new Set(coOwnersOf(row).map(c => normEmail(c && c.email)).filter(Boolean))];

// Keeps each co-owner's link (uid) across an edit of the list: an entry
// keeps the uid of the entry with the same email before; a changed or
// removed email loses it (that person no longer has access).
const carryCoOwnerLinks = (next, before) => {
  const byEmail = new Map(coOwnersOf({ co_owners: before }).filter(c => c && c.email && c.uid).map(c => [normEmail(c.email), c.uid]));
  return (next || []).map(c => {
    const uid = c.email ? byEmail.get(normEmail(c.email)) : null;
    const { uid: _drop, ...rest } = c;
    return uid ? { ...rest, uid } : rest;
  });
};

// Emails on `next` that were not on `before`: the co-owners to invite.
const newCoOwnerEmails = (next, before) => {
  const had = new Set(coOwnerEmails({ co_owners: before }));
  return coOwnerEmails({ co_owners: next }).filter(e => !had.has(e));
};

// On sign-in: writes `uid` on every co-owner entry with this email (any
// community, approved units only) that doesn't have it yet. Returns the
// approved units this person co-owns, linked. Never throws: a database
// without the column, or any error, reads as "co-owns nothing".
const linkCoOwner = async (supabase, uid, email, warn = () => {}) => {
  const e = normEmail(email);
  if (!uid || !e) return [];
  try {
    const { data, error } = await supabase.from('listings').select('*')
      .eq('status', 'approved').contains('co_owners', [{ email: e }]);
    if (error) { warn('Co-owner lookup failed: ' + (error.message || error)); return []; }
    const rows = [];
    for (const row of data || []) {
      if (row.owner_uid === String(uid)) continue; // the main owner, listed as co-owner too
      const list = coOwnersOf(row);
      if (list.some(c => normEmail(c && c.email) === e && c.uid !== String(uid))) {
        const next = list.map(c => (normEmail(c && c.email) === e ? { ...c, uid: String(uid) } : c));
        const { error: uErr } = await supabase.from('listings').update({ co_owners: next }).eq('id', row.id);
        if (uErr) { warn('Co-owner link failed: ' + (uErr.message || uErr)); continue; }
        row.co_owners = next;
      }
      rows.push(row);
    }
    return rows;
  } catch (err) {
    warn('Co-owner link failed: ' + (err && err.message || err));
    return [];
  }
};

// An in-app alert for the unit's owner, plus the same alert for each
// co-owner who has signed in (alerts are per person: notifications.owner_uid).
// `newId()` makes each copy's id.
const withCoOwnerCopies = (note, row, newId) => [
  note,
  ...coOwnerUids(row).filter(uid => uid !== note.ownerUid).map(uid => ({ ...note, id: newId(), ownerUid: uid })),
];

module.exports = {
  withCoOwnerCopies,
  normEmail, coOwnersOf, isCoOwner, isUnitOwner, coOwnerUids, coOwnerEmails,
  carryCoOwnerLinks, newCoOwnerEmails, linkCoOwner,
};
