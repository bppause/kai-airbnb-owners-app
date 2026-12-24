// Co-owner emails — every email about co-owners, written so whoever gets it
// knows at a glance what happened and what (if anything) they must do.
//
// Each email, Spanish first then English:
//   - a subject that starts with the state or the action ("Acción
//     requerida: …", "Solicitud enviada: …", "Aprobado: …");
//   - one sentence saying what happened;
//   - a highlighted "👉 Qué debes hacer / What you need to do" box with
//     numbered steps (or "Nada por ahora" when they only wait);
//   - the details (apartment, who, which email to sign in with, when);
//   - one button, and what happens next.
//
//   sendCoOwnerInviteEmail          → co-owner: the owner added you
//   sendCoOwnerRequestEmail         → main owner: someone asks (action required)
//   sendCoOwnerRequestReceivedEmail → requester: request sent, waiting
//   sendCoOwnerDecisionEmail        → requester: approved / declined
//
// `listing` and `request` are DB rows. None of them throws: each returns
// { sent, skipped?, reason? }.

'use strict';

const { normalizeRecipients, escapeHtml } = require('../../core/utils');

// "Brian O." — enough to recognise the owner, for someone not yet confirmed.
const shortName = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0]}.`;
};
const fullName = (r) => [r.first_name, r.middle_name, r.last_name].filter(Boolean).join(' ').trim();
const when = (iso, lang) => {
  try {
    return new Date(iso || Date.now()).toLocaleString(lang === 'en' ? 'en-US' : 'es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' });
  } catch (_e) { return String(iso || ''); }
};

// One language's half of an email. `steps`: the numbered actions (or a
// single "nothing to do" line when `waitOnly`).
const half = ({ heading, intro, stepsTitle, steps, details, next, note }) => ({ heading, intro, stepsTitle, steps, details, next, note });

// Text and HTML for a bilingual email: { es, en } halves + one button.
const render = ({ es, en, button }) => {
  const textHalf = (h) => [
    h.heading.toUpperCase(),
    '',
    ...h.intro,
    '',
    `👉 ${h.stepsTitle}`,
    ...h.steps.map((s, i) => (h.steps.length > 1 ? `  ${i + 1}. ${s}` : `  ${s}`)),
    '',
    ...h.details.map(([k, v]) => `${k}: ${v}`),
    ...(h.next ? ['', h.next] : []),
    ...(h.note ? ['', h.note] : []),
  ].join('\n');
  const text = [textHalf(es), '', button ? `${button.label}: ${button.url}` : '', '', '———', '', textHalf(en)].join('\n');

  const p = (s, style = '') => `<p style="margin:0 0 10px;line-height:1.45;${style}">${escapeHtml(s)}</p>`;
  const htmlHalf = (h, withButton) => `
    <h2 style="margin:0 0 12px;font-size:19px;line-height:1.3;color:#1f3d2c">${escapeHtml(h.heading)}</h2>
    ${h.intro.map(s => p(s)).join('')}
    <div style="margin:14px 0;padding:12px 14px;border-radius:10px;background:#fff6df;border:1px solid #e9cf86;border-left:5px solid #d9a52c">
      <div style="font-weight:bold;color:#5b4300;margin-bottom:6px">👉 ${escapeHtml(h.stepsTitle)}</div>
      ${h.steps.length > 1
        ? `<ol style="margin:0;padding-left:20px;color:#2b2b2b">${h.steps.map(s => `<li style="margin:0 0 6px;line-height:1.45">${escapeHtml(s)}</li>`).join('')}</ol>`
        : p(h.steps[0], 'margin:0;color:#2b2b2b')}
    </div>
    ${withButton && button ? `<p style="margin:16px 0"><a href="${escapeHtml(button.url)}" style="display:inline-block;padding:12px 18px;border-radius:9px;background:#0b5f3a;color:#ffffff;text-decoration:none;font-weight:bold">${escapeHtml(button.label)}</a></p>` : ''}
    <table role="presentation" style="border-collapse:collapse;margin:6px 0 12px;font-size:14px">
      ${h.details.map(([k, v]) => `<tr><td style="padding:3px 12px 3px 0;color:#5b6f73;white-space:nowrap;vertical-align:top">${escapeHtml(k)}</td><td style="padding:3px 0;color:#17313a;font-weight:bold">${escapeHtml(v)}</td></tr>`).join('')}
    </table>
    ${h.next ? p(h.next, 'color:#33474d') : ''}
    ${h.note ? p(h.note, 'color:#6b7b80;font-size:13px') : ''}`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;color:#17313a">
    ${htmlHalf(es, true)}
    <hr style="border:0;border-top:1px solid #d9e2df;margin:22px 0">
    <div style="color:#33474d">${htmlHalf(en, false)}</div>
  </div>`;
  return { text, html };
};

module.exports = function createCoOwnerEmails({ sendSpanishEmail, getCommunity }) {
  const placeOf = async (listing) => {
    try {
      const comm = getCommunity ? await getCommunity(listing.community_id || 'kai') : null;
      return comm?.name || listing.tower || '';
    } catch (_e) { return listing.tower || ''; }
  };
  const base = (appUrl) => String(appUrl || '').replace(/\/$/, '');
  const send = async (to, subject, body) => {
    try {
      const rcpt = normalizeRecipients(to);
      if (!rcpt.length || !sendSpanishEmail) return { sent: false, skipped: true };
      return await sendSpanishEmail({ to: rcpt, subject, ...render(body) });
    } catch (e) {
      return { sent: false, reason: e?.message || String(e) };
    }
  };

  // Built separately so tests (and a preview) can look at them.
  const build = {
    // To a co-owner the owner added by email (one email per person, so
    // each sees the address they must sign in with).
    invite: async ({ listing, email, appUrl }) => {
      const apt = listing.apt || '';
      const place = await placeOf(listing);
      const owner = String(listing.owner || '').trim() || 'El propietario';
      const ownerEn = String(listing.owner || '').trim() || 'The owner';
      const url = base(appUrl) + '/?view=my';
      return {
        subject: `Te agregaron como copropietario del Apto ${apt} — entra con Google / You were added as co-owner of Apt ${apt}`,
        es: half({
          heading: `Eres copropietario del Apto ${apt}`,
          intro: [`${owner} te agregó como copropietario del Apto ${apt}${place ? ` en ${place}` : ''}.`],
          stepsTitle: 'Qué debes hacer',
          steps: [
            'Toca "Entrar a la app".',
            `Entra con Google usando este mismo correo: ${email}.`,
            `Listo: el Apto ${apt} aparece en "Mis Unidades". No necesitas registrarte ni esperar aprobación.`,
          ],
          details: [['Apartamento', `Apto ${apt}${place ? ` · ${place}` : ''}`], ['Te agregó', owner], ['Correo para entrar', email]],
          next: 'Como copropietario puedes ver y atender incidentes, el inventario y los reportes de limpieza, y recibes las mismas alertas que el propietario. Solo el propietario principal puede eliminar la unidad o cambiar los copropietarios.',
          note: `¿No conoces a ${owner}? Ignora este correo: sin entrar no tienes acceso a nada.`,
        }),
        en: half({
          heading: `You're a co-owner of Apt ${apt}`,
          intro: [`${ownerEn} added you as a co-owner of Apt ${apt}${place ? ` at ${place}` : ''}.`],
          stepsTitle: 'What you need to do',
          steps: [
            'Tap "Entrar a la app" (open the app).',
            `Sign in with Google using this same email: ${email}.`,
            `Done: Apt ${apt} shows under "My Units". No registration or approval needed.`,
          ],
          details: [['Apartment', `Apt ${apt}${place ? ` · ${place}` : ''}`], ['Added by', ownerEn], ['Email to sign in with', email]],
          next: 'As a co-owner you can see and handle incidents, the inventory and cleaning reports, and you get the same alerts as the owner. Only the main owner can delete the unit or change co-owners.',
          note: `Don't know ${ownerEn}? Ignore this email: without signing in you have no access.`,
        }),
        button: { label: 'Entrar a la app / Open the app', url },
      };
    },

    // To the unit's MAIN owner: someone asks to be a co-owner.
    request: async ({ listing, request, appUrl }) => {
      const apt = listing.apt || '';
      const place = await placeOf(listing);
      const who = fullName(request) || request.requester_email;
      const url = base(appUrl) + '/?view=my';
      const details = (lang) => [
        [lang === 'en' ? 'Apartment' : 'Apartamento', `${lang === 'en' ? 'Apt' : 'Apto'} ${apt}${place ? ` · ${place}` : ''}`],
        [lang === 'en' ? 'Requested by' : 'Solicitante', who],
        [lang === 'en' ? 'Email' : 'Correo', request.requester_email || ''],
        ['WhatsApp', request.whatsapp || '—'],
        [lang === 'en' ? 'Sent' : 'Enviada', when(request.created_at, lang)],
      ];
      return {
        subject: `Acción requerida: ${who} pide ser copropietario del Apto ${apt} — apruébalo o recházalo / Action required: approve or decline a co-owner`,
        es: half({
          heading: `${who} pide ser copropietario del Apto ${apt}`,
          intro: ['Solo tú, como propietario principal, puedes responder. Hasta que respondas, esta persona no tiene acceso a la unidad.'],
          stepsTitle: 'Qué debes hacer',
          steps: [
            'Toca "Revisar la solicitud" (se abre "Mis Unidades").',
            'En "👥 Solicitudes de copropietario", toca ✅ Aprobar si es copropietario del apartamento, o Rechazar si no lo es o no lo conoces.',
          ],
          details: details('es'),
          next: 'Si apruebas: podrá ver y atender incidentes, el inventario y los reportes de limpieza, y recibirá tus mismas alertas. No podrá eliminar la unidad ni cambiar los copropietarios, y puedes quitarlo cuando quieras (✏️ Editar la unidad). Si rechazas: se le avisa, con el motivo si lo escribes.',
        }),
        en: half({
          heading: `${who} asks to be a co-owner of Apt ${apt}`,
          intro: ['Only you, as the main owner, can answer. Until you do, this person has no access to the unit.'],
          stepsTitle: 'What you need to do',
          steps: [
            'Tap "Revisar la solicitud" (opens "My Units").',
            'Under "👥 Co-owner requests", tap ✅ Approve if they co-own the apartment, or Decline if not or you don\'t know them.',
          ],
          details: details('en'),
          next: 'If you approve: they can see and handle incidents, the inventory and cleaning reports, and get your same alerts. They can\'t delete the unit or change co-owners, and you can remove them any time (✏️ Edit the unit). If you decline: they are told, with your reason if you write one.',
        }),
        button: { label: 'Revisar la solicitud / Review the request', url },
      };
    },

    // To the person who asked: it went to the owner; nothing to do yet.
    received: async ({ listing, request, appUrl }) => {
      const apt = listing.apt || '';
      const place = await placeOf(listing);
      const owner = shortName(listing.owner) || 'el propietario';
      const ownerEn = shortName(listing.owner) || 'the owner';
      const url = base(appUrl) || '';
      const details = (lang) => [
        [lang === 'en' ? 'Apartment' : 'Apartamento', `${lang === 'en' ? 'Apt' : 'Apto'} ${apt}${place ? ` · ${place}` : ''}`],
        [lang === 'en' ? 'Main owner' : 'Propietario principal', lang === 'en' ? ownerEn : owner],
        [lang === 'en' ? 'Your email' : 'Tu correo', request.requester_email || ''],
        [lang === 'en' ? 'Sent' : 'Enviada', when(request.created_at, lang)],
      ];
      return {
        subject: `Solicitud enviada: copropietario del Apto ${apt} — esperando al propietario / Request sent: waiting for the owner`,
        es: half({
          heading: `Tu solicitud para el Apto ${apt} fue enviada`,
          intro: [`Le pedimos a ${owner}, propietario principal del Apto ${apt}, que te apruebe como copropietario.`],
          stepsTitle: 'Qué debes hacer',
          steps: ['Nada por ahora. Te escribiremos en cuanto el propietario responda. Si lo conoces, puedes avisarle que revise "Mis Unidades" en la app.'],
          details: details('es'),
          next: 'Cuando apruebe, entra con Google con este mismo correo y verás la unidad en "Mis Unidades". Para retirar la solicitud, entra a la app y toca "Retirar la solicitud".',
        }),
        en: half({
          heading: `Your request for Apt ${apt} was sent`,
          intro: [`We asked ${ownerEn}, the main owner of Apt ${apt}, to approve you as a co-owner.`],
          stepsTitle: 'What you need to do',
          steps: ['Nothing for now. We\'ll email you as soon as the owner answers. If you know them, you can ask them to check "My Units" in the app.'],
          details: details('en'),
          next: 'Once approved, sign in with Google with this same email and you\'ll see the unit under "My Units". To withdraw the request, open the app and tap "Withdraw the request".',
        }),
        button: url ? { label: 'Abrir la app / Open the app', url } : null,
      };
    },

    // To the person who asked: the owner's answer.
    decision: async ({ listing, request, approved, appUrl }) => {
      const apt = listing.apt || '';
      const place = await placeOf(listing);
      const reason = String(request.reason || '').trim();
      const email = request.requester_email || '';
      const unitEs = `Apto ${apt}${place ? ` · ${place}` : ''}`;
      const unitEn = `Apt ${apt}${place ? ` · ${place}` : ''}`;
      if (approved) {
        return {
          subject: `Aprobado: ya eres copropietario del Apto ${apt} — entra con Google / Approved: you're now a co-owner of Apt ${apt}`,
          es: half({
            heading: `¡Aprobado! Eres copropietario del Apto ${apt}`,
            intro: ['El propietario principal aprobó tu solicitud.'],
            stepsTitle: 'Qué debes hacer',
            steps: ['Toca "Entrar a la app".', `Entra con Google usando este mismo correo: ${email}.`, `El Apto ${apt} aparece en "Mis Unidades".`],
            details: [['Apartamento', unitEs], ['Correo para entrar', email], ['Aprobado', when(request.decided_at, 'es')]],
            next: 'Puedes ver y atender incidentes, el inventario y los reportes de limpieza, y recibes las mismas alertas que el propietario.',
          }),
          en: half({
            heading: `Approved! You're a co-owner of Apt ${apt}`,
            intro: ['The main owner approved your request.'],
            stepsTitle: 'What you need to do',
            steps: ['Tap "Entrar a la app" (open the app).', `Sign in with Google using this same email: ${email}.`, `Apt ${apt} shows under "My Units".`],
            details: [['Apartment', unitEn], ['Email to sign in with', email], ['Approved', when(request.decided_at, 'en')]],
            next: 'You can see and handle incidents, the inventory and cleaning reports, and you get the same alerts as the owner.',
          }),
          button: { label: 'Entrar a la app / Open the app', url: base(appUrl) + '/?view=my' },
        };
      }
      return {
        subject: `No aprobada: tu solicitud de copropietario del Apto ${apt} / Not approved: your co-owner request for Apt ${apt}`,
        es: half({
          heading: `El propietario del Apto ${apt} no aprobó tu solicitud`,
          intro: [reason ? `Motivo: ${reason}` : 'El propietario no indicó un motivo.'],
          stepsTitle: 'Qué puedes hacer',
          steps: [
            'Si crees que es un error, habla directamente con el propietario del apartamento.',
            'Si también eres propietario de otro apartamento, regístralo en la app; o vuelve a pedir el acceso cuando lo hayan hablado.',
          ],
          details: [['Apartamento', unitEs], ['Tu correo', email], ['Respondida', when(request.decided_at, 'es')]],
          next: 'No tienes acceso a esta unidad.',
        }),
        en: half({
          heading: `The owner of Apt ${apt} did not approve your request`,
          intro: [reason ? `Reason: ${reason}` : 'The owner gave no reason.'],
          stepsTitle: 'What you can do',
          steps: [
            'If you think it\'s a mistake, talk to the apartment\'s owner directly.',
            'If you also own another apartment, register it in the app; or ask again once you\'ve talked.',
          ],
          details: [['Apartment', unitEn], ['Your email', email], ['Answered', when(request.decided_at, 'en')]],
          next: 'You have no access to this unit.',
        }),
        button: base(appUrl) ? { label: 'Abrir la app / Open the app', url: base(appUrl) } : null,
      };
    },
  };

  const sendCoOwnerInviteEmail = async ({ listing, emails, appUrl }) => {
    const list = normalizeRecipients(emails);
    if (!list.length) return { sent: false, skipped: true };
    const results = [];
    for (const email of list) {
      const m = await build.invite({ listing, email, appUrl });
      results.push(await send([email], m.subject, m));
    }
    return { sent: results.some(r => r && r.sent), results };
  };
  // Only the main owner approves, so co-owners don't get this one.
  const sendCoOwnerRequestEmail = async ({ listing, request, appUrl }) => {
    const m = await build.request({ listing, request, appUrl });
    return send([listing.user_email || listing.email], m.subject, m);
  };
  const sendCoOwnerRequestReceivedEmail = async ({ listing, request, appUrl }) => {
    const m = await build.received({ listing, request, appUrl });
    return send([request.requester_email], m.subject, m);
  };
  const sendCoOwnerDecisionEmail = async ({ listing, request, approved, appUrl }) => {
    const m = await build.decision({ listing, request, approved, appUrl });
    return send([request.requester_email], m.subject, m);
  };

  return { sendCoOwnerInviteEmail, sendCoOwnerRequestEmail, sendCoOwnerRequestReceivedEmail, sendCoOwnerDecisionEmail, buildCoOwnerEmail: build, renderCoOwnerEmail: render };
};
