// CoOwnerInvites — invitations to co-own a unit, for the invited person
// (on the registration gate and on My Units). The main owner added their
// email; they are not a co-owner until they accept. A declined one stays
// listed so they can still accept later. Hidden when there are none.
//
// `invites`: [{ listingId, apt, ownerName, status: 'invited'|'declined' }]
// `onAnswer(invite, accept)`.

import React from "react";
import { aptDisplay } from "../../../core/i18n/app-text";

export default function CoOwnerInvites({ lang, invites, onAnswer }) {
  const isEn = lang === 'en';
  const list = Array.isArray(invites) ? invites : [];
  if (!list.length) return null;
  const waiting = list.filter(i => i.status === 'invited');
  const unit = (apt) => aptDisplay(apt, lang);
  return (
    <div className="cor-box coinv-box" id="co-owner-invites">
      {waiting.length > 0 && <h3>👥 {isEn ? 'Co-owner invitation' : 'Invitación de copropietario'}{waiting.length > 1 ? ` (${waiting.length})` : ''}</h3>}
      {list.map(i => (
        <div key={i.listingId} className={`cor-row coinv-row coinv-${i.status}`}>
          <div className="cor-who">
            {i.status === 'invited'
              ? <><strong>{i.ownerName || (isEn ? 'The owner' : 'El propietario')}</strong> {isEn ? `invited you to be a co-owner of ${unit(i.apt)}. Do you accept?` : `te invitó a ser copropietario del ${unit(i.apt)}. ¿Aceptas?`}</>
              : <>{isEn ? `You declined being a co-owner of ${unit(i.apt)}${i.ownerName ? ` (owner: ${i.ownerName})` : ''}.` : `No aceptaste ser copropietario del ${unit(i.apt)}${i.ownerName ? ` (propietario: ${i.ownerName})` : ''}.`}</>}
            <div className="cor-meta">{i.status === 'invited'
              ? (isEn ? 'If you accept, you manage the unit with the owner (not delete it or change co-owners) and get the same alerts. You can leave any time.' : 'Si aceptas, administras la unidad con el propietario (sin eliminarla ni cambiar copropietarios) y recibes las mismas alertas. Puedes salirte cuando quieras.')
              : (isEn ? 'Changed your mind? You can still accept.' : '¿Cambiaste de opinión? Aún puedes aceptar.')}</div>
          </div>
          <div className="cor-acts">
            <button type="button" className="bsm btn-p coinv-accept" onClick={() => onAnswer(i, true)}>✅ {isEn ? 'Accept' : 'Aceptar'}</button>
            {i.status === 'invited' && <button type="button" className="bsm bs-del coinv-decline" onClick={() => onAnswer(i, false)}>{isEn ? 'No, thanks' : 'No, gracias'}</button>}
          </div>
        </div>
      ))}
    </div>
  );
}
