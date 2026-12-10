// CSV export and import for unit inventory. An owner with a long list (a
// furnished apartment runs to a couple of hundred lines) keeps it in a
// spreadsheet: they download the inventory, edit it, and load it back —
// or load a list they made themselves.
//
// Header row: id, area_en, area_es, name_en, name_es, count,
// current_count, required, note_en, note_es — in any order, any
// capitalisation. Only one of the two name columns is needed (or `id`
// alone, to update items already there). `id` ties a row to an item of
// the apartment, so loading the exported file back updates those items
// instead of adding them again; a row without one is a new item.
// `count` is the expected count, `current_count` the count right now,
// `required` (yes / blank) the items to count at every checkout.

// RFC 4180-style parse: quoted fields, doubled quotes, commas and line
// breaks inside quotes, CRLF or LF, optional BOM. Returns every row of
// cells, blank ones included, so callers can number rows as a
// spreadsheet does.
export function parseCsv(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const isBlankRow = (cells) => !cells.some(c => String(c).trim() !== '');

const COLUMNS = {
  id: 'id',
  area_en: 'areaEn', area_es: 'areaEs',
  name_en: 'nameEn', name_es: 'nameEs',
  count: 'count', qty: 'count', quantity: 'count', cantidad: 'count', expected: 'count', esperado: 'count',
  current_count: 'currentCount', current: 'currentCount', conteo_actual: 'currentCount', actual: 'currentCount',
  note_en: 'noteEn', note_es: 'noteEs',
  required: 'countRequired', count_required: 'countRequired', obligatorio: 'countRequired',
  cada_salida: 'countRequired', every_checkout: 'countRequired',
};

// What counts as "yes" in the required column. Anything else, including
// a blank cell, means not required — the default.
const YES = /^(y|yes|s|si|sí|true|1|x|★)$/i;
const COUNT = /^\d{1,6}$/;

// Turns CSV text into rows ready for POST …/import. Returns
// { items, problems } where each problem is { row, code } with `row`
// counted the way a spreadsheet shows it (header = row 1). `code` is one
// of 'noHeader' | 'needName' | 'badCount' | 'duplicateId'.
//
// Only the columns the file has are set on each row: a column left out
// keeps what the item already has (a new item gets blanks, a count of 1
// and not required). `knownIds`, the ids of the apartment's items, tells
// an update (which may leave the name out) from a new item (which needs
// one); without it any row with an id passes as an update.
export function itemsFromCsv(text, knownIds) {
  const rows = parseCsv(text);
  // Leading blank lines aside, rows keep their position so a problem's
  // row number matches the spreadsheet; blank rows further down are
  // skipped without shifting the numbering.
  while (rows.length && isBlankRow(rows[0])) rows.shift();
  if (!rows.length) return { items: [], problems: [] };
  const header = rows[0].map(h => COLUMNS[String(h).trim().toLowerCase().replace(/\s+/g, '_')] || '');
  if (!header.includes('nameEn') && !header.includes('nameEs') && !header.includes('id')) {
    return { items: [], problems: [{ row: 1, code: 'noHeader' }] };
  }
  const known = knownIds ? new Set(knownIds) : null;
  const seen = new Set();
  const items = [];
  const problems = [];
  rows.slice(1).forEach((cells, idx) => {
    if (isBlankRow(cells)) return;
    const cell = {};
    header.forEach((field, c) => { if (field && !(field in cell)) cell[field] = String(cells[c] ?? '').trim(); });
    const rowNumber = idx + 2;
    const id = cell.id || '';
    const update = !!id && (!known || known.has(id));
    if (update && seen.has(id)) { problems.push({ row: rowNumber, code: 'duplicateId' }); return; }
    const named = !!(cell.nameEn || cell.nameEs);
    // An update may leave the name columns out (the names stay as they
    // are), but not blank them both.
    if (update ? ('nameEn' in cell && 'nameEs' in cell && !named) : !named) {
      problems.push({ row: rowNumber, code: 'needName' }); return;
    }
    if ((cell.count && !COUNT.test(cell.count)) || (cell.currentCount && !COUNT.test(cell.currentCount))) {
      problems.push({ row: rowNumber, code: 'badCount' }); return;
    }
    const item = {};
    if (id) item.id = id;
    for (const k of ['areaEn', 'areaEs', 'nameEn', 'nameEs', 'noteEn', 'noteEs']) {
      if (k in cell) item[k] = cell[k];
      else if (!update) item[k] = '';
    }
    if (cell.count) item.count = Number(cell.count);
    else if (!update) item.count = 1;
    if (cell.currentCount) item.currentCount = Number(cell.currentCount);
    if ('countRequired' in cell) item.countRequired = YES.test(cell.countRequired);
    else if (!update) item.countRequired = false;
    if (update) seen.add(id);
    items.push(item);
  });
  return { items, problems };
}

// ── Export ──────────────────────────────────────────────────────────
export const EXPORT_COLUMNS = ['id', 'area_en', 'area_es', 'name_en', 'name_es', 'count', 'current_count', 'required', 'note_en', 'note_es'];

const csvCell = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

// The apartment's items as CSV in the columns itemsFromCsv reads, so the
// file loads back as it is. Starts with a BOM so Excel opens accents
// right; CRLF line ends as RFC 4180 has them.
export function csvFromItems(items) {
  const lines = [EXPORT_COLUMNS.join(',')];
  for (const it of items || []) {
    lines.push([
      it.id, it.areaEn, it.areaEs, it.nameEn, it.nameEs,
      it.baselineCount, it.currentCount, it.countRequired ? 'yes' : '',
      it.noteEn, it.noteEs,
    ].map(csvCell).join(','));
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}

// What loading `rows` (from itemsFromCsv) would do to `items`, the
// apartment's items now: { added, updated, unchanged }. Mirrors the
// server: a row with one of the items' ids updates it when something
// differs; any other row is a new item.
export function importSummary(rows, items) {
  const byId = new Map((items || []).map(it => [it.id, it]));
  let added = 0, updated = 0, unchanged = 0;
  for (const r of rows || []) {
    const it = r.id && byId.get(r.id);
    if (!it) { added++; continue; }
    const differs = ['areaEn', 'areaEs', 'nameEn', 'nameEs', 'noteEn', 'noteEs'].some(k => k in r && (r[k] || '') !== (it[k] || ''))
      || (r.count !== undefined && r.count !== it.baselineCount)
      || (r.currentCount !== undefined && r.currentCount !== it.currentCount)
      || (r.countRequired !== undefined && r.countRequired !== !!it.countRequired);
    if (differs) updated++; else unchanged++;
  }
  return { added, updated, unchanged };
}
