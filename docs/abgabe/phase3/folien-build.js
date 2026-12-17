// Abschlusspräsentation Phase 3 (Reengineering ExpenseFlow), KI-unterstützt: Claude.
// Datengetrieben: liest vorher + nachher-* (bzw. zwischen-3, solange die Nachher-Messung fehlt).
// Aufruf: node folien-build.js   (aus docs/abgabe/phase3)
const fs = require('fs');
const path = require('path');
const pptxgen = require('pptxgenjs');
const { applyTheme } = require(process.env.PPTX_SKILL + '/scripts/apply_theme.js');

const ROOT = path.resolve(__dirname, '../../..');
const load = (dir) => JSON.parse(fs.readFileSync(path.join(ROOT, dir, 'kennzahlen.json'), 'utf8'));
const before = load('docs/04-bewertungsbericht/messung-vorher');
const runs = (prefix) => [1, 2, 3].map((i) => `docs/05-reengineering/messungen/${prefix}-${i}`)
  .filter((d) => fs.existsSync(path.join(ROOT, d, 'kennzahlen.json')));
const afterDirs = runs('abschluss').length ? runs('abschluss') : runs('nachher');
const afterRuns = (afterDirs.length ? afterDirs : ['docs/05-reengineering/messungen/zwischen-3']).map(load);
const AFTER_LABEL = afterDirs.length ? `nachher (Median aus ${afterDirs.length} Läufen)` : 'zwischen-3 (Stand vor Nachher-Messung)';
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const after = new Proxy({}, { get: (_, key) => median(afterRuns.map((k) => k[key])) });
const ACTIONS = ['auswertung', 'eigene', 'eigene_entwuerfe', 'einreichen', 'freigeben', 'genehmigen', 'postfach_bh', 'postfach_vg'];
const meanMax = (k) => Math.max(...ACTIONS.map((a) => k[`nfa04_${a}_mittel_ms`]));
const de = (n, d = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });

const THEME = { name: 'ExpenseFlow Reengineering', headFontFace: 'Cambria', bodyFontFace: 'Calibri',
  colors: { dk1: '1B2A33', lt1: 'FFFFFF', dk2: '0B4F6C', lt2: 'EEF3F5', accent1: '0B4F6C', accent2: 'F2A541',
            accent3: '2E8B57', accent4: 'C0392B', accent5: '5B7A8C', accent6: '9FB8C6', hlink: '0B4F6C', folHlink: '5B7A8C' } };
const HX = { teal: '0B4F6C', amber: 'F2A541', green: '2E8B57', red: 'C0392B', slate: '5B7A8C', light: 'EEF3F5', ink: '1B2A33', line: 'DDE5EA' };

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'Phase 3: Reengineering ExpenseFlow';
pres.author = 'Gruppe RoomBook';
const C = pres.SchemeColor;

pres.defineSlideMaster({ title: 'TITEL', background: { color: C.text2 }, objects: [
  { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 2.0, w: 11.7, h: 1.8, fontSize: 44, bold: true, color: C.background1, valign: 'bottom', align: 'left' }, text: '' } },
  { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 4.0, w: 11.7, h: 1.8, fontSize: 20, color: C.background1, valign: 'top' }, text: '' } },
] });
pres.defineSlideMaster({ title: 'INHALT', background: { color: C.background1 }, objects: [
  { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.35, w: 12.1, h: 0.9, fontSize: 32, bold: true, color: C.text2, valign: 'middle', align: 'left' }, text: '' } },
  { text: { text: 'Programmierprojekt W4WI_302 · Gruppe RoomBook · Phase 3', options: { x: 0.6, y: 7.0, w: 8, h: 0.3, fontSize: 10, color: C.accent5 } } },
], slideNumber: { x: 12.2, y: 7.0, w: 0.6, h: 0.3, fontSize: 10, color: C.accent5 } });

const T = (s, text, o) => s.addText(text, Object.assign({ isTextBox: true, fontSize: 16, color: C.text1, valign: 'top', margin: 0 }, o));
const card = (s, x, y, w, h, fill) => s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill || C.background2 }, line: { color: fill || C.background2 } });
function stat(s, x, y, w, big, label, color, size) {
  T(s, big, { x, y, w, h: 0.9, fontSize: size || 40, bold: true, color: color || C.text2, fontFace: 'Cambria' });
  T(s, label, { x, y: y + 0.95, w, h: 0.7, fontSize: 13 });
}
function person(s, name) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 10.6, y: 0.5, w: 2.1, h: 0.55, rectRadius: 0.27, fill: { color: C.accent2 }, line: { color: C.accent2 } });
  T(s, name, { x: 10.6, y: 0.5, w: 2.1, h: 0.55, fontSize: 14, bold: true, align: 'center', valign: 'middle', color: C.text1 });
}
const bullets = (items) => items.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < items.length - 1 } }));
const code = (s, text, x, y, w, h) => { card(s, x, y, w, h, '1B2A33'); T(s, text, { x: x + 0.25, y: y + 0.2, w: w - 0.5, h: h - 0.4, fontSize: 12, fontFace: 'Courier New', color: C.background1 }); };
const hdr = (cells) => cells.map((t) => ({ text: t, options: { bold: true, color: 'FFFFFF', fill: { color: HX.teal } } }));
const table = (s, rows, o) => s.addTable(rows, Object.assign({ x: 0.6, w: 12.1, fontSize: 13, fontFace: 'Calibri', color: HX.ink, rowH: 0.36, valign: 'middle', border: { type: 'solid', pt: 0.5, color: HX.line } }, o));

// 1 Titel ----------------------------------------------------------------------------------------------------------
pres.addSection({ title: 'Einstieg' });
let s = pres.addSlide({ masterName: 'TITEL', sectionTitle: 'Einstieg' });
s.addText('Reengineering der KI-generierten Baseline ExpenseFlow', { placeholder: 'title' });
s.addText([{ text: 'Phase 3 · Programmierprojekt „Reengineering KI-generierter Software“', options: { breakLine: true } },
  { text: 'Robin Burkert · Luca Bader · Lucas Ringer · Fabian Groß', options: { fontSize: 16 } }], { placeholder: 'body' });
s.addNotes('Robin: Wir zeigen, was wir an der übernommenen Baseline geändert haben, wie wir nachweisen, dass sich das Verhalten nicht geändert hat, und was wir über KI-generierten Code gelernt haben.');

// 2 Kernaussage ----------------------------------------------------------------------------------------------------
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Einstieg' });
s.addText('Gleiches Verhalten, deutlich besser wartbar', { placeholder: 'title' });
stat(s, 0.6, 1.6, 2.8, `${after.ak_E}/33`, 'Akzeptanzkriterien erfüllt – vorher wie nachher', HX.green);
stat(s, 3.7, 1.6, 2.8, `${before.komplexitaet_gesamt_funktionen - Math.round(before.komplexitaet_gesamt_funktionen * before.komplexitaet_gesamt_anteil_ok_pct / 100)} → ${after.komplexitaet_gesamt_funktionen - Math.round(after.komplexitaet_gesamt_funktionen * after.komplexitaet_gesamt_anteil_ok_pct / 100)}`, 'Funktionen mit Komplexität über 10');
stat(s, 6.8, 1.6, 2.8, `${de(before.kopplung_mmo1_x, 2)} → ${de(after.kopplung_mmo1_x, 1)}`, 'Kopplung MMo-1-G (Module ohne Zyklus, Fan-out ≤ 5)', null, 36);
stat(s, 9.9, 1.6, 2.8, `${de(before.abdeckung_python_zweige_pct)} → ${de(after.abdeckung_python_zweige_pct)} %`, 'Testabdeckung Python (Zweige)', HX.amber);
card(s, 0.6, 3.9, 12.1, 2.7);
T(s, [{ text: '10 von 11 Befunden behoben, beide Sicherheitsbefunde zuerst', options: { bold: true, breakLine: true } },
  ...bullets(['Keine Neuentwicklung: Fachlogik bleibt in der Datenbank, wird zerlegt statt umgeschrieben',
    'Drei Design Patterns umgesetzt: Command, Repository, Chain of Responsibility (+ Hooks im Frontend)',
    'Ein echter Fehler behoben: parallele Genehmigungen liefern 409 statt 404',
    'Jede Änderung als Pull Request auf einen Befund, gemergt erst nach grüner Messung'])],
  { x: 0.9, y: 4.15, w: 11.5, h: 2.3, fontSize: 17, paraSpaceAfter: 6 });
s.addNotes('Robin: Die Kernaussage aus Phase 2 war: funktional korrekt, aber schwer zu ändern. Genau daran haben wir gearbeitet – und können zeigen, dass das Verhalten gleich geblieben ist.');

// 3 Strategie -----------------------------------------------------------------------------------------------------
pres.addSection({ title: 'Reengineering' });
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Reengineering' });
s.addText('Strategie: zerlegen statt neu schreiben', { placeholder: 'title' });
card(s, 0.6, 1.5, 5.8, 5.2);
T(s, 'Ist-Architektur (Baseline)', { x: 0.9, y: 1.7, w: 5.2, h: 0.4, fontSize: 20, bold: true, color: C.text2 });
T(s, bullets(['3 React-Komponenten mit CCN 34–48', 'Routen rufen rpc("claims", "create", …) mit Textnamen', 'Gateway: eine Methode für alle Fehler (CCN 31)',
  'SQL: ef_claims / ef_admin mit je 10 Aktionen über if p_action = … (CCN 37 / 26)', 'Regeln doppelt in Python und SQL']),
  { x: 0.9, y: 2.3, w: 5.2, h: 4.2, fontSize: 15, paraSpaceAfter: 8 });
card(s, 6.9, 1.5, 5.8, 5.2, 'E6F2EC');
T(s, 'Zielarchitektur (beschlossen E-014)', { x: 7.2, y: 1.7, w: 5.2, h: 0.4, fontSize: 20, bold: true, color: HX.green });
T(s, bullets(['Hooks + Darstellungsbausteine, 20 Module', 'Commands für Anwendungsfälle, Repository mit typisierten Methoden', 'Fehlerübersetzung als Kette',
  'Eine SQL-Funktion je Operation, Regeln und Sperren unverändert', 'Grenzwerte an einer Stelle + Gleichlauf-Test']),
  { x: 7.2, y: 2.3, w: 5.2, h: 4.2, fontSize: 15, paraSpaceAfter: 8 });
s.addNotes('Luca: Warum bleibt die Logik in der Datenbank? Sie ist dort korrekt und sicher bei parallelen Zugriffen. Ein Umzug wäre eine Neuentwicklung gewesen. Wir ändern nur die Form, nicht die Regeln.');

// 4 Maßnahmen ----------------------------------------------------------------------------------------------------
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Reengineering' });
s.addText('Jeder Befund hat seine Maßnahme', { placeholder: 'title' });
table(s, [hdr(['Befund', 'Maßnahme', 'Nachweis', 'Pattern']),
  ['#44 Lock-Dateien · #45 Header', 'Versionen fixiert, Sicherheitsheader', 'Commits 0f01ea1, 2be6c03', '–'],
  ['#46 B-007 404 statt 409', 'zuständige Person erhält 409', 'PR #52, Paralleltest', '–'],
  ['#40 B-001 SQL-Dispatcher', 'eine Funktion je Operation', 'PR #52, #53', 'Command'],
  ['#47 B-008 Schnittstelle', 'Repositories + Commands', 'PR #54', 'Repository, Command'],
  ['#41 B-002 React-Komponenten', 'Hooks + Darstellung, typisierte Endpunkte', 'PR #55, #57', 'Container/Hooks'],
  ['#42 B-003 · #43 B-004', 'Gateway, API-Client, Ruff + ESLint', '035870a, PR #55–#58', 'Chain of Responsibility'],
  ['#48 B-009 · #49 B-010', 'Regeln an einer Stelle, Tests', 'PR #54–#56', '–'],
  ['#50 B-011 Cloud-Kaltstarts', 'Betriebsthema, im Bericht', '–', '–']],
{ y: 1.45, colW: [3.4, 3.6, 2.9, 2.2] });
T(s, 'Reihenfolge nach Schwere × Aufwand (E-012): Sicherheit zuerst, dann größter Wartbarkeitshebel.', { x: 0.6, y: 6.45, w: 12.1, h: 0.35, fontSize: 12, color: C.accent5 });
s.addNotes('Robin/Luca: Jede Zeile ist ein GitHub-Issue und ein Pull Request – damit ist jede Änderung rückverfolgbar.');

// 5 Command (SQL) -------------------------------------------------------------------------------------------------
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Reengineering' });
s.addText('Command: eine Funktion je Operation', { placeholder: 'title' }); person(s, 'Luca');
T(s, 'Vorher – ein Dispatcher, CCN 37', { x: 0.6, y: 1.45, w: 5.9, h: 0.4, fontSize: 16, bold: true, color: HX.red });
code(s, "create function public.ef_claims(\n  p_action text, p_token text, p_data jsonb)\n…\nif p_action = 'list' then …\nif p_action = 'create' then …\nif p_action = 'transition' then\n  if … elsif … elsif … end if;\n…  (10 Aktionen, 20+ Variablen)", 0.6, 1.9, 5.9, 3.4);
T(s, 'Nachher – höchste CCN 8', { x: 6.8, y: 1.45, w: 5.9, h: 0.4, fontSize: 16, bold: true, color: HX.green });
code(s, 'ef_claim_list(p_token, p_data)\nef_claim_create(p_token, p_data)\nef_claim_transition(p_token, p_data)\n  → claim_for_change()   -- Sperre, Recht\n  → submission_allowances()\n  → assert_may_decide()\n…  10 Funktionen + 8 Hilfsfunktionen', 6.8, 1.9, 5.9, 3.4);
stat(s, 0.6, 5.55, 3.8, `${de(before.komplexitaet_sql_anteil_ok_pct, 1)} → ${de(after.komplexitaet_sql_anteil_ok_pct, 1)} %`, 'SQL-Funktionen mit CCN ≤ 10');
stat(s, 4.7, 5.55, 3.8, `${before.komplexitaet_sql_ccn_max} → ${after.komplexitaet_sql_ccn_max}`, 'höchste SQL-Komplexität (verbleibend: Anmeldung, bewusst)');
T(s, 'Neue Migration, alte bleiben als Historie. Regeln, Sperren und Meldungstexte unverändert.', { x: 8.8, y: 5.6, w: 3.9, h: 1.2, fontSize: 14, italic: true, color: C.accent5 });
s.addNotes('Luca: Jede Aktion ist jetzt eine eigene Funktion. Gemeinsame Schritte wie „Abrechnung sperren und Recht prüfen“ stehen in kleinen Hilfsfunktionen. Wer „Beleg löschen“ ändert, fasst „Genehmigen“ nicht mehr an.');

// 6 Repository + CoR ---------------------------------------------------------------------------------------------
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Reengineering' });
s.addText('Repository und Chain of Responsibility', { placeholder: 'title' }); person(s, 'Luca');
card(s, 0.6, 1.5, 5.9, 5.2);
T(s, 'Repository + Command', { x: 0.9, y: 1.7, w: 5.3, h: 0.4, fontSize: 20, bold: true, color: C.text2 });
code(s, 'repo = ClaimRepository(gateway, token)\nawait repo.transition(claim_id, revision,\n                      Transition(...))\n\nawait SaveReceipt(repo, storage, claim_id,\n                  metadata, upload).execute()', 0.9, 2.25, 5.3, 2.3);
T(s, bullets(['typisierte Methode statt Textname + Dictionary', 'Commands ohne Datenbank testbar (Fake-Gateway)', 'REST-API unverändert: OpenAPI byte-gleich']), { x: 0.9, y: 4.75, w: 5.3, h: 1.8, fontSize: 15, paraSpaceAfter: 6 });
card(s, 6.8, 1.5, 5.9, 5.2);
T(s, 'Chain of Responsibility', { x: 7.1, y: 1.7, w: 5.3, h: 0.4, fontSize: 20, bold: true, color: C.text2 });
const chain = ['fachlicher Fehler (409|…)', 'Datenbankregel verletzt', 'Dateiablage', 'sonst: 502'];
chain.forEach((t, i) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 7.1, y: 2.3 + i * 0.75, w: 5.3, h: 0.55, rectRadius: 0.1, fill: { color: i === 3 ? HX.slate : HX.teal }, line: { color: HX.teal } });
  T(s, t, { x: 7.3, y: 2.3 + i * 0.75, w: 5.0, h: 0.55, fontSize: 15, color: C.background1, valign: 'middle' });
});
T(s, `gateway.request: CCN 31 → ≤ 10. Verhalten alt/neu in 319 Fällen gleich.`, { x: 7.1, y: 5.4, w: 5.3, h: 1.1, fontSize: 15 });
s.addNotes('Luca: Repository heißt: wie komme ich an die Daten. Command heißt: was passiert in einem Anwendungsfall. Die Kette fragt jeden Übersetzer nacheinander, ob er für den Fehler zuständig ist.');

// 7 B-007 ----------------------------------------------------------------------------------------------------------
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Reengineering' });
s.addText('Gefundener Fehler: parallele Genehmigung', { placeholder: 'title' }); person(s, 'Luca');
const steps = [['Tab A', 'sperrt die Zeile, genehmigt'], ['Tab B', 'wartet auf die Sperre'], ['Tab B', 'liest Status „genehmigt“'], ['Baseline', 'Leseregel greift → 404 „nicht gefunden“']];
steps.forEach(([w, t], i) => {
  card(s, 0.6 + i * 3.05, 1.6, 2.8, 2.0, i === 3 ? 'F8E1DE' : null);
  T(s, w, { x: 0.8 + i * 3.05, y: 1.8, w: 2.4, h: 0.4, fontSize: 18, bold: true, color: i === 3 ? HX.red : C.text2 });
  T(s, t, { x: 0.8 + i * 3.05, y: 2.3, w: 2.4, h: 1.2, fontSize: 15 });
});
card(s, 0.6, 3.95, 12.1, 1.3, 'E6F2EC');
T(s, 'Jetzt: Wer zuständig war, erhält 409 „wurde inzwischen bereits bearbeitet“. Fremde weiterhin 404 – es wird nichts verraten.', { x: 0.9, y: 4.15, w: 11.5, h: 0.9, fontSize: 17, color: C.text1 });
stat(s, 0.6, 5.45, 4.0, `${de(before.nfa04_fehlerquote_pct, 2)} → ${de(after.nfa04_fehlerquote_pct, 2)} %`, 'Fehlerquote im Lasttest', HX.green);
T(s, 'Nachweis: tests/parallel_transition.sh – zwei echte Datenbank-Sitzungen gleichzeitig. Baseline 200 + 404, nachher 200 + 409.', { x: 5.0, y: 5.55, w: 7.7, h: 1.2, fontSize: 15 });
s.addNotes('Luca: Diesen Fehler hat erst unser Lasttest sichtbar gemacht. 404 war fachlich falsch – die Abrechnung existiert ja. 409 sagt: Konflikt mit dem aktuellen Stand, bitte neu laden.');

// 8 Frontend -------------------------------------------------------------------------------------------------------
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Reengineering' });
s.addText('Oberfläche: Hooks und Darstellungsbausteine', { placeholder: 'title' }); person(s, 'Lucas');
table(s, [hdr(['Vorher', 'CCN', 'Nachher']),
  ['Workspace', '48', 'workspace.tsx + workspaceHooks, workspaceRules, layout, pages, claimPages'],
  ['ClaimDetail', '44', 'claimDetail.tsx (4 Abschnitte) + claimRules, tripForm, receiptForm'],
  ['Organization', '34', 'organization.tsx (Hooks) + adminForms.tsx'],
  ['App', '–', 'main.tsx (10 Zeilen) + appSession, account']],
{ y: 1.45, w: 7.6, colW: [1.6, 0.8, 5.2], fontSize: 13 });
stat(s, 8.7, 1.5, 4.0, `${before.komplexitaet_typescript_ccn_max} → ${after.komplexitaet_typescript_ccn_max}`, 'höchste Komplexität einer TypeScript-Funktion');
stat(s, 8.7, 3.3, 4.0, `${de(before.komplexitaet_typescript_anteil_ok_pct, 1)} → ${de(after.komplexitaet_typescript_anteil_ok_pct, 1)} %`, 'TypeScript-Funktionen mit CCN ≤ 10');
card(s, 0.6, 4.0, 7.6, 2.6);
T(s, bullets(['Hooks laden und merken sich Dinge (useClaimRows, useWorkspaceRoute …)', 'Darstellungskomponenten zeichnen nur, Container setzen zusammen',
  'endpoints.ts: typisierte Funktion je API-Endpunkt (wie Repository im Backend)', 'Gleiche HTML-Struktur → 32 Browser-Tests grün, neue auch gegen die Baseline']), { x: 0.9, y: 4.2, w: 7.1, h: 2.3, fontSize: 15, paraSpaceAfter: 6 });
T(s, `Module: ${before.kopplung_module} → ${after.kopplung_module}, alle mit Fan-out ≤ 5 und ohne Zyklus`, { x: 8.7, y: 5.3, w: 4.0, h: 1.0, fontSize: 15, italic: true, color: C.accent5 });
s.addNotes('Lucas: Vorher hat eine Komponente Laden, Zustand, Browser-Verlauf und Darstellung gemischt. Jetzt hat jeder Baustein eine Aufgabe. Für die Nutzerinnen hat sich nichts geändert.');

// 9 Tests --------------------------------------------------------------------------------------------------------
pres.addSection({ title: 'Nachweis' });
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Nachweis' });
s.addText('Nachweis: Verhalten unverändert', { placeholder: 'title' }); person(s, 'Fabian');
const pyr = [['33 Akzeptanzkriterien über die API', 4.6], ['32 Browser-Tests, Desktop + Tablet', 6.4], ['Datenbank: SQL-Suite, Upgrade, Paralleltest', 8.2], [`Unit: ${after.tests_python_anzahl} Python + ${after.tests_frontend_anzahl} Frontend`, 10.0]];
pyr.forEach(([t, w], i) => {
  const x = 0.6 + (10.0 - w) / 2;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.5 + i * 0.9, w, h: 0.75, rectRadius: 0.1, fill: { color: [HX.teal, '1C6E8C', HX.slate, '7F9AA9'][i] }, line: { color: HX.teal } });
  T(s, t, { x, y: 1.5 + i * 0.9, w, h: 0.75, fontSize: 16, bold: true, color: C.background1, align: 'center', valign: 'middle' });
});
stat(s, 0.6, 5.3, 3.8, `${before.tests_python_anzahl} → ${after.tests_python_anzahl}`, 'Python-Tests');
stat(s, 4.7, 5.3, 3.8, `${de(before.abdeckung_python_zeilen_pct)} → ${de(after.abdeckung_python_zeilen_pct)} %`, 'Python-Abdeckung (Zeilen)');
T(s, 'Charakterisierungstests: neue Tests zuerst gegen die Baseline grün, dann umbauen (Feathers 2004).', { x: 8.8, y: 5.35, w: 3.9, h: 1.4, fontSize: 14, italic: true, color: C.accent5 });
T(s, 'Gleichlauf-Test: Python-Grenzwerte = SQL-Constraints', { x: 10.8, y: 1.6, w: 1.9, h: 2.4, fontSize: 13, color: C.accent5 });
s.addNotes('Fabian: Beim Reengineering darf sich das Verhalten nicht ändern. Darum laufen dieselben Tests vor und nach jeder Änderung – ganz oben die 33 Akzeptanzkriterien der Spezifikation.');

// 10 Vorher/Nachher --------------------------------------------------------------------------------------------------
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Nachweis' });
s.addText('Vorher-Nachher: die elf Maße', { placeholder: 'title' }); person(s, 'Robin');
const f3 = (x) => de(x, 3);
const rows = [
  ['Funktionale Eignung', 'FCp-1-G · FCr-1-G', '≥ 0,95 · 1,0', `${f3(before.iso_fcp_1_g_x)} · ${f3(before.iso_fcr_1_g_x)}`, `${f3(after.iso_fcp_1_g_x)} · ${f3(after.iso_fcr_1_g_x)}`],
  ['Sicherheit', 'SCo-1-G · SAu-1-G · SAc-1-G', '1,0', `${f3(before.iso_sco_1_g_x)} · ${f3(before.iso_sau_1_g_x)} · ${f3(before.iso_sac_1_g_x)}`, `${f3(after.iso_sco_1_g_x)} · ${f3(after.iso_sau_1_g_x)} · ${f3(after.iso_sac_1_g_x)}`],
  ['Wartbarkeit', 'MMo-1-G Kopplung', '≥ 0,9', f3(before.kopplung_mmo1_x), f3(after.kopplung_mmo1_x)],
  ['Wartbarkeit', 'MMo-2-S Komplexität', '≥ 0,95, keine > 20', `${f3(before.komplexitaet_gesamt_anteil_ok_pct / 100)} (max 48)`, `${f3(after.komplexitaet_gesamt_anteil_ok_pct / 100)} (max ${Math.max(after.komplexitaet_sql_ccn_max, after.komplexitaet_python_ccn_max, after.komplexitaet_typescript_ccn_max)})`],
  ['Wartbarkeit', 'MRe-2-S Codierregeln', '≥ 0,9', f3(before.regeln_module_ohne_verstoss_pct / 100), f3(after.regeln_module_ohne_verstoss_pct / 100)],
  ['Leistung', 'PTb-1 mittl. Antwortzeit (ms)', '< 500', de(meanMax(before), 1), de(median(afterRuns.map(meanMax)), 1)],
  ['Leistung', 'PTb-2 Anteil < 1 s', '100 %', `${de(before.nfa04_unter_limit_gesamt_pct)} %`, `${de(after.nfa04_unter_limit_gesamt_pct)} %`],
  ['Leistung', 'PTb-5 Durchsatz (Anfr./s)', 'dokumentieren', de(before.nfa04_durchsatz_req_s, 1), de(after.nfa04_durchsatz_req_s, 1)],
];
table(s, [hdr(['Merkmal', 'Maß', 'Ziel', 'vorher', 'nachher']), ...rows], { y: 1.45, colW: [2.1, 3.6, 2.2, 2.1, 2.1], fontSize: 13 });
T(s, `Nachher: ${AFTER_LABEL}. Gleicher Messaufbau, gleicher Rechner.`, { x: 0.6, y: 5.0, w: 12.1, h: 0.35, fontSize: 12, color: C.accent5 });
card(s, 0.6, 5.5, 12.1, 1.2, 'FDF1DC');
const tp = afterRuns.map((k) => k.nfa04_durchsatz_req_s);
T(s, `Leistung schwankt: Baseline zweimal gemessen 137,5 und 194,1 Anfragen/s (gleicher Code), Nachher-Läufe ${de(Math.min(...tp))} bis ${de(Math.max(...tp))}. Darum kein Leistungsvergleich – entscheidend ist: jede Antwort < 1 s (E-015).`, { x: 0.9, y: 5.65, w: 11.5, h: 0.95, fontSize: 15 });
s.addNotes('Robin: Funktion und Sicherheit bleiben bei 1,0 – das ist der Nachweis, dass wir nichts kaputt gemacht haben. Die Wartbarkeitsmaße haben sich verbessert. Leistungswerte vergleichen wir vorsichtig, weil schon die Baseline zwischen zwei Läufen um 41 % schwankt.');

// 11 Reflexion KI-Code ----------------------------------------------------------------------------------------------
pres.addSection({ title: 'Reflexion' });
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Reflexion' });
s.addText('Was KI-generierter Code gut und schlecht kann', { placeholder: 'title' }); person(s, 'Robin');
card(s, 0.6, 1.5, 5.9, 5.0, 'E6F2EC');
T(s, 'Stärken', { x: 0.9, y: 1.7, w: 5.3, h: 0.4, fontSize: 20, bold: true, color: HX.green });
T(s, bullets(['fachlich vollständig: 33/33 AK, alle Rechenfälle richtig', 'Sicherheit solide: bcrypt, HttpOnly-Sitzung, Origin-Prüfung, keine bekannten Schwachstellen',
  'parallelsicher in der Datenbank (Sperren, Constraints)', 'Sommerzeit sauber behandelt', 'schnell: alle Antworten weit unter 1 s']), { x: 0.9, y: 2.3, w: 5.3, h: 4.0, fontSize: 15, paraSpaceAfter: 8 });
card(s, 6.8, 1.5, 5.9, 5.0, 'F8E1DE');
T(s, 'Schwächen', { x: 7.1, y: 1.7, w: 5.3, h: 0.4, fontSize: 20, bold: true, color: HX.red });
T(s, bullets(['„God Functions“: CCN bis 48', 'untypisierte Schnittstellen (Textnamen)', 'Regeln doppelt in Python und SQL', 'Grenzfall bei Nebenläufigkeit (404)',
  'Projekthygiene: Lock-Dateien, Header', 'wenige Unit-Tests, KI-Protokoll nur zusammengefasst']), { x: 7.1, y: 2.3, w: 5.3, h: 4.0, fontSize: 15, paraSpaceAfter: 8 });
T(s, 'KI liefert schnell korrekten, aber monolithischen Code – die Lücke liegt in der Wartbarkeit, nicht in der Funktion.', { x: 0.6, y: 6.55, w: 12.1, h: 0.4, fontSize: 14, italic: true, color: C.text2 });
s.addNotes('Robin: Die Aufgabenstellung verlangt Schwächen und Nicht-Schwächen. Die Funktion war nicht das Problem – die Struktur war es.');

// 12 Eigene KI-Nutzung + Lessons learned ------------------------------------------------------------------------------
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Reflexion' });
s.addText('Eigene KI-Nutzung und Lessons Learned', { placeholder: 'title' });
const lessons = [['Messung zuerst', 'Ohne wiederholbare Messung wäre „Verhalten unverändert“ nicht belegbar gewesen.'],
  ['Menschen entscheiden', 'Rahmen, Priorisierung, Zielarchitektur hat die Gruppe beschlossen (E-008 – E-016).'],
  ['Fehler sichtbar machen', 'Die Messung fand auch Fehler der KI-Arbeit: Lauf auf falschem Stand, Werkzeug zählte gelöschte Funktionen.'],
  ['Kleine Schritte', 'Ein PR je Befund, Merge erst nach grüner Messung – prüfbar und rückverfolgbar.'],
  ['Erst beschließen', 'Die Umsetzung begann vor dem formalen Beschluss (E-017). Künftig vorher.'],
  ['Offenlegen', 'Jede KI-Nutzung protokolliert, jede Person erklärt ihren Code.']];
lessons.forEach(([h, t], i) => {
  const x = 0.6 + (i % 3) * 4.1, y = 1.5 + Math.floor(i / 3) * 2.6;
  card(s, x, y, 3.8, 2.3);
  T(s, h, { x: x + 0.25, y: y + 0.2, w: 3.3, h: 0.45, fontSize: 18, bold: true, color: C.text2 });
  T(s, t, { x: x + 0.25, y: y + 0.75, w: 3.3, h: 1.4, fontSize: 14 });
});
s.addNotes('Robin: KI hat uns beim Messaufbau und beim Umbau enorm Zeit gespart. Aber die Entscheidungen und die Kontrolle durch Messung blieben bei uns – und die Messung hat auch Fehler gefunden.');

// 13 Organisation ---------------------------------------------------------------------------------------------------
pres.addSection({ title: 'Abschluss' });
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Abschluss' });
s.addText('Projektorganisation und Zuständigkeiten', { placeholder: 'title' });
const team = [['Robin Burkert', 'Teamsprecher', 'PM-Doku, Bewertungsrahmen und -bericht, Abschlussbewertung'],
  ['Luca Bader', 'Entwicklung Backend', 'SQL-Zerlegung, B-007, Repository/Command, Messaufbau'],
  ['Lucas Ringer', 'Entwicklung Frontend', 'React-Zerlegung, API-Client'],
  ['Fabian Groß', 'Product Owner, QA', 'Priorisierung, Abnahme, Tests, technische und Benutzerdoku']];
team.forEach(([n, r, t], i) => {
  const x = 0.6 + i * 3.075;
  card(s, x, 1.5, 2.85, 3.4);
  s.addShape(pres.shapes.OVAL, { x: x + 0.95, y: 1.75, w: 0.95, h: 0.95, fill: { color: C.accent1 }, line: { color: C.accent1 } });
  T(s, n.split(' ').map((p) => p[0]).join(''), { x: x + 0.95, y: 1.75, w: 0.95, h: 0.95, fontSize: 22, bold: true, align: 'center', valign: 'middle', color: C.background1 });
  T(s, n, { x: x + 0.2, y: 2.9, w: 2.45, h: 0.4, fontSize: 17, bold: true, align: 'center' });
  T(s, r, { x: x + 0.2, y: 3.3, w: 2.45, h: 0.35, fontSize: 13, align: 'center', color: C.accent5 });
  T(s, t, { x: x + 0.2, y: 3.75, w: 2.45, h: 1.1, fontSize: 13, align: 'center' });
});
T(s, bullets(['Scrum angepasst: Sprints, Issues mit Label „befund“, Milestones', 'Entscheidungslog E-001 – E-017, Meetings protokolliert',
  'Nach dem Ausscheiden eines Mitglieds Aufgaben umverteilt (E-013)']), { x: 0.6, y: 5.2, w: 12.1, h: 1.5, fontSize: 15, paraSpaceAfter: 6 });
s.addNotes('Robin: Die Rahmenbedingungen verlangen, dass wir zeigen, wer wofür verantwortlich war.');

// 14 Live-Demo --------------------------------------------------------------------------------------------------------
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Abschluss' });
s.addText('Live-Demo', { placeholder: 'title' });
const demo = [['1', 'Mitarbeiterin', 'Reise anlegen, Beleg hochladen, einreichen'], ['2', 'Vorgesetzter', 'zwei Tabs: Genehmigen in beiden → einmal 200, einmal 409'],
  ['3', 'Buchhaltung', 'freigeben, Auswertung als CSV'], ['4', 'Code', 'ef_claim_transition und claim_for_change, Workspace vorher/nachher'], ['5', 'Messung', 'zusammenfassung.md vorher und nachher']];
demo.forEach(([n, w, t], i) => {
  s.addShape(pres.shapes.OVAL, { x: 0.6, y: 1.55 + i * 1.05, w: 0.7, h: 0.7, fill: { color: C.accent2 }, line: { color: C.accent2 } });
  T(s, n, { x: 0.6, y: 1.55 + i * 1.05, w: 0.7, h: 0.7, fontSize: 20, bold: true, align: 'center', valign: 'middle' });
  T(s, w, { x: 1.6, y: 1.6 + i * 1.05, w: 2.8, h: 0.6, fontSize: 18, bold: true, color: C.text2, valign: 'middle' });
  T(s, t, { x: 4.4, y: 1.6 + i * 1.05, w: 8.3, h: 0.6, fontSize: 16, valign: 'middle' });
});
s.addNotes('Demo lokal (E-008): supabase start, API, npm run dev. Zugänge aus dem Testdatensatz. Für Schritt 2 zwei Browserfenster mit demselben Vorgesetzten vorbereiten.');

// 15 Fazit ---------------------------------------------------------------------------------------------------------
s = pres.addSlide({ masterName: 'TITEL', sectionTitle: 'Abschluss' });
s.addText('Gleiches Verhalten, bessere Struktur – nachgewiesen', { placeholder: 'title' });
s.addText([{ text: '10 von 11 Befunden behoben · 3 Patterns · 33/33 AK vorher und nachher', options: { breakLine: true } },
  { text: 'Fragen?', options: { fontSize: 24, bold: true } }], { placeholder: 'body' });
s.addNotes('Robin: Zusammenfassung und Übergang zu den Fragen.');

(async () => {
  const file = 'Phase3_Reengineering_ExpenseFlow.pptx';
  await pres.writeFile({ fileName: path.join(__dirname, file) });
  await applyTheme(path.join(__dirname, file), THEME);
  console.log('ok', AFTER_LABEL);
})();
