# Abschlussbewertung ExpenseFlow-Reengineering

> Messstand: `abschluss-1` bis `abschluss-3` (App-Stand `bbc9d7b` = `reengineering` nach PR #59; Auswertung via `messung/tools/abschluss.py`). Textverantwortung: Robin (KI-unterstützt dokumentiert gemäß `docs/ki-nutzung.md`).

## 1. Ausgangslage
Nach dem Baseline-Tausch wurde die KI-generierte Reisekostenabrechnung **ExpenseFlow** (OpenAI Codex) anhand des Rahmens (ISO/IEC 25010/25023, 4 Merkmale, 11 Maße) bewertet: funktional korrekt (33/33 AK) und ohne hohe Security-Befunde, aber schlecht wartbar (u. a. `ef_claims` CCN 37, `Workspace` CCN 48). Daraus entstanden elf priorisierte Befunde (#40–#50, E-012).

## 2. Umgesetzte Maßnahmen
Strategie (E-014): Refactoring ohne Neuentwicklung mit Rückführung auf Befunde/PRs und Freigabe nur bei grüner AK-Messung (33/33).

| Befund | Maßnahme | Nachweis | Einordnung |
|---|---|---|---|
| #44 B-005 | Lock-Dateien & restriktive CI-Installation | `0f01ea1` | – |
| #45 B-006 | Sicherheitsheader (Permissions-Policy, COOP/CORP/COEP) | `2be6c03` | – |
| #42 B-003 | Fehlerübersetzungskette, `api.ts` zerlegt | `035870a`, PR #55 | Chain of Responsibility |
| #43 B-004 | Ruff-Fixes, Ruff & ESLint in CI | `035870a`, PR #56, #58 | – |
| #40 B-001 | SQL-Dispatcher in Einzeloperationen zerlegt | PR #52, #53 | Operationale Zerlegung |
| #46 B-007 | Konfliktbehandlung (409 statt 404 bei Parallelität) | PR #52, Paralleltest | – |
| #47 B-008 | Repositories & Use-Case-Commands in Python | PR #54 | Repository, Command |
| #41 B-002 | Container/Presentational + Custom Hooks, typisierte API | PR #55, #57 | Container/Hooks |
| #48 B-009 | Zentrale Grenzwerte + Gleichlauf-Test gegen SQL | PR #56 | – |
| #49 B-010 | Unit-, Routen-, Browser- und Paralleltests | PR #54–#56 | – |
| #50 B-011 | Cloud-Kaltstarts als Betriebsthema eingeordnet | Abschnitt 5 | – |

Begründete Muster: **Chain of Responsibility** (Gamma et al. 1994) für Fehler-Mapping, **Command** (Gamma et al. 1994) für kapselnde Python-Anwendungsfälle, **Repository** (Fowler 2002) für DB-Abstraktion sowie Container/Presentational mit Custom Hooks im Frontend.

## 3. Vorher-Nachher-Vergleich
Gleicher Messaufbau und Rechner wie `messung-vorher`; Leistungsmetriken als Median [Spannweite] aus `abschluss-1..3` (E-015).

| Merkmal | Maß | Ziel | vorher | nachher |
|---|---|---|---|---|
| Funktionale Eignung | FCp-1-G / FCr-1-G | ≥ 0,95 / 1,0 | 1,000 / 1,000 | 1,000 / 1,000 |
| Sicherheit | SCo-1-G / SAu-1-G / SAc-1-G | 1,0 | 1,000 | 1,000 |
| Wartbarkeit | MMo-1-G Kopplung | ≥ 0,9 | 0,923 | 1,000 |
| Wartbarkeit | MMo-2-S (CCN ≤ 10) | ≥ 0,95, max ≤ 20 | 0,953 | 0,994 |
| Wartbarkeit | MRe-2-S Codierregeln | ≥ 0,9 | 0,769 | 1,000 |
| Leistungseffizienz | PTb-1 max. mittlere Antwortzeit (ms) | < 500 | 50,2 | 29,8 [25,2–32,7] |
| Leistungseffizienz | PTb-2 Anteil < 1 s (%) | 100 | 100,0 | 100,0 |
| Leistungseffizienz | PTb-5 Durchsatz (Req/s) | dokumentieren | 137,5 | 210,0 [194,8–220,6] |

Zusatzkennzahlen (Auswahl): Module 13 → 30, Codezeilen 2.826 → 3.570 (+26 %), Ruff-Verstöße 8 → 0, Python-Zeilenabdeckung 80,4 % → 95,8 %, Zweigabdeckung 62,5 % → 88,4 %, ZAP (hoch/mittel/niedrig) 0/0/3 → 0/0/1.

**Validität & Einordnung:** Korrektheit und Sicherheit blieben unverändert; alle Wartbarkeitsziele wurden erreicht (max. CCN ≤ 16). Bei doppelter Baseline-Messung schwankte der Durchsatz um bis zu 41 % – Performance-Zuwächse werden daher nicht einzelnen Refactorings zugeschrieben; maßgeblich bleibt die Unterschreitung der Latenzvorgabe. Ein Fehl-Lauf auf Baseline-Stand (über `meta.txt` erkannt) und eine Werkzeugerweiterung (E-016) wurden transparent dokumentiert.

## 4. Zielarchitektur & Abweichungen
Die Zielarchitektur (E-014) ist umgesetzt; nachgezogene Lücken (typisierte Frontend-Endpunkte, ESLint in CI) wurden über PR #57/#58 geschlossen. Dokumentierte Abweichungen (Konzept, Abschnitt 8): Beibehaltung sicherheitskritischer/kleiner Dispatcher (`ef_identity`, `ef_reports`, `ef_retention`), fachliche Modulnamen statt `hooks/`/`components/`, Browser-Absicherung der Hooks und Verzicht auf das optionale State-Pattern zugunsten `claimRules.ts`.

## 5. B-011: Leistung in der Cloud
Kaltstarts des Cloudflare Python Workers (bis 1,3 s) sind ein Laufzeit-/Infrastrukturthema und nicht Gegenstand des lokalen Reengineerings (E-008). Betriebsseitige Optionen sind Warm-up oder eine Laufzeit ohne Kaltstart.

## 6. Reflexion: KI-generierter Code
Stärken liegen in Fachlogik, Security, DB-Nebenläufigkeit und Latenz; Schwächen in monolithischen Funktionen, schwach typisierten RPC-Schnittstellen, Redundanzen und Testtiefe. KI ersetzt keine Architektur- und Schnittstellenentscheidungen.

## 7. Reflexion: Eigene KI-Nutzung (Claude)
Nutzen lag im Messaufbau und testbegleiteten Refactoring; Grenzen bei Messausführung und Fehlerrisiken ohne Gegenprüfung. Der Prozessfehler E-017 (Umsetzung vor formalem Beschluss, am selben Tag nachgeholt) ist als Governance-Verstoß dokumentiert.

## 8. Projekt-Review, Grenzen & Lessons Learned
Automatisierte Messung, Charakterisierungstests (Feathers 2004), kleine PRs und Mehrfachläufe waren entscheidend; der Ausfall eines Teammitglieds (E-013) erforderte Umverteilung (siehe `docs/abgabe/phase3/Phase3_Reengineering_ExpenseFlow.pptx`). Als verbleibende Grenzen gelten die ausstehenden Norm-Seitenzahlen und unbeantwortete Rückfragen (F-1–F-5) an die Erstellergruppe.

## Literatur
- Feathers, M. (2004): *Working Effectively with Legacy Code*. Prentice Hall.
- Fowler, M. (2002): *Patterns of Enterprise Application Architecture*. Addison-Wesley.
- Fowler, M. (2018): *Refactoring* (2. Aufl.). Addison-Wesley.
- Gamma, E. et al. (1994): *Design Patterns*. Addison-Wesley.
- ISO/IEC 25023:2016 (Normbezug und Seitenangaben nach finaler Gegenprüfung ergänzen).
```[cite: 2]
