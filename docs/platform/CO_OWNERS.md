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

   If the owner's unit is itself still waiting for admin approval, the
   co-owner who signs in sees "Te invitaron como copropietario del Apto
   X…" and waits — no registration form (`coOwnerInvite` in the status
   answer).

## Asking to be a co-owner (the owner approves)

Someone the owner hasn't added yet can ask:

1. In the registration form (or "Agregar unidad" once in the app) they
   type the unit's number. If it already has an approved owner, the form
   says so — "El Apto. 317 ya tiene propietario (Brian O.). ¿Lo estás
   registrando como copropietario?" (`CoOwnerAsk`).
2. "Sí, soy copropietario" turns that entry into a **co-owner request**:
   no unit details to fill in. "No, cambiar el número" clears it.
3. The request (`co_owner_requests`, see
   `server/platform/registrations/co-owner-requests.js`) goes to the
   unit's **main owner only** — an in-app alert, an email, and a
   "👥 Solicitudes de copropietario" box at the top of Mis Unidades with
   Aprobar / Rechazar. Co-owners and admins can't answer it.
4. While it waits, the person sees "Esperando al propietario del Apto
   X" (and can withdraw it). Approved, they are added to the unit's
   co-owners with their email and uid — linked at once — and get an
   email; next time they open the app they are in. Declined, they see
   the reason (optional) and can dismiss it, register a unit of their
   own, or ask again.

A unit already at 3 co-owners can't take a request (the owner removes
one first). Someone whose email is already on the unit is simply linked.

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

## The co-owner emails

All in `server/platform/units/co-owner-emails.js`, Spanish then English.
Each has a subject that starts with the state or the action, one line on
what happened, a highlighted **"👉 Qué debes hacer / What you need to
do"** box with numbered steps, the details (apartment, who, the email to
sign in with, when) and one button.

| When | To | Subject starts with | What they must do |
|---|---|---|---|
| The owner adds a co-owner's email (approved unit) | each co-owner, one email each | "Te agregaron como copropietario del Apto X — entra con Google" | Sign in with Google using *that* email |
| Someone asks to be a co-owner | the main owner only | "Acción requerida: {nombre} pide ser copropietario del Apto X — apruébalo o recházalo" | Mis Unidades → Aprobar / Rechazar |
| Same moment | the person who asked | "Solicitud enviada: copropietario del Apto X — esperando al propietario" | Nothing for now (they can withdraw it) |
| The owner approves | the person who asked | "Aprobado: ya eres copropietario del Apto X — entra con Google" | Sign in with Google using that email |
| The owner declines | the person who asked | "No aprobada: tu solicitud de copropietario del Apto X" | Talk to the owner, register their own unit, or ask again |

Buttons open the app on Mis Unidades (`/?view=my`). The person who asked
only ever sees the owner's short name ("Brian O.").

## Removing or changing a co-owner

Removing the entry, or changing its email, removes the access: the `uid`
is carried across edits only for an entry whose email is unchanged.
The owner's own email can't be a co-owner email, and two co-owners
can't share one.

## Trust model

As everywhere else in this app, the server takes the signed-in uid and
email from the client after Firebase Google sign-in; there is no ID-token
verification yet.
