// RegistrationGate — full-page gate shown after Google sign-in for users
// whose registration is pending, declined, or not yet submitted. Status-
// dependent banner + the registration form inline, plus a sticky language
// switch and sign-out button.
//
// Lifted byte-identical from App.jsx in stage F23. Pulls lang via useApp();
// user, registration, onSubmit, onLogout, syncing, toast, setLang, complex-
// Logo/Name/Location/Bg stay as per-instance props.
//
// See docs/platform/PLATFORM_ARCHITECTURE.md §11 frontend stage F23.

import React from "react";
import { useApp } from "../../../core/app-state";
import { getT } from "../../../core/i18n";
import { CSS } from "../../../core/styles";
import LanguageSwitch from "../../../core/ui/LanguageSwitch";
import RegistrationListingForm from "../components/RegistrationListingForm";
import CoOwnerInvites from "../../units/components/CoOwnerInvites";
import { aptDisplay } from "../../../core/i18n/app-text";

// The gate also covers co-owners (see docs/platform/CO_OWNERS.md):
// - invited by email to a unit an admin hasn't approved yet → they wait
//   (registration.coOwnerInvite), with no form;
// - who asked to co-own a unit → waiting for its main owner, or declined
//   (registration.coOwnerRequest), with a way to withdraw or dismiss it
//   (`onCancelCoOwnerRequest(id)`);
// - invited by the owner of an approved unit → they accept (and are in)
//   or decline (registration.coOwnerInvites, `onAnswerCoOwnerInvite`).
//   A declined one stays, so they can still accept later.

export default function RegistrationGate({ user, registration, onSubmit, onLogout, onCancelCoOwnerRequest=()=>{}, onAnswerCoOwnerInvite=()=>{}, syncing, toast, setLang=()=>{}, complexLogo='', complexName='Propietarios Airbnb KAI', complexLocation='Serena del Mar · Cartagena 🇨🇴', complexBg='/morros-kai-bg.jpg' }) {
  const { lang } = useApp();
  const isEn = lang === 'en';
  const logoSrc = complexLogo || '/morros-kai.png';
  const t = getT(lang);
  const status = registration?.status || 'none';
  const invite = registration?.coOwnerInvite || null;
  const coReq = registration?.coOwnerRequest || null;
  // Requests beside a registration of their own (or the one shown above).
  const otherReqs = (registration?.coOwnerRequests || []).filter(r => !coReq || r.id !== coReq.id);
  const unit = (apt) => aptDisplay(apt, lang);
  const coInvites = registration?.coOwnerInvites || [];
  const invitedNow = coInvites.some(i => i.status === 'invited');
  const bgStyle = complexBg ? { backgroundImage:`url(${complexBg})`, backgroundSize:'cover', backgroundPosition:'center' } : {};
  return (
    <div className="app-shell gate-shell gate-shell-bg" style={bgStyle}><style>{CSS}</style>
      <div className="gate-shell-overlay"/>
      <div className="gate-card gate-wide">
        <div className="gate-top">{complexLogo ? <img src={complexLogo} className="gate-logo-img" alt={complexName}/> : <div className="logo-mark"><span className="logo-k">K</span><span className="logo-wave">~</span></div>}<LanguageSwitch lang={lang} setLang={setLang} /><button className="btn-ghost" onClick={onLogout}>{isEn ? 'Sign out' : 'Salir'}</button></div>
        <h1 className="ptitle">{isEn ? `${complexName} — Owner registration` : `Registro de propietario ${complexName}`}</h1>
        <p className="psub">{invitedNow
          ? (isEn ? `Hi ${user.name}. You were invited as a co-owner: accept below to get in — no registration needed.` : `Hola ${user.name}. Te invitaron como copropietario: acepta abajo para entrar — no necesitas registrarte.`)
          : (isEn ? `Hi ${user.name}. To use the app you must register one or more apartments that belong to you.` : `Hola ${user.name}. Para usar la aplicación debes registrar uno o más apartamentos que son tuyos.`)}</p>
        <CoOwnerInvites lang={lang} invites={coInvites} onAnswer={onAnswerCoOwnerInvite} />
        {invitedNow && (status === 'none' || status === 'error') && <p className="psub">{isEn ? 'Or, if you also own another apartment, register it here:' : 'O, si también eres dueño de otro apartamento, regístralo aquí:'}</p>}
        {!invite && !coReq && !invitedNow && (status === 'none' || status === 'error' || status === 'declined') && <p className="psub">{isEn ? 'Co-owner? Type the apartment number: if it already has an owner, we will ask you and send your request to them.' : '¿Eres copropietario? Escribe el número del apartamento: si ya tiene propietario, te preguntaremos y le enviaremos tu solicitud.'}</p>}
        {invite && <div className="status-box pending coowner-invite"><h3>⏳ {isEn ? `You're invited as a co-owner of ${unit(invite.apt)}` : `Te invitaron como copropietario del ${unit(invite.apt)}`}</h3><p>{isEn ? `${invite.ownerName || 'The owner'} added you. The unit is still waiting for an administrator's approval: once approved we'll email you and you can accept (or decline) here with this Google account. You don't need to register anything.` : `${invite.ownerName || 'El propietario'} te agregó. La unidad aún espera la aprobación de un administrador: cuando la aprueben te escribiremos y podrás aceptar (o rechazar) aquí con esta cuenta de Google. No necesitas registrar nada.`}</p></div>}
        {!invite && coReq && coReq.status === 'pending' && <div className="status-box pending coowner-req"><h3>⏳ {isEn ? `Waiting for the owner of ${unit(coReq.apt)}` : `Esperando al propietario del ${unit(coReq.apt)}`}</h3><p>{isEn ? `Your co-owner request is with the main owner${coReq.ownerName ? ` (${coReq.ownerName})` : ''}. We'll email you when they answer.` : `Tu solicitud de copropietario está con el propietario principal${coReq.ownerName ? ` (${coReq.ownerName})` : ''}. Te avisaremos por email cuando responda.`}</p><button className="btn-ghost" onClick={() => onCancelCoOwnerRequest(coReq.id)}>{isEn ? 'Withdraw the request' : 'Retirar la solicitud'}</button></div>}
        {!invite && coReq && coReq.status === 'declined' && <div className="status-box declined coowner-req"><h3>🚫 {isEn ? `The owner of ${unit(coReq.apt)} did not approve your request` : `El propietario del ${unit(coReq.apt)} no aprobó tu solicitud`}</h3>{coReq.reason && <p><strong>{isEn ? 'Reason:' : 'Motivo:'}</strong> {coReq.reason}</p>}<p>{isEn ? 'You can register an apartment of your own, or ask again.' : 'Puedes registrar un apartamento tuyo o volver a pedirlo.'}</p><button className="btn-ghost" onClick={() => onCancelCoOwnerRequest(coReq.id)}>{isEn ? 'OK, hide this' : 'Entendido, ocultar'}</button><RegistrationListingForm user={user} onSubmit={onSubmit} submitText={isEn ? "Submit registration for approval" : "Enviar registro para aprobación"} /></div>}
        {otherReqs.length > 0 && <div className="status-box pending">{otherReqs.map(r => <p key={r.id}>👥 {r.status === 'pending' ? (isEn ? `Co-owner request for ${unit(r.apt)}: waiting for its owner.` : `Solicitud de copropietario del ${unit(r.apt)}: esperando a su propietario.`) : (isEn ? `Co-owner request for ${unit(r.apt)}: not approved.` : `Solicitud de copropietario del ${unit(r.apt)}: no aprobada.`)} <button className="bsm" onClick={() => onCancelCoOwnerRequest(r.id)}>{r.status === 'pending' ? (isEn ? 'Withdraw' : 'Retirar') : (isEn ? 'Hide' : 'Ocultar')}</button></p>)}</div>}
        {status === 'pending' && !invite && !coReq && <div className="status-box pending"><h3>⏳ {isEn ? 'Registration pending approval' : 'Registro pendiente de aprobación'}</h3><p>{isEn ? 'Your request was received. An approved owner will review your information. We will email you when the status changes.' : 'Tu solicitud fue recibida. Un propietario aprobado revisará tus datos. Te enviaremos un email cuando cambie el estado.'}</p></div>}
        {status === 'declined' && !coReq && <div className="status-box declined"><h3>🚫 {isEn ? 'Registration declined' : 'Registro rechazado'}</h3><p><strong>{isEn ? 'Reason:' : 'Motivo:'}</strong> {registration.reason || (isEn ? 'No reason provided.' : 'No se indicó motivo.')}</p><p>{isEn ? 'You can correct the information and submit a new request.' : 'Puedes corregir la información y enviar una nueva solicitud.'}</p><RegistrationListingForm user={user} onSubmit={onSubmit} submitText={isEn ? "Resubmit registration" : "Reenviar registro"} /></div>}
        {(status === 'none' || status === 'error') && <RegistrationListingForm user={user} onSubmit={onSubmit} submitText={isEn ? "Submit registration for approval" : "Enviar registro para aprobación"} />}
      </div>
      {syncing && <div className="sync-overlay"><div className="spinner-sm"/><span>{isEn ? "Saving to server..." : "Guardando en servidor..."}</span></div>}
      {toast && <div className={`toast ${toast.err?"toast-err":""}`}>{toast.msg}</div>}
    </div>
  );
}
