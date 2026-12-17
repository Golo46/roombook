# Chat-Übergabe: Programmierprojekt ExpenseFlow-Reengineering

Stand: 17.12.2026. Diese Datei in einen neuen Chat geben, damit er ohne Vorgeschichte weiterarbeiten kann.

## 1. Worum es geht

- Kurs: DHBW Mosbach, WWI24B, Programmierprojekt W4WI_302 „Reengineering KI-generierter Software“, WS 2026/27.
- Gruppe RoomBook, **4 Personen** (seit 15.12. ohne Ramona, E-013): Robin Burkert (Teamsprecher, PM-Doku, Bewertungstexte), Luca „Golo“ Bader (Entwicklung Backend/SQL, Messaufbau), Lucas Ringer (Entwicklung, Frontend), Fabian Groß (Product Owner, QA, technische Doku + Benutzerdoku).
- Nach dem Baseline-Tausch bewertet und reengineert die Gruppe **ExpenseFlow** (Reisekostenabrechnung) der anderen Gruppe (Ansprechpartner Luzian Blümlein, KI-Werkzeug dort: OpenAI Codex).
- Eigene KI-Nutzung: Claude. Jeder KI-Einsatz wird in `docs/ki-nutzung.md` protokolliert, Commits mit „KI-unterstützt: Claude“.
- Phasen: Phase 2 = Bewertung (Bewertungsrahmen, Messung, Bericht, Schwachstellenkatalog), Phase 3 = Reengineering + Nachher-Messung. Regeln: **keine Neuentwicklung von Grund auf, alle Sicherheitsmängel beheben**, jede Maßnahme über PR auf einen Befund zurückführbar.

## 2. Repository `Golo46/roombook` (privat)

| Branch | Inhalt | Stand |
|---|---|---|
| `main` | eigene RoomBook-Baseline (Phase 1) + `messung/`-Grundgerüst | bis PR #37 |
| `docs/expenseflow-phase2-start` | **gesamte Phase-2-Arbeit** (Doku, Messaufbau für ExpenseFlow, Ergebnisse, Konzept, Folien) | **PR #51 offen** → `main` |
| `baseline` + Tag `v0-baseline-extern` | unveränderter ExpenseFlow-Code, Commit `325e1a1` | eingefroren, **nie ändern** |
| `reengineering` | Arbeitsbranch Phase 3 auf `baseline` | 3 Commits (s. u.) |

Wichtige Dateien (im Branch `docs/expenseflow-phase2-start`):
- `docs/00-projektmanagement/uebergabe-expenseflow.md`: Übergabepaket, Stack, Start-Test, offene Fragen F-1 bis F-5 an die andere Gruppe
- `docs/00-projektmanagement/entscheidungen.md`: E-008 bis E-014 (Vorschläge, Beschluss offen), E-013 Ramona
- `docs/03-bewertungsrahmen/README.md`: 4 Merkmale, 11 Maße (ISO 25023), Werkzeugvergleich, Messaufbau
- `docs/04-bewertungsbericht/README.md`: Ergebnisse, `abnahme-testfaelle.md`, `ist-architektur.md` (Mermaid), Rohdaten `messung-vorher/`
- `docs/05-reengineering/README.md`: Zielarchitektur, Patterns, Maßnahmenplan, Teststrategie, Zielwerte
- `docs/abgabe/phase2/Phase2_Bewertung_ExpenseFlow.pptx` (+ `folien-build.js`)
- `messung/`: Messaufbau, Adapter `messung/adapter/expenseflow/` (`stages.sh`, `ak_tests.py`, `perf.js`, `seed.sql`, `lock/`)

## 3. Ergebnisse der Vorher-Messung (Lauf `vorher`, 15.12.2026, 12:20)

| Maß | Wert |
|---|---|
| FCp-1-G (33 AK) / FCr-1-G / SCo-1-G / SAu-1-G / SAc-1-G | je **1,0** (33/33, 19/19, 20/20, 15/15, 27/27) |
| MMo-1-G Kopplung | 0,923, keine Zyklen |
| MMo-2-S Komplexität ≤ 10 | 0,953, davon **SQL 0,792**. Über 20: Workspace 48, ClaimDetail 44, ef_claims 37, Organization 34, gateway.request 31, ef_admin 26 |
| MRe-2-S Codierregeln | 0,769 (8 Ruff-Verstöße) |
| PTb-1/2/5 | Ø 33–50 ms, max. 221 ms, 100 % < 1 s, 137,5 Anfragen/s |
| Sicherheit Werkzeuge | OSV 0/259, Bandit 0, ZAP 0 hoch/0 mittel/3 niedrig |

Kernaussage: **funktional korrekt, aber schwer zu ändern**. Fachlogik steckt fast komplett in PL/pgSQL-Dispatchern (`ef_claims`, `ef_admin` mit je 10 Aktionen über `if p_action = …`).

## 4. Schwachstellenkatalog (Issues, Label `befund`, Milestone Sprint 3)

#40 B-001 SQL-Dispatcher · #41 B-002 React-Komponenten · #42 B-003 gateway.request · #43 B-004 Ruff · #44 B-005 Lock-Dateien (Sicherheit) · #45 B-006 Sicherheitsheader (Sicherheit) · #46 B-007 404 statt 409 bei parallelem Statuswechsel · #47 B-008 Fachlogik nur in DB/untypisiert · #48 B-009 doppelte Regeln · #49 B-010 Testabdeckung · #50 B-011 Cloud-Kaltstarts (Betrieb). Alle noch **offen** (Issues erst schließen, wenn der PR gemergt und nachgemessen ist).

## 5. Phase 3: bereits umgesetzt (Branch `reengineering`, noch nicht nachgemessen)

| Commit | Befund | Inhalt |
|---|---|---|
| `0f01ea1` | #44 | `uv.lock`, `package-lock.json`, `bun.lock` eingecheckt; CI: `npm ci`, `bun install --frozen-lockfile`, `uv lock --check` |
| `2be6c03` | #45 | Permissions-Policy, COOP, CORP (+ COEP statisch) in `public/_headers` und `API_HEADERS` |
| `035870a` | #42, #43 | `gateway.request` zerlegt (Chain of Responsibility, alle CCN ≤ 10), Verhalten alt/neu in 319 Fällen gleich, `tests/test_gateway.py`; Ruff 0 Verstöße |

Achtung: Diese Commits liegen direkt auf `reengineering` (ohne PR). Laut Konzept bekommt jede weitere Maßnahme einen eigenen Branch `fix/B-xxx-…`/`refactor/B-xxx-…` und einen PR nach `reengineering`.

## 6. Was noch zu tun ist

**Team (nicht von Claude machbar)**
1. E-008 bis E-012 und E-014 beschließen (lokal messen, Leistungseffizienz als 4. Merkmal, Zielwerte, automatisierte AK-Prüfung, Befund-Priorisierung, Reengineering-Strategie).
2. Fabian: Abnahme der Testfälle (`abnahme-testfaelle.md`), Priorisierung #40 bis #50.
3. Robin: Texte Bewertungsrahmen/-bericht final, **Maß-IDs am Normtext ISO/IEC 25023 prüfen** (Seitenangaben), Dozent über Ramonas Ausscheiden informieren, Antwort Dozent zur 25010-Ausgabe (2011 vs. 2023) eintragen.
4. PR #51 reviewen und mergen.
5. Fragen F-1 bis F-5 an die andere Gruppe (v. a. vollständiges Prompt-Protokoll).
6. Phase-2-Vorstellung halten (Folien vorhanden).

**Technisch (Claude + Luca)**
7. Zwischenmessung der 3 Fixes: `reengineering` auf Lucas Mac auschecken und messen (Befehl s. u., Label z. B. `zwischen-1`), danach Issues #42 bis #45 mit Nachweis kommentieren.
8. **B-001 + B-007 (#40, #46):** `ef_claims` in Einzelfunktionen je Operation zerlegen (neue Migration, alte bleiben als Historie), `transition` soll bei bereits bearbeitetem Vorgang 409 statt 404 liefern. Ursache: Die zweite wartende Transaktion sieht nach `for update` den Status `approved`; `may_read()` (`supabase/migrations/20261130150246_claims.sql`, Z. ~157) gibt dann `false` → `fail(404)`. Test: zwei parallele Genehmigungen ⇒ 1× 200, 1× 409, nie 404.
9. `ef_admin` analog (#40), danach Repositories + Commands in Python (#47).
10. Lucas: React-Komponenten zerlegen (Hooks + Präsentationskomponenten, #41), Fabian: Tests (#49), Gleichlauf doppelter Regeln (#48).
11. Nachher-Messung `nachher` auf **demselben Mac**, Vergleich mit `docs/04-bewertungsbericht/messung-vorher`, Bericht Phase 3, technische Doku, Benutzerdoku, Reflexion KI-Nutzung, Abschlusspräsentation.

## 7. Messung ausführen (auf Lucas MacBook)

Voraussetzungen: Docker Desktop läuft, Supabase CLI, uv, Node 22 (`brew install supabase/tap/supabase uv node@22`).
Messaufbau liegt auf dem Mac unter `/Users/lbader/Downloads/bergabe_-_ExpenseFlow/messung/` (Kopie aus dem Repo), die ExpenseFlow-Kopie unter `/Users/lbader/Downloads/bergabe_-_ExpenseFlow/ExpenseFlow-Uebergabe/`.

```bash
bash /Users/lbader/Downloads/bergabe_-_ExpenseFlow/messung/run.sh /Users/lbader/Downloads/bergabe_-_ExpenseFlow/ExpenseFlow-Uebergabe <label>
```

- Gemessen wird **HEAD** des App-Ordners (`git archive`). Für eine Messung von `reengineering` vorher dort `git fetch` + `git checkout` auf den gewünschten Stand.
- Dauer ca. 5 Minuten. Stufen: `static deps app perf ak zap stop summary`. Ergebnis in `messung/ergebnisse/<label>/zusammenfassung.md` + `kennzahlen.json`.
- Vergleich: `python3 /Users/lbader/Downloads/bergabe_-_ExpenseFlow/messung/tools/vergleich.py <ordner-vorher> <ordner-nachher>`.
- Hängt etwas: `bash …/run.sh <app> <label> stop` beendet API, Webserver und Supabase.

## 8. Stolpersteine (schon gelöst, nicht wiederholen)

- `vite preview` lehnt den Host `host.docker.internal` ab → stattdessen `messung/tools/webserver.py` (bildet die Cloudflare-Auslieferung nach).
- k6: Cookie-Jars nicht im Init-Kontext anlegen.
- Belegte Ports 8000/4173 aus einem alten Lauf → `stages.sh` bricht jetzt ab; vorher `… stop` ausführen.
- Variable `APP_ORIGIN` darf nicht aus dem Adapter exportiert werden (sonst schlägt ein Unit-Test der App fehl) → heißt `EF_APP_ORIGIN`.
- Testfälle über die Sommerzeit verfälschen die 30-Tage-Grenze (ExpenseFlow misst absolut 720 h) → im Test getrennt, im Bericht als Auslegungsfrage.
- Claude kann fremden Code (`baseline`) nicht selbst pushen (Proxy 403). Der Push muss von Lucas Mac aus kommen; eigene Commits auf `reengineering` gehen.
- Die Shell von Claude auf dem Mac ist eine Linux-VM ohne Docker: Messungen muss Luca im Terminal starten, Claude liest die Ergebnisse danach aus dem verbundenen Ordner.

## 9. Arbeitsweise mit Luca

- Deutsch, locker, direkt und umsetzbar, wenig Erklärprosa.
- Befehle immer mit **vollem Pfad**.
- Vor Push/PR in fremde Repos fragen; eigene Branches in `Golo46/roombook` sind ok. `main` nur per PR.
- Entscheidungen der Gruppe nicht vorwegnehmen: als „Vorschlag“ in `entscheidungen.md` eintragen.
