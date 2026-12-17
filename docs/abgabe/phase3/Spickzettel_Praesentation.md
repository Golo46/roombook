# Spickzettel Abschlusspräsentation

**Ablauf (ca. 25 Min + Fragen)** · Folien `Phase3_Reengineering_ExpenseFlow.pptx`, Sprechernotizen in jeder Folie

| Folie | Thema | Wer | Min |
|---|---|---|---|
| 1–2 | Titel, Kernaussage | Robin | 2 |
| 3–4 | Strategie, Maßnahmen je Befund | Luca | 3 |
| 5–7 | Command, Repository + Kette, Fehler B-007 | Luca | 5 |
| 8 | Oberfläche | Lucas | 3 |
| 9 | Nachweis/Tests | Fabian | 3 |
| 10–12 | Vorher/Nachher, Reflexion KI-Code, eigene KI-Nutzung | Robin | 5 |
| 13 | Organisation | Robin | 1 |
| 14 | Live-Demo | Lucas (1), Luca (2, 4), Fabian (3, 5) | 4 |
| 15 | Fazit, Fragen | Robin | – |

**Zahlen, die alle kennen sollten**

| | vorher | nachher |
|---|---|---|
| Akzeptanzkriterien | 33/33 | 33/33 |
| Funktionen mit CCN > 10 | 16 (max 48) | 3 (max 16, alle in SQL) |
| Kopplung MMo-1-G | 0,923 | 1,0 |
| Codierregeln MRe-2-S | 0,769 | 1,0 |
| Python-Tests / Abdeckung Zeilen | 21 / 80 % | 49 / 96 % |
| Fehlerquote Lasttest | 0,06 % (404) | 0 % |
| Antworten < 1 s | 100 % | 100 % |
| Befunde | 11 offen | 11 geschlossen (B-011 nur Bericht) |

**Drei Sätze, die jeder sagen kann:** Die Baseline war funktional korrekt und sicher, aber schwer zu ändern. Wir haben die Struktur geändert, nicht das Verhalten – das zeigen dieselben 33 Akzeptanzkriterien vorher und nachher. Drei Patterns: Command, Repository, Chain of Responsibility.

<div style="page-break-after: always"></div>

## Robin – Folien 1, 2, 10–13, 15

**Einstieg (frei sprechen):** „Wir haben die KI-generierte Reisekostenabrechnung der anderen Gruppe übernommen. In Phase 2 war das Ergebnis: funktioniert, ist sicher, aber schwer zu ändern. Heute zeigen wir, wie wir die Struktur verbessert haben, ohne das Verhalten zu ändern – und wie wir das beweisen.“

**Folie 10 – Kernpunkte**
- Funktion und Sicherheit bleiben 1,0 → nichts kaputt gemacht.
- Alle Wartbarkeitsmaße im Ziel; vorher sechs Funktionen über CCN 20, jetzt keine.
- Leistung: Baseline zweimal gemessen → 41 % Unterschied bei gleichem Code. Darum drei Läufe, kein Leistungsvergleich, nur „jede Antwort < 1 s“.
- Preis: Code +26 % (2.826 → 3.570 Zeilen), mehr, aber kleinere Teile.

**Folie 11 – Reflexion:** Stärken: korrekt, sicher, parallelsicher, Sommerzeit. Schwächen: God Functions, Textnamen statt Typen, doppelte Regeln, Grenzfall Nebenläufigkeit, Projekthygiene, wenig Unit-Tests. Satz: „Die Lücke liegt in der Wartbarkeit, nicht in der Funktion.“

**Folie 12 – eigene KI-Nutzung:** Claude für Messaufbau und Umbau; Entscheidungen hat die Gruppe getroffen; die Messung hat auch Fehler der KI-Arbeit gefunden; Umsetzung begann vor dem Beschluss (E-017) → ehrlich nennen.

| Frage | Antwort |
|---|---|
| Warum Leistungseffizienz als 4. Merkmal? | NFA-04 ist eine harte Vorgabe der Spezifikation und die Erstellergruppe meldete Kaltstarts – messbar mit k6. |
| Warum ist der Durchsatz nachher teils niedriger? | Messrauschen: Schon die Baseline schwankte um 41 %. Entscheidend ist NFA-04, und die ist vorher und nachher zu 100 % erfüllt. |
| Was sind typische Schwächen von KI-Code? | Große Funktionen, schwache Schnittstellen, Doppelungen – funktional korrekt, strukturell schwach. |
| Wie habt ihr organisiert? | Scrum angepasst, Issues je Befund, PR je Maßnahme, Entscheidungslog E-001 bis E-017. |
| Was ist mit B-011? | Betriebsthema (Cloudflare-Kaltstart), lokal nicht reproduzierbar, im Bericht eingeordnet. |

<div style="page-break-after: always"></div>

## Luca – Folien 3–7, Demo 2 und 4

**Kernbotschaft:** „Die Regeln bleiben in der Datenbank, weil sie dort korrekt und parallelsicher sind. Wir haben nur die Form geändert: eine Funktion pro Aktion statt einer Funktion für alles.“

**Folie 5 – Command:** `ef_claims` hatte 10 Aktionen über `if p_action = …`, CCN 37. Jetzt `ef_claim_list`, `ef_claim_transition` … plus Hilfsfunktionen wie `claim_for_change` (sperren, Recht prüfen). Neue Migration, alte bleiben Historie. SQL-Anteil CCN ≤ 10: 79 → 94 %.

**Folie 6:** Repository = *wie* komme ich an die Daten (eine typisierte Methode je Operation). Command = *was* passiert im Anwendungsfall (`SaveReceipt`: prüfen → reservieren → hochladen → speichern). Kette = Fehlerübersetzer nacheinander, CCN 31 → ≤ 10.

**Folie 7 – B-007:** Zwei Tabs genehmigen gleichzeitig → zweiter Tab wartet auf Sperre, sieht „genehmigt“, Leseregel greift → 404. Jetzt 409 für die zuständige Person. Fehlerquote 0,06 → 0 %.

**Demo 2:** zwei Fenster, gleicher Vorgesetzter, beide „Genehmigen“ → eins erfolgreich, eins „wurde inzwischen bereits bearbeitet“. **Demo 4:** `supabase/migrations/20261217120000_claim_operations.sql`, `claim_for_change` zeigen.

| Frage | Antwort |
|---|---|
| Ist das keine Neuentwicklung? | Nein: Regeln, Datenmodell, Texte, REST-API gleich (OpenAPI byte-gleich). Nur Struktur geändert. |
| Warum Logik nicht nach Python? | Dort wäre Parallelsicherheit neu zu bauen; Risiko ohne Nutzen, und verboten (Neuentwicklung). |
| Warum `ef_identity` noch CCN 16? | Unter 20, Anmeldelogik sicherheitskritisch – bewusst nicht angefasst. |
| Woher wisst ihr, dass nichts kaputt ist? | 33 AK vorher/nachher, SQL-Suite, Upgrade-Test, Paralleltest, Unit- und Browser-Tests. |
| Warum 409 statt 404? | 404 = gibt es nicht (falsch). 409 = Konflikt mit aktuellem Stand → Oberfläche sagt „neu laden“. |

<div style="page-break-after: always"></div>

## Lucas – Folie 8, Demo 1

**Kernbotschaft:** „Drei Komponenten haben alles gleichzeitig gemacht. Wir haben sie in Hooks für Logik und kleine Bausteine für die Darstellung aufgeteilt. Für die Nutzer sieht alles gleich aus.“

**Folie 8 – Kernpunkte**
- `Workspace` CCN 48, `ClaimDetail` 44, `Organization` 34 → keine TypeScript-Funktion mehr über 10.
- **Hooks** laden und merken (`useClaimRows`, `useWorkspaceRoute`, `useAppSession`), **Darstellung** zeichnet nur (`Sidebar`, `ReceiptRow`), **Container** setzt zusammen (`Workspace`).
- Regeln ohne React in `claimRules.ts` → direkt getestet.
- `endpoints.ts`: typisierte Funktion je API-Endpunkt statt Pfad-Text (wie das Repository im Backend).
- 7 → 21 Module, alle mit höchstens 5 Abhängigkeiten, kein Zyklus.
- Gleiche HTML-Struktur → alle 32 Browser-Tests grün, die neuen auch gegen die alte Oberfläche.

**Code zeigen (falls gefragt):** `frontend/workspace.tsx` (oben Hooks, unten Layout), `frontend/workspaceHooks.ts` → `useClaimRows`.

**Demo 1:** als Mitarbeiterin anmelden → Neue Dienstreise → Beleg (PDF) hochladen → Einreichen-Knopf und Sperrgrund zeigen.

| Frage | Antwort |
|---|---|
| Warum nicht Redux o. Ä.? | Hätte die Zustandsverwaltung neu gebaut; Hooks sind der Standardweg ohne neue Bibliothek. |
| Woher wisst ihr, dass es gleich aussieht? | Gleiche HTML-Struktur, 32 Browser-Tests auf Desktop und Tablet. |
| Mehr Dateien = komplizierter? | Jede Datei hat eine Aufgabe; wer den Belegdialog ändert, öffnet nur `receiptForm.tsx`. |
| Was ist ein Custom Hook? | Eine Funktion `useXyz`, die `useState`/`useEffect` bündelt – Logik ohne Darstellung, wiederverwendbar. |

<div style="page-break-after: always"></div>

## Fabian – Folie 9, Demo 3 und 5

**Kernbotschaft:** „Beim Reengineering darf sich das Verhalten nicht ändern. Darum laufen dieselben Tests vor und nach jeder Änderung – ganz oben die 33 Akzeptanzkriterien der Spezifikation.“

**Folie 9 – Testpyramide (von oben)**
- 33 AK automatisch über die API (Messaufbau).
- 32 Browser-Tests, Desktop und Tablet; neue Tests zuerst gegen die Baseline grün (Charakterisierungstests).
- Datenbank: SQL-Suite, Upgrade-Test, Paralleltest (B-007).
- Unit: 49 Python + 11 Frontend. Abdeckung Python 80 → 96 % (Zeilen), 63 → 88 % (Zweige).
- Gleichlauf-Test: Grenzwerte in Python = Constraints in SQL (B-009); absichtlich geändert → Test schlägt fehl.

**Rolle als PO:** Priorisierung der Befunde (E-012) bestätigt: Sicherheit zuerst, dann größter Wartbarkeitshebel.

**Demo 3:** als Buchhaltung freigeben, Auswertung als CSV. **Demo 5:** `zusammenfassung.md` vorher und nachher nebeneinander (oder Folie 10).

| Frage | Antwort |
|---|---|
| Was ist ein Charakterisierungstest? | Hält fest, was der Code heute tut, damit man beim Umbau jede Änderung bemerkt. |
| Reichen 96 % Abdeckung? | Abdeckung sagt nur, was ausgeführt wurde. Für uns zählen die AK und die Vorher/Nachher-Tests mehr. |
| Warum ist die DB die Quelle der Wahrheit? | Nur sie sieht alle gleichzeitigen Zugriffe; eine Regel nur in Python könnte umgangen werden. |
| Wie habt ihr priorisiert? | Schwere × Aufwand (E-012): beide Sicherheitsbefunde zuerst, dann B-007, dann die großen Wartbarkeitsbefunde. |

**Vor der Demo (Checkliste):** Docker an · `supabase start` · API und `npm run dev` laufen · Testzugänge bereit · zwei Browserfenster für Demo 2 · Folien offline als PDF dabei.
