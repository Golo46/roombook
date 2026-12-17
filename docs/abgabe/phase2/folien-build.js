const pptxgen = require('pptxgenjs');
const { applyTheme } = require('/root/.claude/skills/synced/d071887c-30a2-4840-979f-0093d5e6bd6a_fc0be758-350f-4d98-a087-35d76657ada5/pptx/scripts/apply_theme.js');

const THEME = { name: 'ExpenseFlow Bewertung', headFontFace: 'Cambria', bodyFontFace: 'Calibri',
  colors: { dk1: '1B2A33', lt1: 'FFFFFF', dk2: '0B4F6C', lt2: 'EEF3F5', accent1: '0B4F6C', accent2: 'F2A541',
            accent3: '2E8B57', accent4: 'C0392B', accent5: '5B7A8C', accent6: '9FB8C6', hlink: '0B4F6C', folHlink: '5B7A8C' } };
const HX = { teal: '0B4F6C', amber: 'F2A541', green: '2E8B57', red: 'C0392B', slate: '5B7A8C', light: 'EEF3F5', ink: '1B2A33', mist: '9FB8C6' };

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'Phase 2: Bewertung der Baseline ExpenseFlow';
pres.author = 'Gruppe RoomBook';
const C = pres.SchemeColor;

pres.defineSlideMaster({ title: 'TITEL', background: { color: C.text2 },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 2.2, w: 11.7, h: 1.6, fontSize: 44, bold: true, color: C.background1, valign: 'bottom', align: 'left' }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 4.0, w: 11.7, h: 1.6, fontSize: 20, color: C.background1, valign: 'top' }, text: '' } },
  ] });
pres.defineSlideMaster({ title: 'INHALT', background: { color: C.background1 },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.35, w: 12.1, h: 0.9, fontSize: 32, bold: true, color: C.text2, valign: 'middle', align: 'left' }, text: '' } },
    { text: { text: 'Programmierprojekt W4WI_302 · Gruppe RoomBook · Phase 2', options: { x: 0.6, y: 7.0, w: 8, h: 0.3, fontSize: 10, color: C.accent5 } } },
  ],
  slideNumber: { x: 12.2, y: 7.0, w: 0.6, h: 0.3, fontSize: 10, color: C.accent5 } });

const T = (s, text, o) => s.addText(text, Object.assign({ isTextBox: true, fontSize: 16, color: C.text1, valign: 'top', margin: 0 }, o));
function card(s, x, y, w, h, fill) { s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill || C.background2 }, line: { color: fill || C.background2 } }); }
function stat(s, x, y, w, big, label, color) {
  T(s, big, { x, y, w, h: 0.9, fontSize: 40, bold: true, color: color || C.text2, fontFace: 'Cambria' });
  T(s, label, { x, y: y + 0.95, w, h: 0.7, fontSize: 13, color: C.text1 });
}

// 1 Titel
pres.addSection({ title: 'Einstieg' });
let s = pres.addSlide({ masterName: 'TITEL', sectionTitle: 'Einstieg' });
s.addText('Bewertung der übernommenen Baseline ExpenseFlow', { placeholder: 'title' });
s.addText([{ text: 'Phase 2 · Programmierprojekt „Reengineering KI-generierter Software“', options: { breakLine: true } },
           { text: 'Robin Burkert · Luca Bader · Lucas Ringer · Fabian Groß', options: { fontSize: 16 } }], { placeholder: 'body' });
s.addNotes('Wir haben die KI-generierte Baseline der anderen Gruppe übernommen, nach ISO 25010/25023 bewertet und daraus den Schwachstellenkatalog für Phase 3 abgeleitet.');

// 2 Ausgangslage
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Einstieg' });
s.addText('Ausgangslage: eine fremde, KI-generierte Baseline', { placeholder: 'title' });
card(s, 0.6, 1.5, 6.1, 5.2);
T(s, 'Übernommen am 15.12.2026', { x: 0.9, y: 1.75, w: 5.5, h: 0.4, fontSize: 20, bold: true, color: C.text2 });
T(s, [
  { text: 'Tag expenseflow-baseline-v1.0.0, Commit 325e1a1 – geprüft', options: { bullet: true, breakLine: true } },
  { text: 'Generiert mit OpenAI Codex (Prompt-Protokoll nur zusammengefasst)', options: { bullet: true, breakLine: true } },
  { text: 'React + TypeScript · FastAPI auf Cloudflare Worker · Supabase/PostgreSQL', options: { bullet: true, breakLine: true } },
  { text: 'Start-Test lokal bestanden: Migrationen, SQL-Suite, 21 + 5 Tests, Build, API', options: { bullet: true, breakLine: true } },
  { text: 'Gemessen lokal statt in der Cloud – wiederholbar, ohne Kaltstarts', options: { bullet: true } },
], { x: 0.9, y: 2.35, w: 5.5, h: 4.1, fontSize: 16, paraSpaceAfter: 10 });
stat(s, 7.3, 1.6, 2.6, '2.826', 'Codezeilen (Python, TypeScript, SQL)');
stat(s, 10.2, 1.6, 2.6, '22 %', 'davon in SQL-Funktionen – die Fachlogik', HX.amber);
stat(s, 7.3, 3.6, 2.6, '33', 'Akzeptanzkriterien aus 9 User Stories');
stat(s, 10.2, 3.6, 2.6, '13', 'Module, 24 SQL-Funktionen');
T(s, 'Besonderheit: Die Regeln stecken fast vollständig in der Datenbank – deshalb messen wir SQL mit.', { x: 7.3, y: 5.7, w: 5.4, h: 0.9, fontSize: 15, italic: true, color: C.accent5 });

// 3 Bewertungsrahmen
pres.addSection({ title: 'Bewertungsrahmen' });
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Bewertungsrahmen' });
s.addText('Bewertungsrahmen: 4 Merkmale, 11 Maße', { placeholder: 'title' });
const M = [
  ['Funktionale Eignung', 'FCp-1-G Abdeckung\nFCr-1-G Korrektheit', 'Pflicht'],
  ['Wartbarkeit', 'MMo-1-G Kopplung\nMMo-2-S Komplexität\nMRe-2-S Codierregeln', 'Pflicht'],
  ['Sicherheit', 'SCo-1-G Zugriffskontrolle\nSAu-1-G Authentifizierung\nSAc-1-G Audit-Trail', 'Pflicht'],
  ['Leistungseffizienz', 'PTb-1-G mittl. Antwortzeit\nPTb-2-G Anteil < 1 s\nPTb-5-G Durchsatz', 'eigene Wahl: NFA-04'],
];
M.forEach(([h, b, tag], i) => {
  const x = 0.6 + i * 3.1;
  card(s, x, 1.6, 2.85, 3.9, i === 3 ? HX.teal : C.background2);
  const fg = i === 3 ? C.background1 : C.text2;
  T(s, h, { x: x + 0.25, y: 1.85, w: 2.4, h: 0.8, fontSize: 20, bold: true, color: fg, fontFace: 'Cambria' });
  T(s, b, { x: x + 0.25, y: 2.75, w: 2.4, h: 1.8, fontSize: 14, color: i === 3 ? C.background1 : C.text1, paraSpaceAfter: 4 });
  T(s, tag, { x: x + 0.25, y: 4.85, w: 2.4, h: 0.4, fontSize: 12, bold: true, color: i === 3 ? C.accent2 : C.accent5 });
});
T(s, 'Qualitätsmodell nach ISO/IEC 25010, Maße mit Formel X = A/B nach ISO/IEC 25023. Gefordert: ≥ 50 % werkzeuggestützt – erreicht: 100 %, weil wir auch die Abnahme automatisiert haben.',
  { x: 0.6, y: 5.85, w: 12.1, h: 0.9, fontSize: 15, color: C.text1 });

// 4 Messaufbau
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Bewertungsrahmen' });
s.addText('Messaufbau: ein Befehl, identisch vorher und nachher', { placeholder: 'title' });
const steps = [['static', 'lizard · eigenes SQL-Skript · Kopplung · Ruff · ESLint · jscpd · Bandit'], ['deps', 'OSV-Datenbank für PyPI + npm'],
  ['app', 'Supabase frisch aus Migrationen, 300 Konten, 10.000 Abrechnungen'], ['perf', 'k6: Übersichten + Statuswechsel, 5 Nutzer, 60 s'],
  ['ak', '33 Akzeptanzkriterien über die API'], ['zap', 'OWASP ZAP, passiver Scan']];
steps.forEach(([n, d], i) => {
  const x = 0.6 + i * 2.05;
  s.addShape(pres.shapes.OVAL, { x: x + 0.55, y: 1.6, w: 0.85, h: 0.85, fill: { color: i === 4 ? C.accent2 : C.text2 }, line: { color: i === 4 ? C.accent2 : C.text2 } });
  T(s, String(i + 1), { x: x + 0.55, y: 1.6, w: 0.85, h: 0.85, fontSize: 22, bold: true, color: C.background1, align: 'center', valign: 'middle' });
  T(s, n, { x, y: 2.6, w: 1.95, h: 0.4, fontSize: 18, bold: true, color: C.text2, align: 'center' });
  T(s, d, { x: x + 0.05, y: 3.05, w: 1.85, h: 1.5, fontSize: 13, align: 'center' });
});
card(s, 0.6, 4.85, 12.1, 1.85);
T(s, [
  { text: 'Feste Werkzeugversionen und Regelsätze im Repo · eingefrorene Paketversionen (Baseline hatte keine Lock-Dateien)', options: { bullet: true, breakLine: true } },
  { text: 'Prüfsumme über den Messaufbau in jeder Messung · Rauchtest und Gültigkeitskennzahl gegen „Müll messen“', options: { bullet: true, breakLine: true } },
  { text: 'Zwei Läufe → identische Werte; Ausnahme: die OSV-Datenbank wächst (Messdatum angegeben)', options: { bullet: true } },
], { x: 0.9, y: 5.05, w: 11.5, h: 1.5, fontSize: 15, paraSpaceAfter: 6 });

// 5 Ergebnisse Funktion & Sicherheit
pres.addSection({ title: 'Ergebnisse' });
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Ergebnisse' });
s.addText('Funktion und Sicherheit: alle Prüfungen bestanden', { placeholder: 'title' });
[['33 / 33', 'Akzeptanzkriterien erfüllt\nFCp-1-G = 1,0'], ['19 / 19', 'Rechenfälle korrekt (Pauschalen, Rundung, Fristen)\nFCr-1-G = 1,0'],
 ['20 / 20', 'unberechtigte Zugriffe abgewiesen\nSCo-1-G = 1,0'], ['27 / 27', 'Statuswechsel im Audit-Trail\nSAc-1-G = 1,0']].forEach(([b, l], i) => {
  const x = 0.6 + i * 3.1; card(s, x, 1.6, 2.85, 2.4);
  T(s, b, { x: x + 0.25, y: 1.8, w: 2.4, h: 0.9, fontSize: 38, bold: true, color: C.accent3, fontFace: 'Cambria' });
  T(s, l, { x: x + 0.25, y: 2.75, w: 2.4, h: 1.2, fontSize: 13 });
});
T(s, 'Sicherheit im Detail', { x: 0.6, y: 4.35, w: 6, h: 0.45, fontSize: 20, bold: true, color: C.text2 });
T(s, [
  { text: 'Login-Mechanismen 15/15: bcrypt, Sperre nach 5 Fehlversuchen für 15 min, Timeout 30 min, Initialpasswort', options: { bullet: true, breakLine: true } },
  { text: '259 Abhängigkeiten, 0 bekannte Schwachstellen · Bandit 0 Befunde', options: { bullet: true, breakLine: true } },
  { text: 'ZAP: 0 hoch, 0 mittel – aber fehlende Permissions-Policy und Cross-Origin-Header (B-006)', options: { bullet: true } },
], { x: 0.6, y: 4.9, w: 12.1, h: 1.8, fontSize: 15, paraSpaceAfter: 6 });

// 6 Wartbarkeit
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Ergebnisse' });
s.addText('Die Schwäche liegt in der Wartbarkeit', { placeholder: 'title' });
s.addChart(pres.charts.BAR, [{ name: 'Anteil Funktionen mit CCN ≤ 10', labels: ['Python', 'TypeScript', 'SQL'], values: [97.6, 96.1, 79.2] }], {
  x: 0.6, y: 1.5, w: 6.2, h: 4.4, barDir: 'bar', chartColors: [HX.teal, HX.teal, HX.amber], invertedColors: [HX.teal, HX.teal, HX.amber],
  showTitle: true, title: 'MMo-2-S: Anteil Funktionen mit Komplexität ≤ 10 (%)', titleFontSize: 13, titleColor: HX.ink, titleFontFace: '+mn-lt',
  showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 12, dataLabelColor: HX.ink, dataLabelFontFace: '+mn-lt', dataLabelFormatCode: '0.0',
  valAxisMinVal: 0, valAxisMaxVal: 100, valAxisHidden: true, valGridLine: { style: 'none' }, catAxisLabelColor: HX.ink, catAxisLabelFontSize: 13, catAxisLabelFontFace: '+mn-lt', showLegend: false });
card(s, 7.2, 1.5, 5.5, 4.4);
T(s, 'Komplexeste Funktionen', { x: 7.5, y: 1.7, w: 5, h: 0.45, fontSize: 18, bold: true, color: C.text2 });
const top = [['Workspace (React)', '48'], ['ClaimDetail (React)', '44'], ['ef_claims (SQL, 10 Aktionen)', '37'], ['Organization (React)', '34'], ['gateway.request (Python)', '31'], ['ef_admin (SQL, 10 Aktionen)', '26']];
top.forEach(([n, v], i) => { T(s, n, { x: 7.5, y: 2.3 + i * 0.55, w: 4, h: 0.45, fontSize: 15 }); T(s, v, { x: 11.6, y: 2.3 + i * 0.55, w: 0.8, h: 0.45, fontSize: 15, bold: true, color: C.accent4, align: 'right' }); });
T(s, 'Kopplung 0,92 und keine Zyklen · Codierregeln 0,77 (8 Ruff-Verstöße) · Duplikate 0,6 % · Testabdeckung Python 80 % / Zweige 63 %',
  { x: 0.6, y: 6.15, w: 12.1, h: 0.7, fontSize: 14, color: C.accent5 });

// 7 Leistung
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Ergebnisse' });
s.addText('NFA-04 lokal klar erfüllt: jede Antwort unter 250 ms', { placeholder: 'title' });
const ops = ['Eigene Liste', 'Postfach VG', 'Postfach BH', 'Auswertung', 'Einreichen', 'Genehmigen', 'Freigeben'];
s.addChart(pres.charts.BAR, [
  { name: 'Mittel (ms)', labels: ops, values: [32.9, 33.7, 35.3, 40.6, 50.2, 36.2, 35.5] },
  { name: 'Maximum (ms)', labels: ops, values: [201.0, 102.4, 220.4, 220.5, 204.0, 179.0, 211.9] } ], {
  x: 0.6, y: 1.5, w: 8.2, h: 5.0, barDir: 'col', barGrouping: 'clustered', chartColors: [HX.teal, HX.mist],
  showTitle: true, title: 'Antwortzeit je Vorgang, 300 Konten / 10.000 Abrechnungen (ms)', titleFontSize: 13, titleColor: HX.ink, titleFontFace: '+mn-lt',
  showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 10, dataLabelColor: HX.ink, dataLabelFontFace: '+mn-lt', dataLabelFormatCode: '0',
  valAxisMaxVal: 300, valAxisLabelColor: HX.slate, valAxisLabelFontFace: '+mn-lt', valGridLine: { color: 'DDE5EA', size: 0.5 }, catGridLine: { style: 'none' },
  catAxisLabelColor: HX.ink, catAxisLabelFontSize: 11, catAxisLabelFontFace: '+mn-lt', showLegend: true, legendPos: 'b', legendFontSize: 12, legendFontFace: '+mn-lt' });
stat(s, 9.3, 1.7, 3.4, '100 %', 'aller Antworten unter 1 s (PTb-2-G = 1,0)', HX.green);
stat(s, 9.3, 3.5, 3.4, '137 / s', 'Durchsatz bei 5 parallelen Nutzern');
T(s, 'Die Erstellergruppe misst in der Cloud Kaltstarts bis 1,3 s – ein Betriebs-, kein Codeproblem (B-011).', { x: 9.3, y: 5.3, w: 3.4, h: 1.3, fontSize: 14, italic: true, color: C.accent5 });

// 8 Architektur
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Ergebnisse' });
s.addText('Ist-Architektur: dünne Anwendung, dicke Datenbank', { placeholder: 'title' });
const box = (x, y, w, h, title, sub, fill, fg) => { card(s, x, y, w, h, fill); T(s, title, { x: x + 0.2, y: y + 0.15, w: w - 0.4, h: 0.45, fontSize: 17, bold: true, color: fg || C.text2 }); T(s, sub, { x: x + 0.2, y: y + 0.65, w: w - 0.4, h: h - 0.8, fontSize: 13, color: fg || C.text1 }); };
box(0.6, 1.6, 3.6, 2.4, 'React-SPA', '7 Module, 3 sehr große Komponenten (CCN 34–48)');
box(4.85, 1.6, 3.6, 2.4, 'FastAPI', '30 Routen, Validierung, Gateway reicht Bereich + Aktion als Text weiter');
box(9.1, 1.6, 3.6, 2.4, 'PostgreSQL-RPCs', 'ef_claims, ef_admin: je 10 Aktionen per if-Weiche – fast alle Fachregeln', HX.teal, C.background1);
[[4.2, 2.8], [8.45, 2.8]].forEach(([x, y]) => s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 0.08, y: y - 0.2, w: 0.5, h: 0.4, fill: { color: C.accent5 }, line: { color: C.accent5 } }));
T(s, 'Was das bedeutet', { x: 0.6, y: 4.4, w: 6, h: 0.45, fontSize: 20, bold: true, color: C.text2 });
T(s, [
  { text: 'Integrität ist stark: Constraints, Sperren, Transaktionen – die Logik ist korrekt', options: { bullet: true, breakLine: true } },
  { text: 'Aber: „God Functions“ in SQL, untypisierte Schnittstelle, Regeln teils doppelt in Python und SQL', options: { bullet: true, breakLine: true } },
  { text: 'Fachlogik nur mit laufender Datenbank testbar; Kopplungsmaße sehen die RPC-Abhängigkeit nicht', options: { bullet: true } },
], { x: 0.6, y: 4.95, w: 12.1, h: 1.8, fontSize: 15, paraSpaceAfter: 6 });

// 9 Schwachstellenkatalog
pres.addSection({ title: 'Ausblick' });
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Ausblick' });
s.addText('Schwachstellenkatalog: 11 Befunde als Issues', { placeholder: 'title' });
const hdr = ['Befund', 'Merkmal', 'Schwere', 'Aufwand'].map(t => ({ text: t, options: { bold: true, color: HX.teal, fill: { color: 'EEF3F5' } } }));
const rows = [
  ['B-001 SQL-Dispatcher ef_claims / ef_admin', 'Wartbarkeit', 'mittel', 'L'], ['B-002 Große React-Komponenten', 'Wartbarkeit', 'mittel', 'M'],
  ['B-003 gateway.request zu komplex', 'Wartbarkeit', 'niedrig', 'S'], ['B-004 Codierregeln (Ruff)', 'Wartbarkeit', 'niedrig', 'S'],
  ['B-005 Keine Lock-Dateien', 'Sicherheit', 'mittel', 'S'], ['B-006 Fehlende Sicherheitsheader', 'Sicherheit', 'niedrig', 'S'],
  ['B-007 Paralleler Statuswechsel: 404 statt 409', 'Korrektheit', 'mittel', 'S'], ['B-008 Fachlogik nur in der DB, untypisiert', 'Wartbarkeit', 'mittel', 'L'],
  ['B-009 Doppelte Regeln Python/SQL', 'Wartbarkeit', 'niedrig', 'M'], ['B-010 Lücken in der Testabdeckung', 'Testbarkeit', 'mittel', 'M'],
  ['B-011 Kaltstarts in der Cloud', 'Leistung', 'niedrig', 'M']];
s.addTable([hdr, ...rows], { x: 0.6, y: 1.45, w: 12.1, colW: [6.4, 2.4, 1.65, 1.65], fontSize: 13, fontFace: 'Calibri', color: HX.ink, rowH: 0.4,
  border: { type: 'solid', pt: 0.5, color: 'DDE5EA' } });
T(s, 'Schwere × Aufwand sind Vorschläge – Priorisierung durch den Product Owner. Beide Sicherheitsbefunde werden in Phase 3 auf jeden Fall behoben.',
  { x: 0.6, y: 6.5, w: 12.1, h: 0.35, fontSize: 12, color: C.accent5 });

// 10 Ausblick Phase 3
s = pres.addSlide({ masterName: 'INHALT', sectionTitle: 'Ausblick' });
s.addText('Phase 3: zerlegen statt neu schreiben', { placeholder: 'title' });
const pats = [['Command', 'je Anwendungsfall ein Command, je Operation eine SQL-Funktion', 'B-001, B-007, B-008'],
  ['Repository', 'typisierte Aufrufe statt Bereich + Aktion als Text', 'B-008'],
  ['Chain of Responsibility', 'Fehlerübersetzung im Gateway als Kette – bereits umgesetzt', 'B-003'],
  ['Container + Hooks', 'große React-Komponenten in testbare Bausteine', 'B-002, B-010']];
pats.forEach(([n, d, b], i) => {
  const x = 0.6 + (i % 2) * 4.0, y = 1.55 + Math.floor(i / 2) * 2.25; card(s, x, y, 3.75, 2.0);
  T(s, n, { x: x + 0.25, y: y + 0.2, w: 3.3, h: 0.45, fontSize: 18, bold: true, color: C.text2 });
  T(s, d, { x: x + 0.25, y: y + 0.7, w: 3.3, h: 0.85, fontSize: 13 });
  T(s, b, { x: x + 0.25, y: y + 1.55, w: 3.3, h: 0.35, fontSize: 12, bold: true, color: C.accent5 });
});
card(s, 8.85, 1.55, 3.85, 4.25, HX.teal);
T(s, 'Schon erledigt', { x: 9.1, y: 1.75, w: 3.4, h: 0.45, fontSize: 18, bold: true, color: C.accent2 });
T(s, [
  { text: 'B-005 Lock-Dateien + CI', options: { bullet: true, breakLine: true } },
  { text: 'B-006 Sicherheitsheader', options: { bullet: true, breakLine: true } },
  { text: 'B-003 Gateway zerlegt: CCN 31 → ≤ 10, 297 Fehlerfälle unverändert', options: { bullet: true, breakLine: true } },
  { text: 'B-004 Ruff ohne Verstoß', options: { bullet: true } },
], { x: 9.1, y: 2.3, w: 3.4, h: 3.3, fontSize: 14, color: C.background1, paraSpaceAfter: 8 });
T(s, 'Jede Maßnahme: eigener PR mit Befund, Abnahme 33/33 als Regressionstest, Nachweis mit demselben Messaufbau.',
  { x: 0.6, y: 6.1, w: 12.1, h: 0.6, fontSize: 15, italic: true, color: C.accent5 });

// 11 Abschluss
s = pres.addSlide({ masterName: 'TITEL', sectionTitle: 'Ausblick' });
s.addText('Korrekt, aber schwer zu ändern', { placeholder: 'title' });
s.addText([{ text: 'Funktion, Sicherheit und Leistung erfüllen die Spezifikation vollständig.', options: { breakLine: true } },
           { text: 'Phase 3 zielt auf Wartbarkeit: SQL-Komplexität 0,79 → ≥ 0,95, Codierregeln 0,77 → 1,0 – ohne Funktionsverlust.' }], { placeholder: 'body' });

(async () => { await pres.writeFile({ fileName: 'Phase2_Bewertung_ExpenseFlow.pptx' }); await applyTheme('Phase2_Bewertung_ExpenseFlow.pptx', THEME); console.log('ok'); })();
