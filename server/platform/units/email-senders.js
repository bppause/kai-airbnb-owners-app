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

  return { sendListingChangeEmail, sendCoOwnerInviteEmail };
};
