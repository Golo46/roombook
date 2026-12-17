# Robin – Bericht, Bewertung, Projekt

> KI-unterstützt (Claude). Du schreibst die Texte für Abschlussbewertung, Reflexion und PM-Doku. Hier stehen die Bausteine mit Belegen. Alles ist **Entwurf**: Bewertung und Formulierung entscheidet die Gruppe. Quellen bitte im Original prüfen und zitieren (Aufgabenstellung Abschnitt 5).

## Das Bild in einem Satz

Die KI-Baseline war **funktional korrekt und sicher, aber schwer zu ändern**. Unser Reengineering hat die Wartbarkeit messbar verbessert, ohne das Verhalten zu ändern. Das zeigen dieselben Messungen vorher und nachher.

## 1. Gliederungsvorschlag Abschlussbewertung

1. Ausgangslage (Kurzfassung Bewertungsbericht, Kernaussage oben)
2. Umgesetzte Maßnahmen je Befund (Tabelle: Befund → PR → Pattern → Wirkung)
3. Zielarchitektur umgesetzt? (Soll aus dem Konzept vs. Ist nach Reengineering)
4. Vorher-Nachher-Vergleich je Maß (11 Maße + ergänzende Kennzahlen)
5. Gültigkeit der Messung (gleicher Rechner, gleicher Messaufbau, E-015, E-016)
6. Reflexion KI-generierter Code (Schwächen **und** Stärken – beides verlangt)
7. Reflexion eigene KI-Nutzung
8. Offene Punkte / Ausblick

## 2. Befund → Maßnahme → Wirkung (Stand 17.12., Nachher-Messung folgt)

| Befund | Maßnahme | Pattern | Wirkung (Zwischenmessung / lokal) |
|---|---|---|---|
| B-001 #40 | `ef_claims`/`ef_admin` je Operation (PR #52, #53) | Command (SQL) | SQL CCN ≤ 10: 79,2 → 94,4 %, max 37 → 16 |
| B-002 #41 | React-Komponenten zerlegt (PR #55) | Container/Presentational + Hooks | TS-Funktionen > 10: 9 → 0, Kopplung TS 20/20 |
| B-003 #42 | Gateway (`035870a`), `api.ts` (PR #55) | Chain of Responsibility | `gateway.request` 31 → ≤ 10, `api` 19 → ≤ 10 |
| B-004 #43 | Ruff-Verstöße behoben, Ruff in CI (PR #56) | – | MRe-2-S 0,769 → 1,0 |
| B-005 #44 | Lock-Dateien, CI frozen (`0f01ea1`) | – | Sicherheit: Lieferkette fixiert |
| B-006 #45 | Sicherheitsheader (`2be6c03`) | – | ZAP niedrig 3 → 1 |
| B-007 #46 | 409 statt 404 (PR #52) | – | Lasttest-Fehlerquote 0,06 → 0 % |
| B-008 #47 | Repositories + Commands (PR #54) | Repository, Command | Python CCN ≤ 10: 100 %, Commands ohne DB getestet |
| B-009 #48 | Regeln an einer Stelle + Gleichlauf-Test (PR #56) | – | Abweichung Python/SQL wird erkannt |
| B-010 #49 | Tests auf allen Ebenen (PR #54–#56) | – | Python-Tests 21 → 49, Abdeckung ≈ 80 → 95 %, Browser 20 → 32 |
| B-011 #50 | **keine Codeänderung**, im Bericht einordnen | – | siehe Abschnitt 4 |

## 3. Gültigkeit der Messung (wichtig für die Bewertung)

- **Gleicher Messaufbau, gleicher Rechner** (Lucas MacBook, lokal, frische Datenbank). Rohdaten je Lauf in `docs/04-bewertungsbericht/messung-vorher/` und `docs/05-reengineering/messungen/`.
- **Leistung schwankt stark**: Die Baseline wurde zweimal gemessen (`vorher` 15.12., `wiederholung-baseline` 17.12., gleicher Code). Durchsatz 137,5 vs. 194,1 Anfragen/s (+41 %). Leistungsänderungen dürfen deshalb **nicht** einzelnen Maßnahmen zugeschrieben werden → Vorschlag E-015: drei Läufe je Stand, Median und Spannweite angeben. Für NFA-04 entscheidend ist ohnehin: alle Anfragen < 1 s, vorher wie nachher.
- **Werkzeugänderung E-016**: Die SQL-Komplexität berücksichtigt jetzt gelöschte Funktionen. Auf der Baseline ist das Ergebnis byte-gleich, die Vorher-Werte bleiben gültig. Offen benennen.
- **Fehllauf ehrlich dokumentieren**: Der erste Lauf am 17.12. hat versehentlich die Baseline gemessen (falscher Stand im App-Ordner). Erkannt am Commit in `meta.txt`, als Wiederholungsmessung weiterverwendet.

## 4. B-011 (#50) einordnen – Textbaustein

> Lokal erfüllt ExpenseFlow NFA-04 vorher und nachher deutlich (alle Antworten < 1 s, Maximum < 300 ms). Die Erstellergruppe berichtet in ihrem Testbericht von Kaltstarts des Cloudflare Python Workers bis 1,3 s. Diese Abweichung entsteht in der Betriebsumgebung (Start der Python-Laufzeit im Worker), nicht im Anwendungscode. Da wir laut E-008 lokal messen und nicht in der Cloud der Erstellergruppe betreiben, haben wir hierzu keine Codeänderung vorgenommen. Mögliche Maßnahmen im Betrieb wären Warmhalten oder eine andere Laufzeitumgebung.

Danach kann #50 mit Verweis auf den Bericht geschlossen werden (Teamentscheidung).

## 5. Reflexion KI-generierter Code – Belege

**Typische Schwächen, die wir gefunden haben:**

| Beobachtung | Beleg |
|---|---|
| „God Functions“: viel Logik in wenigen großen Funktionen | `ef_claims` CCN 37, `Workspace` 48, `ClaimDetail` 44 |
| Funktionierende, aber untypisierte Schnittstellen | `rpc(area, action, **jsonb)` |
| Doppelte Regeln in zwei Sprachen | 30 Tage in Python und SQL (B-009) |
| Grenzfälle bei Nebenläufigkeit | 404 statt 409 bei parallelen Genehmigungen (B-007) |
| Projekthygiene | keine Lock-Dateien, fehlende Sicherheitsheader |
| Tests vor allem als Integrations-/Browser-Skripte, wenige Unit-Tests | Abdeckung Zweige 62,5 % |
| Dokumentation des KI-Einsatzes dünn | Prompt-Protokoll nur zusammengefasst (V-07, F-1) |

**Was die KI gut gemacht hat (ausdrücklich verlangt):**

| Stärke | Beleg |
|---|---|
| Fachlich korrekt | 33/33 AK, alle Rechenfälle (FCr 1,0) |
| Sicherheit solide | Bandit 0, OSV 0, Passwörter bcrypt, Sitzung HttpOnly, Origin-Prüfung, RLS/`service_role` |
| Parallelsicherheit in der DB | Zeilensperren, Exclusion-Constraint gegen überlappende Reisen |
| Zeitzonen/Sommerzeit | sauber behandelt (eigene Auswahl bei doppelter Stunde) |
| Leistung | NFA-04 lokal mit großem Abstand erfüllt |

Kernaussage für die Folie: **KI liefert schnell korrekten, aber monolithischen Code. Die Qualitätslücke liegt in der Wartbarkeit, nicht in der Funktion.**

## 6. Reflexion eigene KI-Nutzung (Claude) – Belege

- **Nutzen**: Messaufbau, Abnahmeprüfung, Refactoring großer Mengen Code in kurzer Zeit; Tests und Nachweise gleich mitgeliefert.
- **Grenzen / was Menschen tun mussten**: Entscheidungen (Merkmale, Priorisierung, Zielarchitektur), Messungen auf dem Mac ausführen, Ergebnisse prüfen. Fehler wurden durch Messung erkannt (z. B. Lauf auf falschem Stand, Messwerkzeug zählte gelöschte Funktionen).
- **Regelkonformität**: Jede KI-Nutzung in `docs/ki-nutzung.md`, Commits mit „KI-unterstützt: Claude“. Laut Aufgabenstellung muss trotzdem jede Person ihren Code erklären können → diese Erklärseiten.
- **Lessons Learned**: Ohne automatisierte, wiederholbare Messung wäre KI-Refactoring nicht überprüfbar gewesen; die Messung war die wichtigste Investition.

## 7. Für die PM-Doku und Präsentation

- Zuständigkeiten je Person (Rahmenbedingungen III verlangt „wer war wofür verantwortlich“): siehe Tabelle in [README.md](README.md).
- Entscheidungen E-008 bis E-017 mit Status – vor der Abgabe alle „Vorschlag“ beschließen oder begründet verwerfen.
- Abgleich mit der Aufgabenstellung: `docs/00-projektmanagement/abgleich-aufgabenstellung.md`.

## Literatur (im Original prüfen)

- Fowler, M.: *Refactoring*, 2. Aufl., Addison-Wesley, 2018 (Kursliteratur) – Refactoring-Begriff, kleine Schritte, Tests als Sicherheitsnetz.
- Gamma, E.; Helm, R.; Johnson, R.; Vlissides, J.: *Design Patterns*, Addison-Wesley, 1994 – Command, Chain of Responsibility.
- Fowler, M.: *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002 – Repository.
- Feathers, M.: *Working Effectively with Legacy Code*, Prentice Hall, 2004 – Charakterisierungstests.
- Musch, O.: *Design Patterns mit Java*, Springer (Kursliteratur) – deutschsprachige Darstellung der GoF-Patterns.
- ISO/IEC 25010 und 25023 – Maß-IDs und Seitenangaben am Normtext prüfen (offen).
