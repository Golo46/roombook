# Prompt-Protokoll (Phase 1)

Regeln (Abschnitt 5 der Aufgabenstellung):
- Code entsteht **ausschließlich durch KI**. Keine manuellen Änderungen – Fehler nur per Prompt beheben.
- **Alle** Prompts protokollieren, wesentliche Antworten ebenfalls (z. B. Verlaufsexport).
- Keine personenbezogenen Echtdaten, keine Zugangsdaten in das KI-Werkzeug.
- Nur Konten nutzen, die mit den Hochschulvorgaben vereinbar sind.

**KI-Werkzeug:** _tbd (mit Dozent abgestimmt am …)_ · **Modell/Version:** _tbd_

## Ablage

- `sessions/YYYY-MM-DD_<nr>_<kurz>.md` – je Sitzung eine Datei (Vorlage unten)
- `exports/` – Rohexporte des Verlaufs (z. B. JSONL/Markdown-Export des Tools)
- Übersichtstabelle unten fortlaufend pflegen

## Übersicht

| Nr. | Datum | Person | Zweck | Ergebnis / Commit |
|---|---|---|---|---|
| P-001 | | | Initiale Generierung aus Spezifikation | |

## Vorlage je Sitzung

```markdown
# Sitzung <nr> – <Datum> – <Person>

Werkzeug/Modell:
Ausgangs-Commit:
End-Commit:

## P-<nr>
**Prompt:**
<wörtlich>

**Wesentliche Antwort / Aktion der KI:**
<Zusammenfassung oder Auszug>

**Ergebnis:** läuft / Fehler: …
```
