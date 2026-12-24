// Who owns a unit, on the client. A unit has one main owner (ownerUid)
// and up to 3 co-owners (coOwners). A co-owner the owner added by Google
// email must ACCEPT before they are one: each entry has a status
// ('invited' | 'accepted' | 'declined', see server/core/co-owners.js).
// Until the unit list reloads after they accept, their email identifies
// them.
//
// A co-owner can do what the owner does except delete the unit or change
// the co-owner list (the server enforces the same).

const norm = (v) => String(v || '').trim().toLowerCase();

// Same rules as coStatus() on the server: entries saved before statuses
// existed read as accepted when linked (uid), invited otherwise.
export const coOwnerStatus = (c) => {
  if (!c) return 'contact';
  if (c.status === 'invited' || c.status === 'accepted' || c.status === 'declined') return c.status;
  if (c.uid) return 'accepted';
  return c.email ? 'invited' : 'contact';
};

export const isMainOwner = (l, user) => !!(user?.uid && l && l.ownerUid === user.uid);

export const isCoOwnerOf = (l, user) => {
  if (!l || !user || isMainOwner(l, user)) return false;
  const email = norm(user.email);
  return (l.coOwners || []).some(c => c && coOwnerStatus(c) === 'accepted' && ((c.uid && c.uid === user.uid) || (email && norm(c.email) === email)));
};

// The owner or a co-owner who accepted: the unit is one of "my units".
export const ownsUnit = (l, user) => isMainOwner(l, user) || isCoOwnerOf(l, user);
