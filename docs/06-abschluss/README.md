# Abschlussbewertung ExpenseFlow-Reengineering

> Messstand: endgültiger App-Stand `bbc9d7b4947c0042f70b2ab711d335acff5e18a2` (Branch `reengineering`, nach PR #59); finale Nachmessungen `abschluss-1..3` am 17.12.2026. Textverantwortung: Robin, Lucas ; KI-Nutzung ist in [`docs/ki-nutzung.md`](../ki-nutzung.md) ausgewiesen.
>
> **Einordnung der Nachweisqualität:** Die drei finalen Kennzahlensätze und Akzeptanzergebnisse sind versioniert. Vollständige Rohprotokolle der Last- und ZAP-Läufe, ein vollständiger Rechner-Steckbrief sowie die Seitenverweise zur ISO/IEC 25023 sind hier jedoch nicht enthalten. Wo Belege fehlen oder externe Antworten ausstehen, wird das als Grenze ausgewiesen; Zahlen und Rückmeldungen werden nicht ergänzt oder rekonstruiert.

## 1. Ausgangslage und Vorgehen

Die übernommene, KI-generierte Reisekostenabrechnung **ExpenseFlow** (OpenAI Codex) wurde anhand des gruppeninternen Bewertungsrahmens mit vier Qualitätsmerkmalen und elf operationalisierten Maßen untersucht. Die Baseline erfüllte 33 von 33 Akzeptanzkriterien, zeigte aber Wartbarkeitsbefunde wie CCN 37 in `ef_claims` und CCN 48 in `Workspace`. Daraus wurden die Befunde B-001 bis B-011 abgeleitet ([Baseline-Bericht](../04-bewertungsbericht/README.md), [Ist-Architektur](../04-bewertungsbericht/ist-architektur.md)).

Die Normbezüge dieses Berichts sind ISO/IEC 25010:2011 für das Qualitätsmodell und ISO/IEC 25023:2016 für die ausgewählten Maße. Die Maß-IDs und ihre Zuordnung folgen der Operationalisierung in unserem [Bewertungsrahmen](../03-bewertungsrahmen/README.md); sie wurden in den vorhandenen Projektunterlagen ausdrücklich noch nicht anhand des lizenzierten Normtexts abschließend validiert. Deshalb wird **keine vollständige Normkonformität behauptet**. Exakte Abschnitts- und Seitenangaben sind noch anhand der verwendeten Normausgabe zu ergänzen; Seitenzahlen werden nicht geschätzt.

Ziel des Reengineerings war eine schrittweise Verbesserung ohne Neuentwicklung. Fachlogik, Transaktionen und Integritätsregeln blieben in der Datenbank; Funktionen wurden aufgeteilt und die Python-Schnittstelle typisiert ([Reengineeringkonzept](../05-reengineering/README.md)).

## 2. Maßnahmen und fachliche Begründung

| Befund | Änderung und Beleg | Ergebnis / Einordnung |
|---|---|---|
| B-005 (#44) | Lock-Dateien und restriktive CI-Installation (`0f01ea1`) | Abhängigkeiten reproduzierbarer fixiert. |
| B-006 (#45) | Permissions-Policy sowie COOP/CORP/COEP (`2be6c03`) | Sicherheitsheader ergänzt; Einordnung der ZAP-Treffer siehe Abschnitt 6. |
| B-003 (#42) | Fehlerübersetzung in `gateway.py` zerlegt (`035870a`, PR #55) | Chain of Responsibility: spezialisierte Übersetzer verarbeiten Geschäfts-, Constraint- und Storage-Fehler, danach folgt der Fallback. Der berichtete CCN sank von 31 auf höchstens 10 (Gamma et al., 1994; Implementierungs- und Testkontext: [Reengineeringkonzept](../05-reengineering/README.md)). |
| B-004 (#43) | Ruff-Verstöße behoben; Ruff und ESLint in CI (PR #56, #58) | Codierregel-Maß steigt von 0,769 auf 1,000. |
| B-001 (#40), B-007 (#46) | `ef_claims`/`ef_admin` in Einzeloperationen zerlegt; Parallelkonflikt meldet 409 statt 404 (PR #52, #53) | Komplexität und Fehlerverhalten verbessert; die parallele Statusänderung wird zusätzlich getestet. |
| B-008 (#47) | Repository-Methoden und Commands für Anwendungsfälle (PR #54) | Repository kapselt den Datenzugriff, Commands die Anwendungsfälle. Die typisierte Grenze wird gegen die bisherige Nutzdatenform geprüft (Fowler, 2002; [Reengineeringkonzept](../05-reengineering/README.md)). |
| B-002 (#41) | React-Seiten in fachlich benannte Module, Hooks und Präsentationsbausteine zerlegt (PR #55, #57) | Komplexität sinkt; Hook-Verhalten wird im Browser abgesichert. Die geplante Ordnerstruktur `hooks/`/`components/` wurde nicht übernommen. |
| B-009 (#48) | Grenzwerte zentralisiert; Test gleicht Python- und SQL-Regeln ab (PR #56) | Abweichungen zwischen den beiden Regelimplementierungen werden testbar. |
| B-010 (#49) | Unit-, Routen-, Browser- und Paralleltests ergänzt (PR #54–#56) | Breitere Regressionserkennung; Testzahlen und Abdeckung stehen in den versionierten Kennzahlendateien. Charakterisierungstests sichern beobachtetes Verhalten vor Änderungen (Feathers, 2004); kleine, testgesicherte Schritte entsprechen der beschriebenen Refactoring-Praxis (Fowler, 2018). |
| B-011 (#50) | Keine Codeänderung; Cloud-Messung getrennt eingeordnet | Siehe Abschnitt 6. |

Die drei Kernmuster werden konkret an den geänderten Stellen eingesetzt: Chain of Responsibility in der Fehlerübersetzung, Command für Anwendungsfälle und Repository für den Datenzugriff. Container/Presentational und Custom Hooks strukturieren das Frontend, sind aber nicht als eines dieser drei GoF-Muster gezählt. Das optionale State-Pattern wurde nicht umgesetzt; der Trade-off ist in Abschnitt 5 dokumentiert (Gamma et al., 1994; Fowler, 2002).

## 3. Vorher-Nachher-Ergebnisse

Die Werte unten beruhen auf [`messung-vorher`](../04-bewertungsbericht/messung-vorher/) und den drei finalen Läufen [`abschluss-1`](../05-reengineering/messungen/abschluss-1/), [`abschluss-2`](../05-reengineering/messungen/abschluss-2/) und [`abschluss-3`](../05-reengineering/messungen/abschluss-3/). Bei Leistungsmaßen zeigt der Nachher-Wert Median [Minimum–Maximum] aus drei Läufen. Für die Baseline sind zwei Läufe vorhanden; die Vorherwerte der Leistungsmaße sind deshalb hier als Median [Minimum–Maximum] aus diesen zwei Beobachtungen ausgewiesen. Diese ungleiche Stichprobengröße begrenzt den Vergleich.

| Merkmal | Maß | Ziel | vorher (n=2) | nachher (n=3) |
|---|---|---:|---:|---:|
| Funktionale Eignung | FCp-1-G / FCr-1-G | ≥ 0,95 / 1,0 | 1,000 / 1,000 | 1,000 / 1,000 |
| Sicherheit | SCo-1-G / SAu-1-G / SAc-1-G | jeweils 1,0 | 1,000 | 1,000 |
| Wartbarkeit | MMo-1-G Kopplung | ≥ 0,9 | 0,923 | 1,000 |
| Wartbarkeit | MMo-2-S: Anteil Funktionen CCN ≤ 10 | ≥ 0,95; keine > 20 | 0,953 | 0,994 |
| Wartbarkeit | MRe-2-S Codierregeln | ≥ 0,9 | 0,769 | 1,000 |
| Leistungseffizienz | PTb-1: höchste mittlere Antwortzeit über Vorgänge (ms) | < 500 | 42,2 [34,1–50,2] | 29,8 [25,2–32,7] |
| Leistungseffizienz | PTb-2: Anteil Antworten < 1 s (%) | 100 | 100,0 | 100,0 |
| Leistungseffizienz | PTb-5: Durchsatz (Anfragen/s) | dokumentieren | 165,8 [137,5–194,1] | 210,0 [194,8–220,6] |

Zusatzkennzahlen: Module 13 → 30; Codeumfang 2.826 → 3.570 Zeilen; Ruff-Verstöße 8 → 0; Python-Zeilenabdeckung 80,4 % → 95,8 %, Zweigabdeckung 62,5 % → 88,4 %. Beim MMo-2-S-Gesamtwert stieg der Anteil CCN ≤ 10 von 0,953 auf 0,994; die SQL-Teilquote liegt nachher jedoch nur bei **0,944** (51/54 Funktionen) und verfehlt damit den SQL-Zielwert 0,95 aus dem Reengineeringkonzept. Die maximale CCN sank von 48 auf 16. Damit ist die Höchstgrenze 20 eingehalten, nicht aber jedes Teilziel erreicht.

**Interpretation:** Funktionale Korrektheit und die drei Sicherheitsmaße blieben in der automatisierten Prüfung bei 1,0. Die Wartbarkeitsmaße verbesserten sich; die genannten Messwerte belegen eine Veränderung zwischen den Ständen, aber keine isolierte Kausalwirkung einzelner PRs. Insbesondere der Durchsatz schwankte bereits bei identischem Baseline-Code von 137,5 auf 194,1 Anfragen/s. Auch die Antwortzeiten sind lokale Messungen und kein Nachweis des Cloud-Verhaltens.

## 4. Messgültigkeit und Reproduzierbarkeit

### Läufe und Störfaktoren

| Lauf | In `meta.txt` ausgewiesener App-Commit | Verwendung |
|---|---|---|
| `vorher` (15.12.) | `325e1a173164c91cf23a69ed6092f58e46d06801` | Erste Baseline-Messung. |
| Verzeichnis `wiederholung-baseline` (17.12., 09:45) | derselbe Baseline-Commit | Baseline-Wiederholung, nicht Nachher-Messung. Die `meta.txt` ist maßgeblich; die zugehörige Zusammenfassung trägt irrtümlich die Überschrift `zwischen-1`. Der Lauf ist deshalb nicht als Zwischenstand ausgewertet. |
| `nachher-1..3` | `9edb9f9` | Frühere Nachher-Messung, vor den abschließenden Änderungen; nicht Grundlage der Ergebnistabelle. |
| `abschluss-1..3` (17.12., 15:30–15:41) | `bbc9d7b4947c0042f70b2ab711d335acff5e18a2` | Endgültiger App-Stand; Grundlage der Nachher-Spalte. |

Der als Zwischenmessung vorgesehene Lauf wurde anhand des App-Commits in `meta.txt` als Baseline-Wiederholung erkannt und entsprechend umklassifiziert. Er ist nicht „verworfen“: Er dient der Schätzung der Baseline-Schwankung, aber nicht als Nachher-Beleg. Die drei Läufe `nachher-1..3` gehören ebenfalls nicht zum endgültigen Stand. Diese Trennung verhindert, dass die unterschiedlichen App-Stände vermischt werden.

E-016 erweiterte `sql_komplexitaet.py` um die Berücksichtigung von `DROP FUNCTION`. Laut Entscheidungslog war das Baseline-Ergebnis byte-identisch; gleichwohl unterscheidet sich der Messaufbau-Fingerabdruck zwischen den frühen und finalen Läufen (`7d1b86a7ca1620c4` gegenüber `19bc067137eef71d`). Die Tooländerung ist ein dokumentierter Messfaktor und kein App-Refactoring (Entscheidungslog E-016: [`entscheidungen.md`](../00-projektmanagement/entscheidungen.md)).

## Literatur

- Feathers, M. (2004). *Working Effectively with Legacy Code*. Prentice Hall.
- Fowler, M. (2002). *Patterns of Enterprise Application Architecture*. Addison-Wesley.
- Fowler, M. (2018). *Refactoring* (2. Aufl.). Addison-Wesley.
- Gamma, E., Helm, R., Johnson, R. & Vlissides, J. (1994). *Design Patterns: Elements of Reusable Object-Oriented Software*. Addison-Wesley.
- ISO/IEC (2011). *ISO/IEC 25010:2011, Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — System and software quality models*. Geneva: ISO.
- ISO/IEC (2016). *ISO/IEC 25023:2016, Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Measurement of system and software product quality*. Geneva: ISO.

### Vorhandene und fehlende Artefakte

Die versionierten Abschlussordner enthalten je Lauf `meta.txt`, `kennzahlen.json`, `ak-ergebnis.csv` und `zusammenfassung.md`. Die Kennzahlendateien und Akzeptanzergebnisse sind somit prüfbar; der Vergleich kann aus den versionierten Zusammenfassungen mit dem Skript `messung/tools/abschluss.py` neu berechnet werden. Beispiel ab Repository-Wurzel:

```bash
python3 messung/tools/abschluss.py \
  docs/04-bewertungsbericht/messung-vorher \
  docs/05-reengineering/messungen/abschluss-1 \
  docs/05-reengineering/messungen/abschluss-2 \
  docs/05-reengineering/messungen/abschluss-3
