// Who owns a unit, on the client. A unit has one main owner (ownerUid)
// and up to 3 co-owners (coOwners). A co-owner the owner added by Google
// email is a registered user: once they sign in with it, the server saves
// their uid on the entry (see server/core/co-owners.js). Until the unit
// list reloads after that first sign-in, their email identifies them.
//
// A co-owner can do what the owner does except delete the unit or change
// the co-owner list (the server enforces the same).

const norm = (v) => String(v || '').trim().toLowerCase();

export const isMainOwner = (l, user) => !!(user?.uid && l && l.ownerUid === user.uid);

export const isCoOwnerOf = (l, user) => {
  if (!l || !user || isMainOwner(l, user)) return false;
  const email = norm(user.email);
  return (l.coOwners || []).some(c => c && ((c.uid && c.uid === user.uid) || (email && norm(c.email) === email)));
};

// The owner or a co-owner: the unit is one of "my units".
export const ownsUnit = (l, user) => isMainOwner(l, user) || isCoOwnerOf(l, user);
