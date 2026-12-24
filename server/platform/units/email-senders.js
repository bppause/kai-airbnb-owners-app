// Per-area email senders for the units (listings) platform area.
//
// Lifted byte-identical from server.js stage 4g.

'use strict';

const { normalizeRecipients, escapeHtml } = require('../../core/utils');
const { getListingOwnerEmails, getListingOperatorEmails } = require('../../core/email');

module.exports = function createUnitsSenders(deps) {
  const {
    sendSplitEmail, sendSpanishEmail, getCommunity,
    getEmailNotificationConfig,
    getCommunityAdminEmails, getCommunityEscalationEmails,
    getDelegateAdminsWithPermission, getGlobalAdminEmails,
  } = deps;

  const sendListingChangeEmail = async ({ listing, action, appUrl }) => {
    const key = action === 'created' ? 'listing_created' : action === 'updated' ? 'listing_updated' : 'listing_deleted';
    const notifCfg = await getEmailNotificationConfig();
    const typeCfg = notifCfg[key];
    if (!typeCfg.enabled) return { sent:false, skipped:true, reason:`Email type '${key}' is disabled.` };
    const individual = normalizeRecipients([
      typeCfg.owner    ? getListingOwnerEmails(listing)    : [],
      typeCfg.operator ? getListingOperatorEmails(listing) : [],
    ].flat());
    const listingCommunityId = listing.communityId || 'kai';
    const groupList = [];
    if (typeCfg.globalAdmin)   groupList.push(...getGlobalAdminEmails(), ...await getCommunityEscalationEmails(listingCommunityId));
    if (typeCfg.delegateAdmin) groupList.push(...await getDelegateAdminsWithPermission('canUpdateGlobalListings'));
    if (typeCfg.communityAdmin ?? true) groupList.push(...await getCommunityAdminEmails(listingCommunityId));
    const group = normalizeRecipients(groupList);
    if (!individual.length && !group.length) return { sent:false, skipped:true, reason:'No recipients for listing change email.' };
    const vars = { apt:listing.apt||'', owner:listing.owner||'', listingEmail:listing.email||listing.user_email||'', listingLink:appUrl+'/?view=listings' };
    return sendSplitEmail({ key, individual, group, vars, relatedEntity:'listing', relatedId:listing.id });
  };

  // Tells a new co-owner they can now sign in and manage the unit, in
  // Spanish and English. `listing` is a DB row. Never throws.
  const sendCoOwnerInviteEmail = async ({ listing, emails, appUrl }) => {
    try {
      const to = normalizeRecipients(emails);
      if (!to.length || !sendSpanishEmail) return { sent:false, skipped:true };
      const comm = getCommunity ? await getCommunity(listing.community_id || 'kai') : null;
      const place = comm?.name || listing.tower || '';
      const apt = listing.apt || '';
      const who = listing.owner || '';
      const url = appUrl || '';
      const subject = `Acceso como copropietario · Apto ${apt}${place ? ' · ' + place : ''} / Co-owner access`;
      const es = [
        `${who || 'El propietario'} te agregó como copropietario del Apto ${apt}${place ? ' en ' + place : ''}.`,
        `Entra con tu cuenta de Google (este mismo correo) para ver la unidad en "Mis Unidades": incidentes, inventario y reportes de limpieza. Recibirás las mismas alertas que el propietario.`,
      ];
      const en = [
        `${who || 'The owner'} added you as a co-owner of Apt ${apt}${place ? ' at ' + place : ''}.`,
        `Sign in with your Google account (this same email) to see the unit under "My Units": incidents, inventory and cleaning reports. You will get the same alerts as the owner.`,
      ];
      const text = [...es, '', ...en, '', url].join('\n');
      const btn = url ? `<p><a href="${escapeHtml(url)}" style="display:inline-block;padding:10px 14px;border-radius:8px;background:#0b5f3a;color:#ffffff;text-decoration:none;font-weight:bold">Entrar / Sign in</a></p>` : '';
      const html = es.map(l => `<p>${escapeHtml(l)}</p>`).join('') + btn + '<hr>' + en.map(l => `<p>${escapeHtml(l)}</p>`).join('');
      return await sendSpanishEmail({ to, subject, text, html });
    } catch (e) {
      return { sent:false, reason: e?.message || String(e) };
    }
  };

  // Shared shell for the co-owner request emails: Spanish, then English,
  // with an "Abrir la app / Open the app" button.
  const coOwnerMail = async ({ to, subject, es, en, appUrl, button = 'Abrir la app / Open the app' }) => {
    try {
      const rcpt = normalizeRecipients(to);
      if (!rcpt.length || !sendSpanishEmail) return { sent:false, skipped:true };
      const url = appUrl || '';
      const text = [...es, '', ...en, '', url].join('\n');
      const btn = url ? `<p><a href="${escapeHtml(url)}" style="display:inline-block;padding:10px 14px;border-radius:8px;background:#0b5f3a;color:#ffffff;text-decoration:none;font-weight:bold">${escapeHtml(button)}</a></p>` : '';
      const html = es.map(l => `<p>${escapeHtml(l)}</p>`).join('') + btn + '<hr>' + en.map(l => `<p>${escapeHtml(l)}</p>`).join('');
      return await sendSpanishEmail({ to: rcpt, subject, text, html });
    } catch (e) {
      return { sent:false, reason: e?.message || String(e) };
    }
  };

  // To the unit's main owner: someone asks to be a co-owner. Only the
  // main owner approves, so co-owners don't get this one.
  const sendCoOwnerRequestEmail = async ({ listing, request, appUrl }) => {
    const apt = listing.apt || '';
    const who = [request.first_name, request.last_name].filter(Boolean).join(' ') || request.requester_email;
    const contact = [request.requester_email, request.whatsapp].filter(Boolean).join(' · ');
    return coOwnerMail({
      to: [listing.user_email || listing.email],
      subject: `Solicitud de copropietario · Apto ${apt} / Co-owner request`,
      es: [
        `${who} (${contact}) pide acceso como copropietario del Apto ${apt}.`,
        'Si es copropietario, apruébalo en "Mis Unidades": podrá administrar la unidad contigo (menos eliminarla o cambiar los copropietarios) y recibirá las mismas alertas. Si no lo conoces, recházalo.',
      ],
      en: [
        `${who} (${contact}) asks for access as a co-owner of Apt ${apt}.`,
        'If they co-own it, approve them under "My Units": they will manage the unit with you (except deleting it or changing co-owners) and get the same alerts. If you don\'t know them, decline.',
      ],
      appUrl: appUrl ? appUrl.replace(/\/$/, '') + '/?view=my' : '',
      button: 'Revisar la solicitud / Review the request',
    });
  };

  // To the person who asked: the owner approved or declined.
  const sendCoOwnerDecisionEmail = async ({ listing, request, approved, appUrl }) => {
    const apt = listing.apt || '';
    const reason = String(request.reason || '').trim();
    return coOwnerMail({
      to: [request.requester_email],
      subject: approved
        ? `Aprobado: copropietario del Apto ${apt} / Approved: co-owner of Apt ${apt}`
        : `Solicitud de copropietario no aprobada · Apto ${apt} / Co-owner request declined`,
      es: approved
        ? [`El propietario del Apto ${apt} aprobó tu solicitud. Entra con tu cuenta de Google para ver la unidad en "Mis Unidades".`]
        : [`El propietario del Apto ${apt} no aprobó tu solicitud de copropietario.`, ...(reason ? [`Motivo: ${reason}`] : [])],
      en: approved
        ? [`The owner of Apt ${apt} approved your request. Sign in with your Google account to see the unit under "My Units".`]
        : [`The owner of Apt ${apt} did not approve your co-owner request.`, ...(reason ? [`Reason: ${reason}`] : [])],
      appUrl,
    });
  };

  return { sendListingChangeEmail, sendCoOwnerInviteEmail, sendCoOwnerRequestEmail, sendCoOwnerDecisionEmail };
};
