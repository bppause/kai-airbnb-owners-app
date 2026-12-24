// CoOwnerAsk — shown when someone types the number of an apartment that
// already has an approved owner (registration or "Add unit" form): it says
// so, and asks whether they are its co-owner. "Yes" turns their entry into
// a co-owner request that the unit's MAIN owner approves (see
// server/platform/registrations/co-owner-requests.js); "No" lets them fix
// the number.

import React from "react";
import { aptDisplay } from "../../../core/i18n/app-text";

// "Brian O." — enough to recognise the owner.
export const shortOwnerName = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0]}.`;
};

// The co-owner request's own answer to the server's uniqueness check:
// an approved owner → ask; anything else → just the message.
export const askableConflict = (r) => !!(r && !r.available && r.conflict && r.conflict.type === 'approved');

export default function CoOwnerAsk({ lang, apt, ownerName, onYes, onNo }) {
  const isEn = lang === 'en';
  const unit = aptDisplay(apt, lang);
  const who = shortOwnerName(ownerName);
  return (
    <div className="coask" role="group" aria-label={isEn ? 'This unit already has an owner' : 'Este apartamento ya tiene propietario'}>
      <div className="coask-title">🏠 {isEn ? `${unit} already has an owner${who ? ` (${who})` : ''}.` : `El ${unit} ya tiene propietario${who ? ` (${who})` : ''}.`}</div>
      <div className="coask-q">{isEn ? 'Are you submitting it as a co-owner?' : '¿Lo estás registrando como copropietario?'}</div>
      <div className="coask-help">{isEn
        ? 'If so, we send your request to the main owner, who must approve it. Then you can manage the unit with them and get the same alerts.'
        : 'Si es así, enviamos tu solicitud al propietario principal, que debe aprobarla. Después podrás administrar la unidad con él y recibir las mismas alertas.'}</div>
      <div className="coask-actions">
        <button type="button" className="btn-p coask-yes" onClick={onYes}>👥 {isEn ? 'Yes, I am a co-owner' : 'Sí, soy copropietario'}</button>
        <button type="button" className="btn-ghost coask-no" onClick={onNo}>{isEn ? 'No, change the number' : 'No, cambiar el número'}</button>
      </div>
    </div>
  );
}

// The entry once they said yes: a co-owner request instead of a unit.
export function CoOwnerChosen({ lang, apt, ownerName, onUndo }) {
  const isEn = lang === 'en';
  const unit = aptDisplay(apt, lang);
  const who = shortOwnerName(ownerName);
  return (
    <div className="coask coask-chosen">
      <div className="coask-title">👥 {isEn ? `Co-owner request · ${unit}` : `Solicitud de copropietario · ${unit}`}</div>
      <div className="coask-help">{isEn
        ? `The main owner${who ? ` (${who})` : ''} must approve it. You don't need to fill in the unit's details: they're already registered.`
        : `El propietario principal${who ? ` (${who})` : ''} debe aprobarla. No necesitas llenar los datos de la unidad: ya están registrados.`}</div>
      {onUndo && <div className="coask-actions"><button type="button" className="btn-ghost coask-no" onClick={onUndo}>{isEn ? 'Change the number' : 'Cambiar el número'}</button></div>}
    </div>
  );
}
