/**
 * AGENDA INTERVENTI — script Google (Apps Script)
 * ------------------------------------------------
 * Riceve gli interventi dall'app web e li scrive sul Google Calendar condiviso.
 *
 * COME SI INSTALLA (una volta sola, lo fa chi possiede il calendario):
 *   1. Vai su https://script.google.com  →  Nuovo progetto  →  incolla tutto questo file
 *   2. Compila CONFIG qui sotto (ID del calendario e PIN della squadra)
 *   3. In alto scegli la funzione "testCollegamento" e premi Esegui → autorizza l'accesso al calendario
 *   4. Esegui il deployment → Nuovo deployment → tipo "App web"
 *        Esegui come:      il tuo account (Me)
 *        Chi ha accesso:   Chiunque
 *      Copia l'URL che finisce con /exec e incollalo nelle impostazioni dell'app.
 *
 * Se modifichi questo file: Esegui il deployment → Gestisci deployment → matita →
 * Versione: "Nuova versione" → Esegui il deployment. (L'URL resta lo stesso.)
 */

const CONFIG = {
  // Google Calendar → impostazioni del calendario condiviso → "Integra calendario" → ID calendario
  CALENDAR_ID: 'INCOLLA_QUI_ID_CALENDARIO@group.calendar.google.com',

  // PIN che i colleghi inseriscono nell'app. Usane uno lungo e non metterlo su GitHub.
  PIN: 'CAMBIAMI',

  TIMEZONE: 'Europe/Rome',

  // Facoltativo: tecnici proposti nell'app. Il colore colora l'evento sul calendario.
  // Colori possibili: PALE_BLUE, PALE_GREEN, MAUVE, PALE_RED, YELLOW, ORANGE, CYAN, GRAY, BLUE, GREEN, RED
  TECNICI: [
    // { nome: 'Mario', colore: 'BLUE' },
    // { nome: 'Giulia', colore: 'ORANGE' },
  ],

  // Interventi rapidi (pulsanti nell'app). Modificali qui: l'app li aggiorna da sola.
  INTERVENTI: [
    'Installazione registratore telematico',
    'Verificazione periodica',
    'Assistenza / guasto',
    'Aggiornamento software',
    'Rinnovo canone assistenza',
  ],

  // Quanti giorni mostrare nella scheda "Prossimi"
  GIORNI_ELENCO: 14,
};

const APP_TAG = 'agenda-interventi';
const FATTO = '✓ ';

/* ------------------------------------------------------------------ */
/* Punti di ingresso                                                   */
/* ------------------------------------------------------------------ */

function doGet() {
  return json_({ ok: true, app: APP_TAG, msg: 'Script attivo. Usa l\'app per inserire gli interventi.' });
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'Richiesta non valida' });
  }
  if (!CONFIG.PIN || CONFIG.PIN === 'CAMBIAMI') {
    return json_({ ok: false, error: 'Imposta il PIN nello script (CONFIG.PIN) e rifai il deployment' });
  }
  if (String(req.pin || '') !== String(CONFIG.PIN)) {
    return json_({ ok: false, code: 'PIN', error: 'PIN errato' });
  }
  try {
    switch (req.action) {
      case 'config': return json_(getConfig_());
      case 'create': return json_(createEvent_(req.event || {}));
      case 'list':   return json_(listEvents_(req.days));
      case 'done':   return json_(setDone_(req.id, !!req.done));
      default:       return json_({ ok: false, error: 'Azione sconosciuta' });
    }
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

/** Da eseguire una volta dall'editor: chiede le autorizzazioni e controlla il calendario. */
function testCollegamento() {
  const c = cal_();
  Logger.log('OK: collegato al calendario "' + c.getName() + '"');
}

/* ------------------------------------------------------------------ */
/* Azioni                                                              */
/* ------------------------------------------------------------------ */

function getConfig_() {
  const c = cal_();
  return {
    ok: true,
    calendario: c.getName(),
    tecnici: CONFIG.TECNICI.map(function (t) { return t.nome; }),
    interventi: CONFIG.INTERVENTI,
    giorni: CONFIG.GIORNI_ELENCO,
  };
}

function createEvent_(ev) {
  const f = {
    cliente:    clean_(ev.cliente, 120),
    telefono:   clean_(ev.telefono, 40),
    indirizzo:  clean_(ev.indirizzo, 250),
    intervento: clean_(ev.intervento, 2000, true),
    note:       clean_(ev.note, 2000, true),
    tecnico:    clean_(ev.tecnico, 60),
    autore:     clean_(ev.autore, 60),
  };
  const nomi = { cliente: 'cliente', telefono: 'telefono', indirizzo: 'indirizzo', intervento: 'intervento' };
  const mancano = Object.keys(nomi).filter(function (k) { return !f[k]; });
  if (mancano.length) throw new Error('Mancano: ' + mancano.join(', '));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.data || '') || !/^\d{2}:\d{2}$/.test(ev.ora || '')) {
    throw new Error('Data o ora non valida');
  }
  const durata = Math.min(Math.max(parseInt(ev.durata, 10) || 60, 15), 720);
  const start = Utilities.parseDate(ev.data + ' ' + ev.ora, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm');
  const end = new Date(start.getTime() + durata * 60000);

  const c = cal_();
  const event = c.createEvent(titolo_(f), start, end, {
    location: f.indirizzo,          // Google Calendar rende l'indirizzo cliccabile → Maps
    description: descrizione_(f),   // link a Maps, navigatore e telefono
  });
  ['cliente', 'telefono', 'indirizzo', 'intervento', 'note', 'tecnico', 'autore'].forEach(function (k) {
    if (f[k]) event.setTag(k, f[k].slice(0, 900));
  });
  event.setTag('app', APP_TAG);
  const col = colore_(f.tecnico);
  if (col) event.setColor(col);
  return { ok: true, evento: toJson_(event, c) };
}

function listEvents_(days) {
  const n = Math.min(Math.max(parseInt(days, 10) || CONFIG.GIORNI_ELENCO, 1), 60);
  const c = cal_();
  const oggi = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
  const from = Utilities.parseDate(oggi + ' 00:00', CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm');
  const to = new Date(from.getTime() + n * 86400000);
  const eventi = c.getEvents(from, to)
    .sort(function (a, b) { return a.getStartTime() - b.getStartTime(); })
    .map(function (ev) { return toJson_(ev, c); });
  return { ok: true, giorni: n, eventi: eventi };
}

function setDone_(id, done) {
  if (!id) throw new Error('Evento mancante');
  const c = cal_();
  const ev = c.getEventById(String(id));
  if (!ev) throw new Error('Evento non trovato (forse è stato cancellato)');
  const base = ev.getTitle().replace(/^✓\s*/, '');
  if (done) {
    ev.setTitle(FATTO + base);
    ev.setTag('stato', 'fatto');
  } else {
    ev.setTitle(base);
    ev.deleteTag('stato');
  }
  return { ok: true, evento: toJson_(ev, c) };
}

/* ------------------------------------------------------------------ */
/* Aiutanti                                                            */
/* ------------------------------------------------------------------ */

function cal_() {
  const c = CalendarApp.getCalendarById(CONFIG.CALENDAR_ID);
  if (!c) throw new Error('Calendario non trovato: controlla CALENDAR_ID e che il tuo account possa modificarlo');
  return c;
}

function clean_(v, max, multiline) {
  let s = String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim();
  s = multiline ? s.replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ');
  return s.slice(0, max);
}

function titolo_(f) {
  let breve = f.intervento.split('\n')[0];
  if (breve.length > 50) breve = breve.slice(0, 48).trim() + '…';
  return f.cliente + ' · ' + breve + (f.tecnico ? ' (' + f.tecnico + ')' : '');
}

function descrizione_(f) {
  const q = encodeURIComponent(f.indirizzo);
  const mappa = 'https://www.google.com/maps/search/?api=1&query=' + q;
  const naviga = 'https://www.google.com/maps/dir/?api=1&destination=' + q;
  const tel = 'tel:' + f.telefono.replace(/[^\d+]/g, '');
  const righe = [
    '<b>Cliente:</b> ' + esc_(f.cliente),
    '<b>Telefono:</b> <a href="' + esc_(tel) + '">' + esc_(f.telefono) + '</a>',
    '<b>Indirizzo:</b> <a href="' + esc_(mappa) + '">' + esc_(f.indirizzo) + '</a>',
    '<a href="' + esc_(naviga) + '">Avvia il navigatore fin qui</a>',
    '',
    '<b>Intervento:</b>',
    esc_(f.intervento).replace(/\n/g, '<br>'),
  ];
  if (f.note) righe.push('', '<b>Note:</b>', esc_(f.note).replace(/\n/g, '<br>'));
  if (f.tecnico) righe.push('', '<b>Assegnato a:</b> ' + esc_(f.tecnico));
  if (f.autore) righe.push('', '<i>Inserito da ' + esc_(f.autore) + '</i>');
  return righe.join('<br>');
}

function colore_(nome) {
  if (!nome) return '';
  const t = CONFIG.TECNICI.filter(function (x) { return x.nome.toLowerCase() === String(nome).toLowerCase(); })[0];
  return (t && t.colore && CalendarApp.EventColor[t.colore]) || '';
}

function toJson_(ev, c) {
  const id = ev.getId();
  const titolo = ev.getTitle();
  return {
    id: id,
    titolo: titolo,
    inizio: ev.getStartTime().toISOString(),
    fine: ev.getEndTime().toISOString(),
    giornata: ev.isAllDayEvent(),
    cliente: ev.getTag('cliente') || titolo.replace(/^✓\s*/, ''),
    telefono: ev.getTag('telefono') || '',
    indirizzo: ev.getTag('indirizzo') || ev.getLocation() || '',
    intervento: ev.getTag('intervento') || '',
    tecnico: ev.getTag('tecnico') || '',
    fatto: ev.getTag('stato') === 'fatto',
    app: ev.getTag('app') === APP_TAG,
    link: link_(id, c.getId()),
  };
}

/** Link diretto all'evento su Google Calendar. */
function link_(id, calId) {
  const eid = Utilities.base64Encode(String(id).replace(/@google\.com$/, '') + ' ' + calId).replace(/=+$/, '');
  return 'https://www.google.com/calendar/event?eid=' + eid;
}

function esc_(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
