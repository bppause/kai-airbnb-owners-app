# Co-owners as registered users

A unit has one **main owner** (`listings.owner_uid`) and up to 3
**co-owners** in `listings.co_owners` (JSONB, no schema change):

```json
{ "firstName": "Ana", "middleName": "", "lastName": "Gil",
  "whatsapp": "+57…", "email": "ana@gmail.com", "uid": "<firebase uid>" }
```

`email` is optional. Without it a co-owner is only a contact (as before).
With it, they are a registered user of the unit.

## How a co-owner gets in

1. The owner (or an admin) adds the co-owner's **Google email** in the
   unit form (Mis Unidades → ✏️ → Propietarios adicionales).
2. If the unit is approved, the co-owner gets an **invitation email**
   (Spanish + English) with a link to the app. A unit still pending
   approval sends the invitation when an admin approves it.
3. The co-owner signs in with Google using that email. On that sign-in
   `GET /registrations/status?uid&email` writes their `uid` on the entry
   (`linkCoOwner`, `server/core/co-owners.js`) and answers
   `{ status:'approved', coOwner:true, listings:[…] }`: **no admin
   approval and no registration form** — the unit already is approved.

## What a co-owner can do

Everything the main owner can do on that unit, except **delete the unit**
or **change the co-owner list**:

| | Main owner | Co-owner |
|---|---|---|
| See the unit in Mis Unidades | yes | yes (tagged "👥 Copropietario") |
| Edit unit details (rooms, guests, operator, Airbnb) | yes | yes |
| Change co-owners | yes | no (shown read-only) |
| Delete the unit | yes | no |
| Incidents: mark seen, verify (Step 1), add resolution (Step 2) | yes | yes |
| Inventory: everything on the owner screen | yes | yes |
| Add another unit of their own (goes to admin approval) | yes | yes |

The server checks this with `isUnitOwner(row, uid)` (main owner or linked
co-owner); the client with `ownsUnit` / `isMainOwner` / `isCoOwnerOf`
(`client/src/platform/units/ownership.js`).

## Alerts

Co-owners get the same alerts as the owner:

- **Email** — `getListingOwnerEmails` includes every co-owner email, so
  every email that goes to the owner (incidents, unit changes,
  inventory/checkout notices) also goes to them, from the moment their
  email is on the unit.
- **In-app** — each owner alert is also written for every *linked*
  co-owner (`withCoOwnerCopies`), so it starts after their first sign-in.

## Removing or changing a co-owner

Removing the entry, or changing its email, removes the access: the `uid`
is carried across edits only for an entry whose email is unchanged.
The owner's own email can't be a co-owner email, and two co-owners
can't share one.

## Trust model

As everywhere else in this app, the server takes the signed-in uid and
email from the client after Firebase Google sign-in; there is no ID-token
verification yet.
