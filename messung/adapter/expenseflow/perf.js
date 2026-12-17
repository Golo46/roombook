// Lasttest NFA-04 ExpenseFlow: "Übersichten und Statuswechsel antworten in unter einer Sekunde
// bei 300 Benutzern und 10.000 Abrechnungen". Datenbestand: seed.sql (300 Konten, 10.000 Abrechnungen).
// Gemessen werden nur Übersichten und Statuswechsel. Login ist Vorbereitung (eigener Tag, nicht bewertet).
// Für Vorher- und Nachher-Messung IDENTISCH lassen; nur API-Pfade anpassen, falls das Reengineering sie ändert
// (dann im Bericht dokumentieren).
import http from 'k6/http';
import { check } from 'k6';
import { Rate, Counter } from 'k6/metrics';

const BASE = __ENV.APP_URL;
const ORIGIN = __ENV.APP_ORIGIN;
const PW = __ENV.PERF_PASSWORD;
const LIMIT = Number(__ENV.NFA04_LIMIT_MS || 1000);

// Anteil Antworten <= Limit je Vorgang (ISO/IEC 25023 PTb-2-G, Angemessenheit der Antwortzeit)
const unterLimit = new Rate('unter_limit');
const fachlichAbgelehnt = new Counter('fachlich_abgelehnt');

const MESSUNG = ['eigene', 'eigene_entwuerfe', 'postfach_vg', 'postfach_bh', 'auswertung',
  'einreichen', 'genehmigen', 'freigeben'];
// Schwellwerte je Vorgang; die rate>=0-Einträge sorgen nur dafür, dass k6 die Teilmetriken exportiert
const thresholds = { 'fachlich_abgelehnt': ['count>=0'] };
for (const n of MESSUNG) {
  thresholds[`http_req_duration{name:${n}}`] = [`p(95)<${LIMIT}`];
  thresholds[`unter_limit{name:${n}}`] = ['rate>=0'];
  thresholds[`http_reqs{name:${n}}`] = ['count>=0'];
}

export const options = {
  vus: Number(__ENV.K6_VUS || 5),
  duration: __ENV.K6_DURATION || '60s',
  thresholds,
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

const H = { 'Content-Type': 'application/json', Origin: ORIGIN };

// 409 (Vorgang parallel schon bearbeitet) ist fachlich korrekt und zählt nicht als fehlgeschlagene Anfrage
http.setResponseCallback(http.expectedStatuses({ min: 200, max: 299 }, 409));

// je VU drei Sitzungen mit eigenem Cookie-Jar: Mitarbeitende/r, Vorgesetzte, Buchhaltung.
// Jars dürfen in k6 erst in der VU-Phase angelegt werden, nicht im Init-Kontext.
let jars = null;

function login(jar, email) {
  const r = http.post(`${BASE}/api/session`, JSON.stringify({ email, password: PW }),
    { headers: H, jar, tags: { name: 'login' } });
  check(r, { 'login 200': (x) => x.status === 200 });
}

function messen(res, name, ok) {
  unterLimit.add(res.timings.duration <= LIMIT, { name });
  check(res, { [`${name} ok`]: ok });
}

function liste(jar, name, query) {
  const r = http.get(`${BASE}/api/claims?${query}`, { headers: H, jar, tags: { name } });
  messen(r, name, (x) => x.status === 200);
  return r.status === 200 ? r.json() : [];
}

function wechsel(jar, name, items, status) {
  if (!items.length) return;
  const c = items[Math.floor(Math.random() * items.length)];
  const r = http.post(`${BASE}/api/claims/${c.id}/transitions`, JSON.stringify({ status }),
    { headers: H, jar, tags: { name } });
  // 409 = derselbe Vorgang wurde parallel schon bearbeitet (fachlich korrekt abgelehnt), zählt nicht als Fehler
  if (r.status === 409) fachlichAbgelehnt.add(1, { name });
  messen(r, name, (x) => x.status === 200 || x.status === 409);
}

function datum(tageZurueck) {
  const d = new Date(Date.now() - tageZurueck * 86400000);
  return d.toISOString().slice(0, 10);
}

export default function () {
  if (!jars) {
    jars = { ma: new http.CookieJar(), vg: new http.CookieJar(), bh: new http.CookieJar() };
    // Mitarbeitende bench-3 .. bench-299, je VU eine andere Person
    login(jars.ma, `${__ENV.PERF_EMPLOYEE_PREFIX}${3 + ((__VU - 1) % 297)}@example.test`);
    login(jars.vg, __ENV.PERF_MANAGER);
    login(jars.bh, __ENV.PERF_ACCOUNTING);
  }
  const off = Math.floor(Math.random() * 20) * 25;

  // Übersichten
  liste(jars.ma, 'eigene', 'limit=25');
  const vg = liste(jars.vg, 'postfach_vg', `inbox=true&status=submitted&limit=25&offset=${off}`);
  const bh = liste(jars.bh, 'postfach_bh', `inbox=true&status=approved&limit=25&offset=${off}`);
  const a = http.get(`${BASE}/api/reports/costs?since=${datum(90)}&until=${datum(0)}`,
    { headers: H, jar: jars.bh, tags: { name: 'auswertung' } });
  messen(a, 'auswertung', (x) => x.status === 200);

  // Statuswechsel
  const entwuerfe = liste(jars.ma, 'eigene_entwuerfe', 'status=draft&limit=25');
  wechsel(jars.ma, 'einreichen', entwuerfe, 'submitted');
  wechsel(jars.vg, 'genehmigen', vg, 'approved');
  wechsel(jars.bh, 'freigeben', bh, 'released');
}
