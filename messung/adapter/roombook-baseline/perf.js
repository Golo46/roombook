// Lasttest NFA-04: "Suche und Buchung antworten in unter einer Sekunde bei 50 Räumen und 10.000 Buchungen".
// Adapter für die RoomBook-Baseline: API-Pfade und Request-Formate sind baseline-spezifisch.
import http from 'k6/http';
import { check } from 'k6';
import encoding from 'k6/encoding';

const BASE = __ENV.APP_URL;
const AUTH = 'Basic ' + encoding.b64encode(`${__ENV.PERF_USER}:${__ENV.PERF_PASSWORD}`);
const LIMIT = Number(__ENV.NFA04_LIMIT_MS || 1000);

export const options = {
  vus: Number(__ENV.K6_VUS || 5),
  duration: __ENV.K6_DURATION || '60s',
  thresholds: {
    'http_req_duration{name:suche}': [`p(95)<${LIMIT}`],
    'http_req_duration{name:buchung}': [`p(95)<${LIMIT}`],
  },
};

function pad(n) { return String(n).padStart(2, '0'); }

// Werktag zwischen Tag 31 und 59 ab heute (außerhalb der künftigen Seed-Buchungen)
function werktag(minTage, maxTage) {
  for (;;) {
    const d = new Date();
    d.setDate(d.getDate() + minTage + Math.floor(Math.random() * (maxTage - minTage)));
    const wd = d.getDay();
    if (wd >= 1 && wd <= 5) return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
}

function slot() {
  const startMin = 8 * 60 + 15 * Math.floor(Math.random() * 44); // 08:00 .. 18:45
  const endMin = startMin + 60;
  const f = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  return [f(startMin), f(endMin)];
}

export default function () {
  const headers = { Authorization: AUTH };

  // Suche: beliebiger Werktag in den nächsten 59 Tagen (auch Tage mit Seed-Belegung)
  const [s, e] = slot();
  const res = http.get(
    `${BASE}/api/rooms/search?date=${werktag(1, 59)}&start=${s}&end=${e}&minCapacity=2`,
    { headers, tags: { name: 'suche' } });
  check(res, { 'suche 200': (r) => r.status === 200 });

  // Buchung anlegen und gleich wieder stornieren (Limit von 10 künftigen Buchungen wird nie erreicht)
  if (Math.random() < 0.5) {
    const rooms = res.status === 200 ? res.json() : [];
    if (rooms.length > 0) {
      const room = rooms[Math.floor(Math.random() * rooms.length)];
      const [bs, be] = slot();
      const body = JSON.stringify({
        roomId: room.id, date: werktag(31, 59), start: bs, end: be, title: 'Lasttest', participants: 1,
      });
      const b = http.post(`${BASE}/api/bookings`, body,
        { headers: { ...headers, 'Content-Type': 'application/json' }, tags: { name: 'buchung' } });
      check(b, { 'buchung 2xx oder 409': (r) => (r.status >= 200 && r.status < 300) || r.status === 409 });
      if (b.status >= 200 && b.status < 300) {
        http.del(`${BASE}/api/bookings/${b.json().id}`, null, { headers, tags: { name: 'storno' } });
      }
    }
  }
}
