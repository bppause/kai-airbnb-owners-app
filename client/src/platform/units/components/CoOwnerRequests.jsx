// CoOwnerRequests — on My Units: people asking to co-own one of my units
// (only the main owner sees and answers them) and my own requests to
// other owners still waiting. Hidden when there are none.

import React from "react";
import { aptDisplay } from "../../../core/i18n/app-text";

export default function CoOwnerRequests({ lang, requests, onDecide, onCancel }) {
  const isEn = lang === 'en';
  const incoming = requests?.incoming || [];
  const outgoing = (requests?.outgoing || []).filter(r => r.status === 'pending' || r.status === 'declined');
  if (!incoming.length && !outgoing.length) return null;
  const unit = (apt) => aptDisplay(apt, lang);
  return (
    <div className="cor-box" id="co-owner-requests">
      {incoming.length > 0 && <>
        <h3>👥 {isEn ? 'Co-owner requests' : 'Solicitudes de copropietario'} ({incoming.length})</h3>
        {incoming.map(r => {
          const name = [r.firstName, r.middleName, r.lastName].filter(Boolean).join(' ');
          return (
            <div key={r.id} className="cor-row">
              <div className="cor-who">
                <strong>{name}</strong> {isEn ? `asks to be a co-owner of ${unit(r.apt)}.` : `pide ser copropietario del ${unit(r.apt)}.`}
                <div className="cor-meta">{[r.requesterEmail, r.whatsapp].filter(Boolean).join(' · ')}</div>
                <div className="cor-meta">{isEn ? 'Approved, they manage the unit with you (not delete it or change co-owners) and get the same alerts.' : 'Si apruebas, administrará la unidad contigo (sin eliminarla ni cambiar copropietarios) y recibirá las mismas alertas.'}</div>
              </div>
              <div className="cor-acts">
                <button type="button" className="bsm btn-p cor-approve" onClick={() => onDecide(r, true)}>✅ {isEn ? 'Approve' : 'Aprobar'}</button>
                <button type="button" className="bsm bs-del cor-decline" onClick={() => onDecide(r, false)}>{isEn ? 'Decline' : 'Rechazar'}</button>
              </div>
            </div>
          );
        })}
      </>}
      {outgoing.map(r => (
        <div key={r.id} className="cor-out">
          👥 {r.status === 'pending'
            ? (isEn ? `Your co-owner request for ${unit(r.apt)}: waiting for its owner${r.ownerName ? ` (${r.ownerName})` : ''}.` : `Tu solicitud de copropietario del ${unit(r.apt)}: esperando a su propietario${r.ownerName ? ` (${r.ownerName})` : ''}.`)
            : (isEn ? `Your co-owner request for ${unit(r.apt)} was not approved${r.reason ? `: ${r.reason}` : '.'}` : `Tu solicitud de copropietario del ${unit(r.apt)} no fue aprobada${r.reason ? `: ${r.reason}` : '.'}`)}
          {' '}<button type="button" className="bsm" onClick={() => onCancel(r.id)}>{r.status === 'pending' ? (isEn ? 'Withdraw' : 'Retirar') : (isEn ? 'Hide' : 'Ocultar')}</button>
        </div>
      ))}
    </div>
  );
}
