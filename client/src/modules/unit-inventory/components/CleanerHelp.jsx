// Help for the cleaning service on its inventory page, which they use
// each time they finish cleaning after an Airbnb checkout: a short welcome
// shown on the first visit, and a step-by-step guide behind the "❓"
// button in the page header. Written for someone using the page for the
// first time on a phone, in plain words, naming the buttons as they
// appear on the page.
//
// The guide's text lives here rather than in strings.js: it is one long
// piece in each language, not labels shared between screens. Steps that
// depend on the unit (★ items, the checkout video) only appear when they
// apply.

import React, { useEffect, useRef, useState } from "react";
import { tr } from "../strings";

const english = (lang) => String(lang || '').toLowerCase().startsWith('en');

// Each section: { key, icon, title, points: [string] }. `opts` says which
// parts apply to this unit. `key` lets a section's own ❓ open just it.
const guide = (lang, { required, videoRequired, proofEnabled, functions, notes }) => {
  const en = english(lang);
  const pick = (es, enText) => (en ? enText : es);
  const sections = [
    {
      key: 'when',
      icon: '🕒',
      title: pick('Cuándo usarlo', 'When to use it'),
      points: [
        pick('Cada vez que salen los huéspedes de Airbnb, cuando ya terminaste de limpiar el apartamento. No antes ni a mitad de la limpieza: el conteo y el video deben mostrar el apartamento listo para el siguiente huésped.',
          'Each time Airbnb guests check out, once you have finished cleaning the apartment. Not before or halfway through: the count and the video should show the apartment ready for the next guest.'),
        pick('Si mientras limpias encuentras algo roto o que falta, recuérdalo (o tómale una foto) y repórtalo aquí al terminar.',
          'If you find something broken or missing while cleaning, remember it (or take a photo) and report it here when you finish.'),
      ],
    },
    {
      key: 'start',
      icon: '👤',
      title: pick('Antes de empezar', 'Before you start'),
      points: [
        pick('Escribe tu nombre en “Tu nombre”. Queda guardado con tus cambios para que el propietario sepa quién revisó.',
          'Type your name under “Your name”. It is saved with your changes so the owner knows who checked.'),
        pick('No necesitas cuenta ni contraseña: este enlace es solo para este apartamento.',
          'You don’t need an account or password: this link is only for this apartment.'),
        pick('Si el propietario te agregó con tu WhatsApp, regístrate una sola vez: confirma tu nombre, tu WhatsApp y tu correo (opcional) y toca “Registrarme”. En “🏠 Mis apartamentos” verás todos los apartamentos que limpias, de todos los propietarios, y en “✏️ Mis datos” puedes cambiar tus datos cuando quieras. Guarda esa página en tu WhatsApp con “📲 Guardar este enlace en mi WhatsApp”.',
          'If the owner added you with your WhatsApp, register once: confirm your name, WhatsApp and email (optional) and tap “Register”. “🏠 My apartments” shows every apartment you clean, for every owner, and “✏️ My details” lets you change your details any time. Save that page in your WhatsApp with “📲 Save this link in my WhatsApp”.'),
      ],
    },
    {
      key: 'todo',
      icon: '📋',
      title: pick('Lo que te falta', 'Still to do'),
      points: [
        pick('La página va paso a paso: arriba ves “Paso 1 de 5” y un botón por paso con lo que falta en cada uno (✓ cuando está listo). Toca “Siguiente” al terminar un paso, “← Atrás” para volver, o el botón de cualquier paso para ir directo. En “Revisar el apartamento”, si todo está bien toca “✓ Todo está bien”; si algo falta o está dañado, repórtalo en su área o artículo.',
          'The page goes step by step: at the top you see “Step 1 of 5” and a button per step with what is left in each (✓ when done). Tap “Next” when you finish a step, “← Back” to go back, or any step’s button to go straight there. In “Check the apartment”, if everything is fine tap “✓ Everything is fine”; if something is missing or damaged, report it on its area or item.'),
        pick('“⋯ Más opciones”, al final de cada paso, tiene todo el inventario, reportar un daño, agregar un artículo, el historial y “Ver todo en una sola página” (para volver: “👣 Volver al paso a paso”).',
          '“⋯ More options”, at the end of each step, has the whole inventory, report damage, add an item, the history and “See everything on one page” (to go back: “👣 Back to step by step”).'),
        pick('En una sola página, “📋 Lo que te falta”, arriba, muestra todo lo que aún no has hecho (áreas, artículos ★, notas del propietario, pruebas y el video) y qué hacer en cada caso. Toca un nombre para ir a él. Desde cualquier parte, el botón “📋” junto al buscador te trae de vuelta; cuando muestra “📋 ✓” ya no falta nada.',
          'On one page, “📋 Still to do”, at the top, shows everything you haven’t done yet (areas, ★ items, owner notes, checks and the video) and what to do for each. Tap a name to go to it. From anywhere, the “📋” button by the search box brings you back; when it shows “📋 ✓” nothing is left.'),
        pick('Lo que falta dice “⏳ Pendiente”; lo que ya hiciste dice “✓”.',
          'What is left says “⏳ To check” or “⏳ To do”; what you have done shows “✓”.'),
      ],
    },
    {
      key: 'count',
      icon: '🔢',
      title: pick('1. Cuenta los artículos', '1. Count the items'),
      points: [
        required > 0
          ? pick(`Los ${required} artículos marcados ★ se cuentan en cada salida. Los demás están en la lista para que el propietario sepa todo lo que hay: no hace falta contarlos uno por uno (toca “📋 Todo el inventario” para verlos, por ejemplo para reportar algo que falta o está dañado).`,
            `The ${required} items marked ★ are counted at every checkout. The others are on the list so the owner knows everything in the apartment: they don’t need counting one by one (tap “📋 Whole inventory” to see them, e.g. to report something missing or damaged).`)
          : pick('No hay artículos para contar uno por uno: revisa el apartamento y toca “✓ Todo está bien” (o reporta lo que falte o esté dañado). El inventario completo está en “📋 Ver todo el inventario”, por si quieres reportar algo que falta o está dañado.',
            'There are no items to count one by one: check the apartment and tap “✓ Everything is fine” (or report what’s missing or damaged). The whole inventory is under “📋 See the whole inventory”, in case you want to report something missing or damaged.'),
        ...(required > 0 ? [pick('⚠️ Importante: aunque un artículo no tenga ★, si notas que falta o está dañado, repórtalo igual. Búscalo con el buscador, corrige el número y deja una nota, o toca “⚠️ Daño” en el artículo.',
          '⚠️ Important: even if an item has no ★, if you notice it is missing or damaged, report it anyway. Find it with the search box, correct the number and leave a note, or tap “⚠️ Damage” on the item.')] : []),
        ...(required > 0 ? [pick('Cuenta los artículos ★ y cambia el número solo si no coincide. No hace falta tocar nada en cada uno: “✓ Todo está bien” los confirma todos.',
          'Count the ★ items and change the number only if it doesn’t match. No need to tap each one: “✓ Everything is fine” confirms them all.')] : []),
        pick('Primero abre cada área de “★ Para contar” (toca su nombre) y cuenta sus artículos ★: “✓ Todo está bien” aparece cuando las abriste todas. Las demás áreas del apartamento están debajo, una por línea: ábrelas solo si algo falta o está dañado.',
          'First open each area under “★ To count” (tap its name) and count its ★ items: “✓ Everything is fine” appears once you have opened them all. The other areas of the apartment are below, one per line: open one only if something is missing or damaged.'),
        pick('Todo queda como bien a menos que lo reportes. Si todo en el apartamento está y nada está dañado, toca “🏠 ✓ Todo está bien” una vez. Si algo falta o está dañado: en el área, toca “✗ Hay un problema” y escribe qué pasa; en un artículo, cambia la cantidad o toca “⚠️ Daño”. Si el propietario eligió “General”, escríbelo en el comentario sobre el apartamento. Para ver todo lo que debe haber en un área, activa “☐ Ver todos los artículos”.',
          'Everything counts as fine unless you report it. If everything in the apartment is there and nothing is damaged, tap “🏠 ✓ Everything is fine” once. If something is missing or damaged: on the area, tap “✗ There’s a problem” and write what’s wrong; on an item, change the count or tap “⚠️ Damage”. If the owner chose “General”, write it in the comment on the apartment. To see everything that should be in an area, switch on “☐ See all items”.'),
        pick('Toca el nombre de un área (Cocina, Baño…) para abrirla o cerrarla. Usa el buscador para encontrar un artículo rápido.',
          'Tap an area’s name (Kitchen, Bathroom…) to open or close it. Use the search box to find an item quickly.'),
        pick('Tu revisión es solo tuya: cada artículo muestra el último conteo (cuánto, quién y cuándo) y tú pones el tuyo. Lo que marques no lo ve otra persona del personal hasta que tocas “✓ Conteo completo”; entonces queda en el historial, que todos pueden ver.',
          'Your check is yours alone: each item shows the last count (how many, who and when) and you enter your own. Nobody else on the staff sees what you mark until you tap “✓ Count complete”; then it goes into the history, which everyone can see.'),
        pick('“Esperado” es lo que debería haber. Usa − y + o escribe el número que encontraste.',
          '“Expected” is what should be there. Use − and + or type the number you found.'),
        pick('Si el número no coincide, el artículo se pinta: rojo ▼ si falta, azul ▲ si sobra.',
          'If the number doesn’t match, the item changes colour: red ▼ if something is missing, blue ▲ if there is extra.'),
      ],
    },
    {
      key: 'problem',
      icon: '📝',
      title: pick('Si algo falta o está dañado (con o sin ★)', 'If something is missing or damaged (with or without ★)'),
      points: [
        pick('Pon el número real. Si un artículo ya no está, pon 0.',
          'Enter the real number. If an item is gone, set it to 0.'),
        pick('No puedes cambiar la descripción de un artículo ni borrarlo: eso solo lo hace el propietario. Si la descripción no es correcta, escríbelo en una nota.',
          'You can’t change an item’s description or remove it: only the owner can. If the description is wrong, say so in a note.'),
        pick('Toca “＋ Nota” en el artículo para explicar qué pasó (roto, manchado, se lo llevaron…).',
          'Tap “＋ Note” on the item to explain what happened (broken, stained, taken…).'),
        ...(proofEnabled ? [pick('Puedes tomarle una foto con “📷 Foto (opcional)”. No es obligatorio, pero ayuda mucho cuando algo falta o está dañado.',
          'You can take a photo with “📷 Photo (optional)”. It isn’t required, but it helps a lot when something is missing or damaged.')] : []),
      ],
    },
    {
      key: 'damage',
      icon: '⚠️',
      title: pick('2. Reporta daños', '2. Report damage'),
      points: [
        pick('Para un artículo: toca “⚠️ Daño”, arriba a la derecha del artículo.',
          'For an item: tap “⚠️ Damage” at the top right of the item.'),
        pick('Para algo que no está en la lista (pared, puerta, piso, mueble…): toca “⚠️ Reportar un daño” más abajo en la página.',
          'For something that isn’t on the list (wall, door, floor, furniture…): tap “⚠️ Report damage” further down the page.'),
        pick('Describe el daño, di dónde está y toma una o más fotos.',
          'Describe the damage, say where it is and take one or more photos.'),
        pick('¿No ves el artículo? Al describir el daño, la app te muestra los artículos que coinciden; o escribe una palabra en “¿Qué artículo?” (toalla, vaso, lámpara…). Con la foto también puede sugerir cuál es. Toca el correcto, o “Ninguno de estos”.',
          'Can’t see the item? As you describe the damage the app shows the items that match; or type a word under “Which item?” (towel, glass, lamp…). With the photo it may also suggest which item it is. Tap the right one, or “None of these”.'),
      ],
    },
    {
      key: 'add',
      icon: '＋',
      title: pick('¿Encontraste algo que no está en la lista?', 'Found something that isn’t on the list?'),
      points: [
        pick('Toca “＋ Agregar un artículo que no está en la lista” y descríbelo. No se agrega de una vez: queda pendiente hasta que el propietario lo apruebe.',
          'Tap “＋ Add an item that is not on the list” and describe it. It isn’t added right away: it waits until the owner approves it.'),
      ],
    },
    {
      key: 'save',
      icon: '💾',
      title: pick('Guardar', 'Saving'),
      points: [
        pick('Cuando cambias algo aparece abajo el botón “Guardar”. Guarda cada tanto.',
          'When you change something, a “Save” button appears at the bottom. Save every so often.'),
        pick('Si se cae la señal o se cierra la página, tus cambios quedan en el teléfono: abre el mismo enlace y los recuperas.',
          'If the signal drops or the page closes, your changes stay on the phone: open the same link and they come back.'),
      ],
    },
  ];
  // The steps after "2. Report damage" are numbered by which apply.
  let step = 3;
  if (notes > 0) {
    const n = step++;
    sections.push({
      key: 'notes',
      icon: '📝',
      title: pick(`${n}. Responde las notas del propietario (obligatorio)`, `${n}. Answer the owner’s notes (required)`),
      points: [
        pick('En “📝 Del propietario” están las cosas que el propietario pidió para esta visita (revisar algo, cambiar pilas, tomar una foto…).',
          'Under “📝 From the owner” are the things the owner asked for this visit (check something, change batteries, take a photo…).'),
        pick('Hazlo y toca “✓ Hecho”, o “✓ Hecho, con nota” si quieres contarle algo.',
          'Do it and tap “✓ Done”, or “✓ Done, with a note” if you want to tell them something.'),
        pick('Si no se pudo, toca “✗ No se pudo” y escribe por qué.', 'If it couldn’t be done, tap “✗ Couldn’t do it” and write why.'),
        pick('No puedes terminar el conteo hasta responder todas. Si te equivocas, toca “Deshacer”.',
          'You can’t finish the count until all are answered. If you make a mistake, tap “Undo”.'),
      ],
    });
  }
  if (functions > 0) {
    const n = step++;
    sections.push({
      key: 'fn',
      icon: '🔌',
      title: pick(`${n}. Prueba que todo funcione (obligatorio)`, `${n}. Test that everything works (required)`),
      points: [
        pick(`En “🔌 Revisa que funcione” hay ${functions} pruebas que pidió el propietario: la estufa, cada TV y aire con su control, las cortinas, la lavadora…`,
          `Under “🔌 Check that it works” there are ${functions} tests the owner asked for: the stove, each TV and A/C with its remote, the curtains, the washer…`),
        pick('Prueba cada una como dice debajo. Lo que no reportes queda como que funciona: si todo funciona, toca “✓ Todo funciona” una vez; si algo falla, toca “✗ No funciona” en esa prueba (se guarda al instante; “✓ Sí funciona” lo deshace).',
          'Test each one as it says underneath. Whatever you don’t report counts as working: if everything works, tap “✓ Everything works” once; if something fails, tap “✗ Doesn’t work” on that check (it saves at once; “✓ It works” undoes it).'),
        pick('Si un control o la cerradura no responde, cambia las pilas primero. Si así funciona, toca “🔋 Cambié las pilas y funciona”: el propietario sabrá que debe comprar más.',
          'If a remote or the lock doesn’t respond, change the batteries first. If it then works, tap “🔋 Changed the batteries, it works”: the owner will know to buy more.'),
        pick('Si tocas “✗ No funciona” se abre el reporte de daño ya escrito: agrega qué falla y una foto, y envíalo. Así el propietario se entera.',
          'If you tap “✗ Doesn’t work” the damage report opens already filled in: add what is wrong and a photo, and send it. That way the owner finds out.'),
        pick('No puedes terminar el conteo hasta responder todas.', 'You can’t finish the count until all are answered.'),
      ],
    });
  }
  if (videoRequired) {
    const n = step++;
    sections.push({
      key: 'video',
      icon: '🎥',
      title: pick(`${n}. Graba el video (obligatorio)`, `${n}. Record the video (required)`),
      points: [
        pick('Sin el video no puedes terminar el inventario: el botón “✓ Conteo completo” te lo pedirá.',
          'Without the video you can’t finish the inventory: the “✓ Count complete” button will ask for it.'),
        pick('Con el apartamento ya limpio, toca “🎥 Grabar video” y luego “● Empezar a grabar”.',
          'With the apartment clean, tap “🎥 Record video” and then “● Start recording”.'),
        pick('Este video es la evidencia ante Airbnb si un huésped causa daños. Por eso: camina despacio, con buena luz, por cada habitación, baños, cocina y balcones, y muestra muebles, paredes, pisos, puertas y electrodomésticos. Máximo 3 minutos.',
          'This video is the evidence for Airbnb if a guest causes damage. So: walk slowly, with good light, through every bedroom, bathroom, kitchen and balcony, and show furniture, walls, floors, doors and appliances. At most 3 minutes.'),
        pick('Toca “■ Detener”, míralo y toca “✓ Enviar este video”. Si puedes, usa Wi-Fi: sube más rápido.',
          'Tap “■ Stop”, watch it and tap “✓ Send this video”. Use Wi-Fi if you can: it uploads faster.'),
      ],
    });
  }
  sections.push(
    {
      key: 'finish',
      icon: '✅',
      title: pick(`${step}. Termina`, `${step}. Finish`),
      points: [
        pick('Al final de la página toca “✓ Conteo completo” (o “Guardar … y completar” si tienes cambios sin guardar).',
          'At the bottom of the page tap “✓ Count complete” (or “Save … and complete” if you have unsaved changes).'),
        pick('Te preguntará si hay daños para reportar. Responde y listo: el propietario recibe el reporte con fecha y hora.',
          'It asks whether there is damage to report. Answer and you’re done: the owner gets the report with the date and time.'),
        pick('Hazlo aunque nada haya cambiado: así queda registrado quién revisó y cuándo.',
          'Do it even if nothing changed: it records who checked and when.'),
        pick('Al final de la página, “📜 Historial del inventario” muestra cada inventario completado (con daños, fotos, pruebas y video) y cada cambio.',
          'At the bottom of the page, “📜 Inventory history” shows every completed inventory (with damage, photos, checks and video) and every change.'),
      ],
    },
    {
      key: 'trouble',
      icon: '🛟',
      title: pick('Si algo no funciona', 'If something doesn’t work'),
      points: [
        pick('La cámara no abre: permite el acceso a la cámara cuando el teléfono lo pida, o usa “🎥 Grabar con la cámara del teléfono”.',
          'The camera won’t open: allow camera access when the phone asks, or use “🎥 Record with the phone’s camera”.'),
        pick('El video no sube: conéctate a Wi-Fi e inténtalo de nuevo.',
          'The video won’t upload: connect to Wi-Fi and try again.'),
        pick('El enlace dice que no está activo: pídele uno nuevo al propietario.',
          'The link says it is not active: ask the owner for a new one.'),
      ],
    },
  );
  return sections;
};

// The welcome card, shown until the person closes it once on this phone.
export function CleanerIntro({ lang, videoRequired, onDismiss, onHelp }) {
  const T = (k, v) => tr(lang, k, v);
  return (
    <div className="uinv-box uinv-intro" role="region" aria-label={T('introTitle')}>
      <h2>{T('introTitle')}</h2>
      <p>{T('introBody')}</p>
      <p>{T(videoRequired ? 'introStepsVideo' : 'introSteps')}</p>
      <div className="uinv-row">
        <button type="button" className="uinv-btn uinv-btn-p" onClick={onDismiss}>{T('introOk')}</button>
        <button type="button" className="uinv-btn" onClick={onHelp}>{T('introHow')}</button>
      </div>
    </div>
  );
}

// A section's own ❓, at the top right of its box (give the box the class
// `uinv-has-tip`): opens the guide at just that part. Nothing without
// `onHelp`, so the owner's screens, which share some boxes, show none.
export function HelpTip({ lang, topic, onHelp }) {
  if (!onHelp) return null;
  return (
    <button type="button" className="uinv-help-tip" aria-label={tr(lang, 'helpTipAria')} title={tr(lang, 'helpTipAria')}
      onClick={() => onHelp(topic)}>?</button>
  );
}

// The guide, over the page: all of it, or with `topic` (a section key or
// a list of them) just those parts, and a button to the rest. Closes with
// ✕, the button at the end, Escape, or a tap outside it.
export function CleanerHelp({ lang, required, videoRequired, proofEnabled, functions = 0, notes = 0, topic = null, onClose }) {
  const T = (k, v) => tr(lang, k, v);
  const closeRef = useRef(null);
  const [whole, setWhole] = useState(!topic);
  const sheetRef = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    if (closeRef.current) closeRef.current.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (before && before.focus) before.focus();
    };
  }, [onClose]);
  const all = guide(lang, { required, videoRequired, proofEnabled, functions, notes });
  const keys = topic ? [].concat(topic) : [];
  const part = all.filter(s => keys.includes(s.key));
  const sections = whole || !part.length ? all : part;
  const showWhole = () => { setWhole(true); setTimeout(() => { const o = sheetRef.current && sheetRef.current.parentElement; if (o) o.scrollTop = 0; window.scrollTo(0, 0); }, 0); };
  return (
    <div className="uinv-help-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="uinv-help-sheet" ref={sheetRef} role="dialog" aria-modal="true" aria-labelledby="uinv-help-title">
        <div className="uinv-help-head">
          <h2 id="uinv-help-title">{T('helpTitle')}</h2>
          <button type="button" ref={closeRef} className="uinv-x" onClick={onClose} aria-label={T('close')}>✕</button>
        </div>
        {sections === all && <p className="uinv-help">{T('helpIntro')}</p>}
        {sections.map(s => (
          <section key={s.title} className="uinv-help-sec">
            <h3><span aria-hidden="true">{s.icon}</span> {s.title}</h3>
            <ul>{s.points.map(p => <li key={p}>{p}</li>)}</ul>
          </section>
        ))}
        {sections !== all && (
          <button type="button" className="uinv-btn uinv-help-whole" onClick={showWhole}>{T('helpWhole')}</button>
        )}
        <button type="button" className="uinv-btn uinv-btn-p uinv-help-done" onClick={onClose}>{T('helpDone')}</button>
      </div>
    </div>
  );
}
