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
   (`linkCoOwner`, `server/core/co-owners.js`) — but linking is not
   accepting. The answer carries `coOwnerInvites` and the app shows
   **"👥 Invitación de copropietario — ✅ Aceptar / No, gracias"** (on the
   registration screen for someone new, on Mis Unidades for someone
   already in).
4. **They must accept.** Accepting (`POST /registrations/co-owner-invites/:listingId/accept`)
   makes them a co-owner: the status answers
   `{ status:'approved', coOwner:true, listings:[…] }` — **no admin
   approval and no registration form**, the unit already is approved.

   If the owner's unit is itself still waiting for admin approval, the
   co-owner who signs in sees "Te invitaron como copropietario del Apto
   X…" and waits — no registration form (`coOwnerInvite` in the status
   answer).

### Each co-owner's status

Every entry with an email has a `status` on `listings.co_owners`:

| status | Means | Access + alerts |
|---|---|---|
| `invited` | The owner added them; no answer yet | no |
| `accepted` | They accepted (or asked and the owner approved) | yes |
| `declined` | They said no, or left later | no |

Entries saved before statuses existed: with a `uid` → `accepted` (they
were already using the unit), without → `invited`. Only the person
changes their own status: the unit form ignores any `uid`/`status` the
client sends (`carryCoOwnerLinks`).

**They can change their mind any time:**

- a declined invitation stays listed for them with **✅ Aceptar**;
- a co-owner can leave from Mis Unidades (**🚪 Salir**), which is a
  decline: no access, no alerts, and they can accept again later.

The main owner is told each time (in the app and by email): accepted,
declined, or left.

### The owner resends a pending invitation

Mis Unidades lists **"⏳ Copropietarios que aún no aceptan"** with
**📨 Reenviar invitación**; the unit's card (tap the unit — no need to
edit it) and the unit form (✏️) show each co-owner's status and the same
button. The result shows right beside the button ("✓ Enviada a … a las
…", or why it wasn't sent). Only an email that actually went out starts
the 10-minute wait, so a failed attempt can be retried at once. `POST /registrations/co-owner-invites/:listingId/resend`
— main owner only, approved units, `invited` entries only (someone who
declined can accept from the app; the owner can write to them), at most
once every 10 minutes per person (`invitedAt`). The email is marked
"Recordatorio".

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
| Inventory: everything on the owner screen (items, areas, photos, import/export, cleaning staff and their links, notes for the next visit, working checks, settings, reports, damages, history) | yes | yes, once they accept |
| Add another unit of their own (goes to admin approval) | yes | yes |

The server checks this with `isUnitOwner(row, uid)` (main owner or linked
co-owner); the client with `ownsUnit` / `isMainOwner` / `isCoOwnerOf`
(`client/src/platform/units/ownership.js`).

## Alerts

Co-owners get the same alerts as the owner:

- **Email** — `getListingOwnerEmails` includes every co-owner email that
  has **accepted**, so every email that goes to the owner (incidents,
  unit changes, inventory/checkout notices) also goes to them.
- **In-app** — each owner alert is also written for every co-owner who
  has accepted (`withCoOwnerCopies`).

Invited or declined co-owners get none.

## The co-owner emails

All in `server/platform/units/co-owner-emails.js`. Each goes in the
recipient's language when they have saved one (the app's language switch,
`app_users.language_preference`); for someone who hasn't (a co-owner who
never signed in), Spanish then English. The in-app alerts follow the same
rule. Each has a subject that starts with the state or the action, one line on
what happened, a highlighted **"👉 Qué debes hacer / What you need to
do"** box with numbered steps, the details (apartment, who, the email to
sign in with, when) and one button.

| When | To | Subject starts with | What they must do |
|---|---|---|---|
| The owner adds a co-owner's email (approved unit) | each co-owner, one email each | "Acción requerida: ¿aceptas ser copropietario del Apto X? Entra con Google para aceptar o rechazar" | Sign in with Google using *that* email, then Aceptar / No, gracias |
| The owner resends it | that co-owner | "Recordatorio — Acción requerida: ¿aceptas …" | Same |
| The co-owner accepts / declines / leaves | the main owner | "Aceptó: …" / "No aceptó: …" / "… dejó de ser copropietario …" | Nothing (remove them with ✏️ if they shouldn't be listed) |
| Someone asks to be a co-owner | the main owner only | "Acción requerida: {nombre} pide ser copropietario del Apto X — apruébalo o recházalo" | Mis Unidades → Aprobar / Rechazar |
| Same moment | the person who asked | "Solicitud enviada: copropietario del Apto X — esperando al propietario" | Nothing for now (they can withdraw it) |
| The owner approves | the person who asked | "Aprobado: ya eres copropietario del Apto X — entra con Google" | Sign in with Google using that email |
| The owner declines | the person who asked | "No aprobada: tu solicitud de copropietario del Apto X" | Talk to the owner, register their own unit, or ask again |

Buttons open the app on Mis Unidades (`/?view=my`). The person who asked
only ever sees the owner's short name ("Brian O.").

## Lookups by email (jsonb)

"Units where this email or uid is a co-owner" uses
`.contains('co_owners', coOwnersHaving({ email }))`, which sends JSON text
(`cs.[{"email":"…"}]`). Never pass an array of objects to `.contains()` on
`co_owners`: supabase-js writes it as a Postgres array literal
(`cs.{[object Object]}`), the database rejects it, and the co-owner is
never found (fixed in 1.53.2).

## Removing or changing a co-owner

Removing the entry, or changing its email, removes the access: the
`uid` and status are carried across edits only for an entry whose email
is unchanged; a new or changed email starts as `invited`.
The owner's own email can't be a co-owner email, and two co-owners
can't share one.

## Trust model

As everywhere else in this app, the server takes the signed-in uid and
email from the client after Firebase Google sign-in; there is no ID-token
verification yet.
