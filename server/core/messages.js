// Messages in the user's language.
//
// The app sends its language on every request (`X-App-Lang: en | es-CO`,
// see client/src/core/api.js). `localizeResponses` (mounted once in
// server/index.js, before every router) reads it into `req.lang` and
// rewrites the `error` / `message` of a JSON answer into that language,
// using the table below. So route code keeps writing its message in one
// language, and nobody sees a Spanish error in an English screen or the
// other way round.
//
// The table holds both versions of every message a user can see:
// [spanish, english]. `{a}`, `{b}`, `{c}` stand for the variable parts
// (numbers, names); they are carried across, and translated too when they
// are themselves in the table (e.g. "Item 3: {a}"). A message that is not
// in the table is left as it is.
//
// `msg(req, es, en)` is for new code that wants to pick directly.

'use strict';

const T = [
  // ── General / access ────────────────────────────────────────────────
  ['Supabase no está configurado. Agrega SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.', 'Supabase is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'],
  ['No encontrado.', 'Not found'],
  ['No encontrado.', 'Not found.'],
  ['Acceso denegado.', 'Forbidden'],
  ['Acceso denegado.', 'Forbidden.'],
  ['Primero entra con Google.', 'Sign in with Google first.'],
  ['uid es requerido.', 'uid is required.'],
  ['uid es requerido.', 'uid required'],
  ['uid y email son requeridos.', 'uid and email are required.'],
  ['uid o email es requerido.', 'uid or email is required.'],
  ['uid, email y rol son requeridos.', 'uid, email and role are required.'],
  ['ownerUid es requerido.', 'ownerUid is required.'],
  ['ownerUid y email son requeridos.', 'ownerUid and email are required.'],
  ['reviewerUid es requerido.', 'reviewerUid is required.'],
  ['action y resolution son requeridos.', 'action and resolution are required.'],
  ['actorUid y actorEmail son requeridos.', 'actorUid and actorEmail are required.'],
  ['actorUid, actorEmail y aptId son requeridos.', 'actorUid, actorEmail and aptId are required.'],
  ['Solo administrador global.', 'Global admin only.'],
  ['Se requiere acceso de administrador de la comunidad.', 'Community admin access required.'],
  ['Se requiere administrador de la comunidad o global.', 'Community admin or global admin required.'],
  ['El envío del email tardó más de 12 segundos.', 'Email send timed out after 12 seconds'],

  // ── Admin / communities / email / audit / analytics ─────────────────
  ['Solo un administrador global puede cambiar la configuración.', 'Only a global admin can change the settings.'],
  ['Solo un administrador global puede delegar administradores.', 'Only a global admin can delegate admins.'],
  ['Solo un administrador global puede ver usuarios.', 'Only a global admin can see users.'],
  ['Solo usuarios registrados y aprobados pueden ser delegados para aprobar/rechazar registros.', 'Only registered, approved users can be delegated to approve or decline registrations.'],
  ['Las analíticas están disponibles solo para administrador global.', 'Analytics are available to global admins only.'],
  ['Solo un administrador global puede ver los logs de auditoría.', 'Only a global admin can see the audit logs.'],
  ['El id de la comunidad solo puede tener minúsculas, números y guiones.', 'Community id must be lowercase letters, numbers, and hyphens only.'],
  ['Comunidad no encontrada.', 'Community not found.'],
  ['Los overrides no están habilitados para esta comunidad.', 'Config overrides are not enabled for this community.'],
  ['No se puede eliminar la comunidad predeterminada.', 'The default community cannot be deleted.'],
  ['Solo un administrador global o admin de esta comunidad puede actualizar la comunidad.', 'Only a global admin or an admin of this community can update the community.'],
  ['Solo un administrador global puede crear comunidades.', 'Only a global admin can create communities.'],
  ['Solo un administrador global puede eliminar comunidades.', 'Only a global admin can delete communities.'],
  ['Solo un administrador puede cambiar permisos.', 'Only an admin can change permissions.'],
  ['Solo un administrador puede cambiar roles.', 'Only an admin can change roles.'],
  ['Solo un administrador puede promover miembros.', 'Only an admin can promote members.'],
  ['Solo un administrador puede ver los miembros de la comunidad.', 'Only an admin can see the community members.'],
  ['id y nombre son requeridos.', 'id and name are required.'],
  ['Se requiere el objeto routing.', 'routing object required.'],
  ['Se requiere el objeto config.', 'config object required.'],
  ['templates es requerido.', 'templates is required.'],
  ['Asunto y mensaje son requeridos.', 'Subject and message are required.'],
  ['Autenticación requerida.', 'Authentication required.'],
  ['Debe iniciar sesión para enviar email.', 'You must sign in to send email.'],
  ['El email del destinatario es requerido.', 'The recipient email is required.'],
  ['No se pudo enviar el email.', 'The email could not be sent.'],
  ['Los overrides no están habilitados para esta comunidad. Pide al admin global que los habilite.', 'Overrides are not enabled for this community. Ask the global admin to enable them.'],
  ['Solo un administrador global o de comunidad puede actualizar plantillas de email.', 'Only a global or community admin can update email templates.'],
  ['Solo un administrador global o de comunidad puede ver plantillas de email.', 'Only a global or community admin can see email templates.'],
  ['Solo un administrador global puede actualizar plantillas globales.', 'Only a global admin can update global templates.'],
  ['Solo un administrador global puede ver plantillas globales.', 'Only a global admin can see global templates.'],

  // ── Registration / units ────────────────────────────────────────────
  ['Apartamento, habitaciones y huéspedes son requeridos.', 'Apartment, bedrooms and guests are required.'],
  ['El apartamento debe tener exactamente 3 dígitos. Ejemplo: 000.', 'The apartment must have exactly 3 digits, for example 000.'],
  ['El apartamento debe tener exactamente 3 dígitos. Ejemplo: 000.', 'Apartment number must be exactly 3 digits, for example 000.'],
  ['Ingrese un email válido para el operador.', 'Enter a valid email for the operator.'],
  ['Ingrese un email válido para el operador.', 'A valid operator email is required.'],
  ['El URL de Airbnb debe comenzar con http:// o https:// cuando se ingrese.', 'The Airbnb URL must start with http:// or https:// when given.'],
  ['El URL de Airbnb debe comenzar con http:// o https:// cuando se ingrese.', 'Airbnb URL must start with http:// or https:// when provided.'],
  ['Faltan datos: apartamento, habitaciones y huéspedes son requeridos.', 'Missing required fields: apartment, rooms, and guests are required.'],
  ['Faltan datos: propietario, apartamento, habitaciones y huéspedes son requeridos.', 'Missing required fields: owner, apartment, rooms, and guests are required.'],
  ['Debes completar el registro inicial antes de agregar más unidades.', 'You must complete the initial registration before adding more units.'],
  ['apt es requerido.', 'apt is required.'],
  ['Apartamento disponible.', 'Apartment available.'],
  ['El apartamento {a} {b} ya está en una solicitud pendiente de aprobación. No se puede registrar el mismo apartamento con otra cuenta de Google.', 'Apartment {a} {b} is already in a request waiting for approval. The same apartment can\'t be registered with another Google account.'],
  ['El apartamento {a} {b} ya está registrado. Cada apartamento solo puede estar asociado a una cuenta de Google.', 'Apartment {a} {b} is already registered. Each apartment can belong to only one Google account.'],
  ['El apartamento {a} está repetido en la solicitud. Cada apartamento solo puede registrarse una vez.', 'Apartment {a} appears twice in the request. Each apartment can be registered only once.'],
  ['Un copropietario no puede tener el email del propietario.', 'A co-owner cannot have the owner\'s own email.'],
  ['Máximo 3 copropietarios.', 'Maximum 3 co-owners allowed.'],
  ['Copropietario {a}: el WhatsApp debe empezar con + y el código de país.', 'Co-owner {a}: WhatsApp must start with + and country code.'],
  ['Copropietario {a}: el nombre es requerido.', 'Co-owner {a}: first name is required.'],
  ['Copropietario {a}: el apellido es requerido.', 'Co-owner {a}: last name is required.'],
  ['Copropietario {a}: ese correo ya está en otro copropietario.', 'Co-owner {a}: that email is already on another co-owner.'],
  ['Copropietario {a}: el correo no es válido.', 'Co-owner {a}: the email is not valid.'],
  ['Debe registrar al menos un listing propio.', 'Register at least one apartment of your own.'],
  ['Este usuario ya está aprobado.', 'This user is already approved.'],
  ['El nombre y el email de Google son requeridos.', 'Google login name and email are required.'],
  ['Registro pendiente no encontrado o ya revisado.', 'Pending registration not found, or already reviewed.'],
  ['Solo administradores globales o delegados pueden aprobar o rechazar registros.', 'Only global admins or delegates can approve or decline registrations.'],
  ['Solo administradores globales o delegados pueden revisar registros pendientes.', 'Only global admins or delegates can review pending registrations.'],
  ['Solo administradores globales o delegados pueden ver registros activos.', 'Only global admins or delegates can see active registrations.'],
  ['WhatsApp del propietario es requerido con código de país (mín. 10 dígitos).', 'The owner\'s WhatsApp is required, with country code (at least 10 digits).'],
  ['Ya tienes un registro pendiente de aprobación.', 'You already have a registration waiting for approval.'],

  // ── Co-owners ───────────────────────────────────────────────────────
  ['El correo no está configurado en el servidor.', 'Email is not set up on the server.'],
  ['El correo no está configurado: agrega RESEND_API_KEY y EMAIL_FROM en Render.', 'Resend email is not configured. Add RESEND_API_KEY and EMAIL_FROM in Render.'],
  ['Falta el correo del destinatario.', 'Recipient email is missing.'],
  ['Ese correo no está en los copropietarios de la unidad.', 'That email is not one of the unit\'s co-owners.'],
  ['Esta persona no aceptó. Puede aceptar desde la app cuando quiera; si quieres que lo reconsidere, escríbele.', 'This person declined. They can accept from the app any time; if you want them to reconsider, message them.'],
  ['La unidad aún espera aprobación de un administrador.', 'The unit is still waiting for an administrator\'s approval.'],
  ['La unidad aún espera aprobación: la invitación sale cuando un administrador la apruebe.', 'The unit is still waiting for approval: the invitation goes out when an administrator approves it.'],
  ['No se pudo enviar el correo: {a}', 'The email could not be sent: {a}'],
  ['No se pudo enviar el correo. Intenta más tarde.', 'The email could not be sent. Try again later.'],
  ['No tienes una invitación de copropietario para esta unidad (o el propietario te quitó).', 'You have no co-owner invitation for this unit (or the owner removed you).'],
  ['Solo el propietario principal puede reenviar invitaciones.', 'Only the main owner can resend invitations.'],
  ['Ya aceptó: es copropietario.', 'They already accepted: they are a co-owner.'],
  ['Ya eres el propietario principal de esta unidad.', 'You are already the main owner of this unit.'],
  ['Ya se envió hace poco. Espera unos minutos antes de reenviarla.', 'It was sent a moment ago. Wait a few minutes before sending it again.'],
  ['Las solicitudes de copropietario necesitan la última actualización de la base de datos: ejecuta supabase/schema.sql en el SQL Editor de Supabase.', 'Co-owner requests need the latest database update: run supabase/schema.sql in the Supabase SQL Editor.'],
  ['El Apto {a} no tiene un propietario aprobado todavía: no hay a quién pedirle acceso.', 'Apt {a} has no approved owner yet: there is nobody to ask for access.'],
  ['El Apto {a} ya tiene {b} copropietarios, el máximo. Pídele al propietario que quite uno.', 'Apt {a} already has {b} co-owners, the maximum. Ask the owner to remove one.'],
  ['El Apto {a} ya tiene {b} copropietarios. Quita uno (✏️ Editar) antes de aprobar.', 'Apt {a} already has {b} co-owners. Remove one (✏️ Edit) before approving.'],
  ['El apartamento debe tener 3 dígitos.', 'The apartment must have 3 digits.'],
  ['Esta solicitud ya fue respondida o cancelada.', 'This request was already answered or cancelled.'],
  ['Solicitud no encontrada.', 'Request not found.'],
  ['Solo el propietario principal de la unidad puede aprobar o rechazar copropietarios.', 'Only the unit\'s main owner can approve or decline co-owners.'],
  ['Tu WhatsApp con código de país es requerido (mín. 10 dígitos).', 'Your WhatsApp with country code is required (at least 10 digits).'],
  ['Ya eres el propietario de este apartamento.', 'You already own this apartment.'],
  ['Unidad no encontrada.', 'Unit not found.'],

  // ── Incidents ───────────────────────────────────────────────────────
  ['Apartamento es requerido para incidentes de unidad.', 'The apartment is required for unit incidents.'],
  ['Cada foto debe ser base64 de máximo 2 MB. Reduce el tamaño de la imagen.', 'Each photo must be at most 2 MB. Make the image smaller.'],
  ['Debe indicar al menos un huésped.', 'Add at least one guest.'],
  ['Debe indicar el apellido del huésped #{a}.', 'Enter the last name of guest #{a}.'],
  ['Debe indicar el nombre del huésped #{a}.', 'Enter the first name of guest #{a}.'],
  ['Debe indicar el país del huésped #{a}.', 'Enter the country of guest #{a}.'],
  ['Debe indicar la ciudad del huésped #{a}.', 'Enter the city of guest #{a}.'],
  ['El incidente ya está resuelto.', 'The incident is already resolved.'],
  ['Este endpoint solo cierra incidentes generales.', 'This only closes general incidents.'],
  ['Fecha, tipo, categoría y descripción son requeridos.', 'Date, type, category and description are required.'],
  ['Incidente no encontrado.', 'Incident not found.'],
  ['La acción inmediata del propietario es requerida.', 'The owner\'s immediate action is required.'],
  ['La respuesta del propietario es requerida.', 'The owner\'s answer is required.'],
  ['No se encontró la unidad del apartamento elegido.', 'Listing not found for selected apartment.'],
  ['Los comentarios de resolución son requeridos.', 'Resolution comments are required.'],
  ['Solo administradores globales o delegados con permiso de resolver pueden resolver incidentes.', 'Only global admins or delegates with resolve permission can resolve incidents.'],
  ['El propietario debe responder antes de poder cerrar este incidente.', 'Owner must provide their answer before this incident can be closed.'],
  ['El propietario debe verificar el incidente con huésped(es), ciudad, país y acción inmediata antes de resolverlo.', 'Owner must verify the incident with guest(s), city, country, and immediate action before resolution.'],
  ['Se permiten máximo 3 fotos.', 'At most 3 photos are allowed.'],
  ['Solo administradores con permiso canResolveIncidents pueden asignar incidentes.', 'Only admins with the canResolveIncidents permission can assign incidents.'],
  ['Solo administradores con permiso canResolveIncidents pueden cerrar incidentes generales.', 'Only admins with the canResolveIncidents permission can close general incidents.'],
  ['Solo administradores globales o delegados con permiso "Eliminar incidentes" pueden eliminar incidentes.', 'Only global admins or delegates with the "Delete incidents" permission can delete incidents.'],
  ['Solo el propietario puede agregar la resolución.', 'Only the owner can add the resolution.'],
  ['Solo el propietario puede marcar visto.', 'Only the owner can mark it as seen.'],
  ['Solo el propietario puede verificar este incidente.', 'Only the owner can verify this incident.'],
  ['Solo los incidentes generales pueden asignarse a una unidad.', 'Only general incidents can be assigned to a unit.'],
  ['Solo se puede agregar resolución a incidentes verificados.', 'A resolution can only be added to verified incidents.'],

  // ── Inventory (owner and cleaning-service pages) ────────────────────
  ['Ya registrado. Abre “Mis apartamentos” desde el teléfono con que te registraste, o pide al propietario que reinicie tu registro.', 'Already registered. Open “Mis apartamentos” from the phone you registered with, or ask the owner to reset your registration.'],
  ['Ya registrado.', 'Already registered.'],
  ['Un artículo necesita una descripción en inglés o en español.', 'An item needs a description in English or Spanish.'],
  ['Elige los artículos a mover.', 'Choose the items to move.'],
  ['Elegir áreas necesita la última actualización de la base de datos: ejecuta supabase/unit_inventory.sql en el SQL Editor de Supabase.', 'Choosing areas needs the latest database update: run supabase/unit_inventory.sql in the Supabase SQL Editor.'],
  ['Confirmar artículos necesita la última actualización de la base de datos: pide al propietario que ejecute supabase/unit_inventory.sql.', 'Confirming items needs the latest database update: ask the owner to run supabase/unit_inventory.sql.'],
  ['Reporte de daño no encontrado.', 'Damage report not found.'],
  ['Describe el daño.', 'Describe the damage.'],
  ['Cada foto debe ser una imagen de máximo 2 MB.', 'Each photo must be an image of at most 2 MB.'],
  ['Artículo no encontrado.', 'Item not found.'],
  ['Guardar videos necesita la última actualización de la base de datos: ejecuta supabase/unit_inventory.sql.', 'Keeping videos needs the latest database update: run supabase/unit_inventory.sql.'],
  ['No hay cambios para guardar.', 'No changes to save.'],
  ['No hay artículos seleccionados.', 'No items selected.'],
  ['No hay artículos para agregar.', 'No items to add.'],
  ['Nota no encontrada.', 'Note not found.'],
  ['Las notas para la próxima visita necesitan la última actualización de la base de datos: ejecuta supabase/unit_inventory.sql en el SQL Editor de Supabase.', 'Notes for the next visit need the latest database update: run supabase/unit_inventory.sql in the Supabase SQL Editor.'],
  ['Nada que confirmar.', 'Nothing to confirm.'],
  ['Uno de los artículos ya no existe. Recarga e intenta de nuevo.', 'One of the items no longer exists. Reload and try again.'],
  ['Solo se puede deshacer una nota respondida en esta visita.', 'Only a note answered during this visit can be undone.'],
  ['Solo el propietario de esta unidad puede administrar su inventario.', 'Only the owner of this unit can manage its inventory.'],
  ['Solo el propietario de la unidad o un copropietario que aceptó puede administrar su inventario. ¿Te invitaron? Primero acepta la invitación en Mis Unidades.', 'Only the unit\'s owner or a co-owner who accepted can manage its inventory. Invited? Accept the invitation in My Units first.'],
  ['Persona no encontrada.', 'Person not found.'],
  ['Los enlaces personales necesitan la última actualización de la base de datos: ejecuta supabase/unit_inventory.sql en el SQL Editor de Supabase.', 'Personal links need the latest database update: run supabase/unit_inventory.sql in the Supabase SQL Editor.'],
  ['Foto no encontrada.', 'Photo not found.'],
  ['Artículo propuesto no encontrado.', 'Proposed item not found.'],
  ['El registro necesita la última actualización de la base de datos.', 'Registration needs the latest database update.'],
  ['Las respuestas necesitan la última actualización de la base de datos: ejecuta supabase/unit_inventory.sql en el SQL Editor de Supabase.', 'Replies need the latest database update: run supabase/unit_inventory.sql in the Supabase SQL Editor.'],
  ['Reporte no encontrado.', 'Report not found.'],
  ['Di si funciona.', 'Say whether it works.'],
  ['Di si los artículos son obligatorios o no.', 'Say whether the items are required or not.'],
  ['Di por qué no se pudo hacer.', 'Say why it couldn’t be done.'],
  ['Envía la lista de pruebas.', 'Send the list of checks.'],
  ['Primero toma una foto o describe el daño.', 'Take a photo or describe the damage first.'],
  ['Ese número de WhatsApp no parece correcto: incluye el código de país, p. ej. +57 300 123 4567.', 'That WhatsApp number doesn\'t look right: include the country code, e.g. +57 300 123 4567.'],
  ['Ese número de WhatsApp no parece correcto: incluye el código de país, p. ej. +57 300 123 4567.', 'That WhatsApp number doesn’t look right: include the country code, e.g. +57 300 123 4567.'],
  ['Ese número de WhatsApp ya está en la lista de esta unidad.', 'That WhatsApp number is already in this unit\'s list.'],
  ['Ese número de WhatsApp ya lo registró otra persona.', 'That WhatsApp number is already registered by someone else.'],
  ['Esa área ya no tiene artículos. Recarga e intenta de nuevo.', 'That area has no items any more. Reload and try again.'],
  ['Esa prueba ya no está en la lista. Recarga la página.', 'That check is no longer on the list. Reload the page.'],
  ['Ese correo no parece correcto.', 'That email doesn’t look right.'],
  ['Ese artículo ya no existe. Recarga e intenta de nuevo.', 'That item no longer exists. Reload and try again.'],
  ['Esa nota ya no está en la lista. Recarga la página.', 'That note is no longer on the list. Reload the page.'],
  ['No se pudo usar esa foto.', 'That photo could not be used.'],
  ['El área necesita un nombre en inglés o en español.', 'The area needs a name in English or Spanish.'],
  ['El archivo no tiene artículos.', 'The file has no items.'],
  ['La foto debe ser una imagen de máximo 2 MB.', 'The photo must be an image of at most 2 MB.'],
  ['La sugerencia falló. Busca el artículo en la lista.', 'The suggestion failed. Find the item in the list instead.'],
  ['El video no llegó. Intenta enviarlo de nuevo.', 'The video did not arrive. Try sending it again.'],
  ['El video está vacío.', 'The video is empty.'],
  ['El video es muy grande (máximo {a} MB). Graba uno más corto.', 'The video is too large (at most {a} MB). Record a shorter one.'],
  ['El video es muy grande. Graba uno más corto.', 'The video is too large. Record a shorter one.'],
  ['El video es muy largo (máximo {a} minutos).', 'The video is too long (at most {a} minutes).'],
  ['El video debe ser MP4, WebM o MOV.', 'The video must be MP4, WebM or MOV.'],
  ['Falta el video del apartamento. Graba un recorrido corto por el apartamento después de limpiar y luego termina.', 'The video of the apartment is missing. Record a short walk through the apartment after cleaning, then finish.'],
  ['Este enlace de inventario no está activo. Pide uno nuevo al propietario.', 'This inventory link is not active. Ask the owner for a new one.'],
  ['Este artículo ya fue decidido. Recarga para ver la lista actual.', 'This item was already decided. Reload to see the current list.'],
  ['Este enlace no es un enlace personal de WhatsApp.', 'This link is not a personal WhatsApp link.'],
  ['Esto necesita la última actualización de la base de datos: ejecuta supabase/unit_inventory.sql en el SQL Editor de Supabase.', 'This needs the latest database update: run supabase/unit_inventory.sql in the Supabase SQL Editor.'],
  ['Esta página no está activa. Abre tu enlace desde el mensaje de WhatsApp del propietario y regístrate de nuevo.', 'This page is not active. Open your link from the owner’s WhatsApp message and register again.'],
  ['Esta persona no tiene registro de WhatsApp.', 'This person has no WhatsApp registration.'],
  ['Esta unidad aún no tiene inventario para contar.', 'This unit has no inventory to count yet.'],
  ['Demasiados cambios en un solo guardado.', 'Too many changes in one save.'],
  ['Hay demasiados reportes de daño abiertos para esta unidad. Pide al propietario que los revise primero.', 'Too many damage reports are open for this unit. Ask the owner to review them first.'],
  ['Ya hay demasiados artículos esperando al propietario. Pide al propietario que los revise primero.', 'Too many items are already waiting for the owner. Ask the owner to review them first.'],
  ['Demasiados artículos a la vez.', 'Too many items at once.'],
  ['Demasiadas sugerencias por ahora. Busca el artículo en la lista.', 'Too many suggestions for now. Find the item in the list instead.'],
  ['Demasiados videos en esta visita. Borra uno primero.', 'Too many videos for this visit. Delete one first.'],
  ['La traducción falló.', 'Translation failed.'],
  ['Acción desconocida.', 'Unknown action.'],
  ['Estado desconocido.', 'Unknown status.'],
  ['Video no encontrado.', 'Video not found.'],
  ['El almacenamiento de videos no está disponible.', 'Video storage is not available.'],
  ['Las pruebas de funcionamiento necesitan la última actualización de la base de datos: ejecuta supabase/unit_inventory.sql en el SQL Editor de Supabase.', 'Working checks need the latest database update: run supabase/unit_inventory.sql in the Supabase SQL Editor.'],
  ['Escribe el WhatsApp de la persona: la invitación y los recordatorios van allí.', 'Write the person\'s WhatsApp number: the invitation and reminders go there.'],
  ['Escribe el nombre de la persona.', 'Write the person\'s name.'],
  ['Escribe qué hay que hacer.', 'Write what to do.'],
  ['Escribe tu nombre.', 'Write your name.'],
  ['“No se pudo hacer” necesita la última actualización de la base de datos: pide al propietario que ejecute supabase/unit_inventory.sql.', '“Couldn’t do it” needs the latest database update: ask the owner to run supabase/unit_inventory.sql.'],
  ['“Usa baterías” necesita la última actualización de la base de datos: ejecuta supabase/unit_inventory.sql en el SQL Editor de Supabase.', '“Uses batteries” needs the latest database update: run supabase/unit_inventory.sql in the Supabase SQL Editor.'],
  ['Una prueba puede tener máximo {a} fotos. Borra una primero.', 'A check can have at most {a} photos. Delete one first.'],
  ['Agrega máximo {a} artículos a la vez.', 'Add at most {a} items at a time.'],
  ['Un artículo puede tener máximo {a} fotos. Borra una primero.', 'An item can have at most {a} photos. Delete one first.'],
  ['Primero responde las notas del propietario (faltan {a}): hecho, o por qué no se pudo hacer.', 'Answer the owner\'s notes first ({a} left): done, or why it couldn\'t be done.'],
  ['Primero responde las pruebas de funcionamiento (faltan {a}): ¿funciona cada una?', 'Answer the working checks first ({a} left): does each one work?'],
  ['Máximo {a} artículos a la vez.', 'At most {a} items at a time.'],
  ['Máximo {a} pruebas de funcionamiento por unidad.', 'At most {a} working checks per unit.'],
  ['Máximo {a} notas abiertas. Quita algunas primero.', 'At most {a} open notes. Remove some first.'],
  ['Máximo {a} personas por unidad.', 'At most {a} people per unit.'],
  ['Máximo {a} fotos por prueba. Borra una primero.', 'At most {a} photos per check. Delete one first.'],
  ['Máximo {a} fotos por artículo. Borra una primero.', 'At most {a} photos per item. Delete one first.'],
  ['Adjunta máximo {a} fotos.', 'Attach at most {a} photos.'],
  ['Cambia máximo {a} artículos a la vez.', 'Change at most {a} items at a time.'],
  ['La prueba {a} necesita un nombre en inglés o en español.', 'Check {a} needs a name in English or Spanish.'],
  ['Primero confirma cada artículo ★ (faltan {a}): "✓ Está bien" o "✗ Problema" en cada uno.', 'Confirm every ★ item first ({a} left): "✓ Está bien" or "✗ Problema" on each.'],
  ['Primero confirma el apartamento (faltan {a} área(s)): "✓ Todo está bien".', 'Confirm the apartment first ({a} area(s) left): "✓ Todo está bien".'],
  ['Las cantidades deben ser números enteros de 0 a {a}.', 'Counts must be whole numbers from 0 to {a}.'],
  ['Artículo {a}: {b}', 'Item {a}: {b}'],
  ['Artículo {a}: la cantidad debe ser un número entero de 0 a {b}.', 'Item {a}: the count must be a whole number from 0 to {b}.'],
  ['Fila {a}: {b}', 'Row {a}: {b}'],
  ['Fila {a}: la cantidad debe ser un número entero de 0 a {b}.', 'Row {a}: the count must be a whole number from 0 to {b}.'],
  ['Fila {a}: la cantidad actual debe ser un número entero de 0 a {b}.', 'Row {a}: the current count must be a whole number from 0 to {b}.'],
  ['Fila {a}: el mismo artículo dos veces ({b}).', 'Row {a}: the same item twice ({b}).'],
  ['La cantidad debe ser un número entero de 0 a {a}.', 'The count must be a whole number from 0 to {a}.'],
  // Suggestions / translation helpers
  ['Las sugerencias no están disponibles: la clave de la API fue rechazada.', 'Suggestions are not available: the API key was refused.'],
  ['Las sugerencias no están configuradas.', 'Suggestions are not set up.'],
  ['La sugerencia llegó ilegible. Busca el artículo en la lista.', 'The suggestion came back unreadable. Find the item in the list instead.'],
  ['El servicio de sugerencias no respondió. Busca el artículo en la lista.', 'The suggestion service did not answer. Find the item in the list instead.'],
  ['Demasiadas solicitudes en este momento. Intenta de nuevo en un minuto.', 'Too many requests right now. Try again in a minute.'],
  ['La traducción automática no está disponible: la clave de la API fue rechazada.', 'Automatic translation is not available: the API key was refused.'],
  ['La traducción automática no está configurada.', 'Automatic translation is not set up.'],
  ['El texto es demasiado largo para traducir.', 'The text is too long to translate.'],
  ['La traducción llegó vacía. Escríbela tú.', 'The translation came back empty. Type it yourself.'],
  ['No se pudo contactar el servicio de traducción. Escríbela tú o intenta de nuevo.', 'The translation service could not be reached. Type it yourself or try again.'],
  ['El servicio de traducción no respondió. Escríbela tú o intenta de nuevo.', 'The translation service did not answer. Type it yourself or try again.'],
  ['Este texto no se pudo traducir automáticamente. Escríbelo tú.', 'This text could not be translated automatically. Type it yourself.'],
  ['Demasiadas traducciones en este momento. Intenta de nuevo en un minuto.', 'Too many translations right now. Try again in a minute.'],
  ['Campo desconocido.', 'Unknown field.'],
  ['Idioma desconocido.', 'Unknown language.'],
];

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Each side compiled once: a pattern with its placeholder names in order.
const compile = (s) => {
  const names = [];
  const src = escapeRe(s).replace(/\\\{([a-c])\\\}/g, (_m, n) => { names.push(n); return '(.+?)'; });
  return { re: new RegExp('^' + src + '$'), names, text: s };
};
// Most specific first: "Row {a}: the count must be…" before "Row {a}: {b}".
const fixedLen = (s) => s.replace(/\{[a-c]\}/g, '').length;
const ENTRIES = T.map(([es, en]) => ({ es: compile(es), en: compile(en) }))
  .sort((x, y) => (fixedLen(y.es.text) + fixedLen(y.en.text)) - (fixedLen(x.es.text) + fixedLen(x.en.text)));
const fill = (text, vals) => text.replace(/\{([a-c])\}/g, (_m, n) => (vals[n] != null ? vals[n] : ''));

const norm = (lang) => (String(lang || '').toLowerCase().startsWith('en') ? 'en' : 'es');

// `text` in `lang` ('en' | 'es'), or `text` unchanged when not in the table.
const translateMessage = (text, lang, depth = 0) => {
  if (typeof text !== 'string' || !text) return text;
  const to = norm(lang);
  const from = to === 'en' ? 'es' : 'en';
  const trimmed = text.trim();
  for (const e of ENTRIES) {
    if (e[to].re.test(trimmed) && !e[to].names.length) return text; // already in that language
    const m = e[from].re.exec(trimmed);
    if (!m) continue;
    const vals = {};
    e[from].names.forEach((n, i) => { vals[n] = depth < 2 ? translateMessage(m[i + 1], to, depth + 1) : m[i + 1]; });
    return fill(e[to].text, vals);
  }
  return text;
};

// The request's language: X-App-Lang header, else ?lang=, else Spanish.
const reqLang = (req) => norm((req && (req.get && req.get('X-App-Lang'))) || (req && req.query && req.query.lang) || 'es');

// Middleware: req.lang, and every JSON answer's top-level `error` /
// `message` (and a `conflict.message`) in that language.
const localizeResponses = (req, res, next) => {
  req.lang = reqLang(req);
  const json = res.json.bind(res);
  res.json = (body) => {
    try {
      if (body && typeof body === 'object' && !Array.isArray(body)) {
        let out = body;
        const swap = (k) => {
          if (typeof out[k] === 'string') {
            const t = translateMessage(out[k], req.lang);
            if (t !== out[k]) { if (out === body) out = { ...body }; out[k] = t; }
          }
        };
        swap('error'); swap('message');
        if (out.conflict && typeof out.conflict.message === 'string') {
          const t = translateMessage(out.conflict.message, req.lang);
          if (t !== out.conflict.message) { if (out === body) out = { ...body }; out.conflict = { ...out.conflict, message: t }; }
        }
        return json(out);
      }
    } catch (_e) { /* never break an answer over a translation */ }
    return json(body);
  };
  next();
};

const msg = (req, es, en) => (reqLang(req) === 'en' ? en : es);

module.exports = { translateMessage, localizeResponses, reqLang, msg, MESSAGE_PAIRS: T };
