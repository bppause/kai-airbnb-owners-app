// CoOwnerResendButton — the main owner emails a co-owner's pending
// invitation again. Shows the result right beside the button (sending /
// sent / why not), so it reads clearly even inside a modal.
//
// `onResend(email)` must return a promise: resolved = sent, rejected
// with an Error whose message says why not.

import React, { useState } from "react";

export default function CoOwnerResendButton({ email, onResend, lang }) {
  const isEn = lang === 'en';
  const [st, setSt] = useState({ k: 'idle', msg: '' });
  const go = async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (st.k === 'sending') return;
    setSt({ k: 'sending', msg: '' });
    try {
      await onResend(email);
      const at = new Date().toLocaleTimeString(isEn ? 'en-US' : 'es-CO', { hour: 'numeric', minute: '2-digit' });
      setSt({ k: 'sent', msg: isEn ? `✓ Sent to ${email} at ${at}` : `✓ Enviada a ${email} a las ${at}` });
    } catch (err) {
      setSt({ k: 'err', msg: (err && err.message) || (isEn ? 'Could not send it.' : 'No se pudo enviar.') });
    }
  };
  return (
    <span className="co-resend-wrap">
      <button type="button" className="bsm co-resend" disabled={st.k === 'sending'} onClick={go}>
        {st.k === 'sending' ? (isEn ? 'Sending…' : 'Enviando…') : `📨 ${isEn ? 'Resend invitation' : 'Reenviar invitación'}`}
      </button>
      {st.msg && <span className={`co-resend-res ${st.k === 'err' ? 'co-resend-err' : 'co-resend-ok'}`} role="status">{st.msg}</span>}
    </span>
  );
}
