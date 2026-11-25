# Prompt-Protokoll (Phase 1)

Regeln (Abschnitt 5 der Aufgabenstellung):
- Code entsteht **ausschließlich durch KI**. Keine manuellen Änderungen, Fehler nur per Prompt beheben.
- **Alle** Prompts protokollieren, wesentliche Antworten ebenfalls (z. B. Verlaufsexport).
- Keine personenbezogenen Echtdaten, keine Zugangsdaten in das KI-Werkzeug.
- Nur Konten nutzen, die mit den Hochschulvorgaben vereinbar sind.

**KI-Werkzeug:** Claude Code (Freigabe Dozent: _offen_, Generierung erfolgte am 25.11.2026 vor formeller Freigabe) · **Modell/Version:** Claude Opus 5.5

## Verfahren

1. **Branch:** `phase1/baseline`. Alle Baseline-Commits entstehen dort.
2. **Eingabe:** Erster Prompt = [startprompt.md](startprompt.md) (Spezifikation + Stack, sonst nichts). Weitere Prompts nur zur Fehlerbehebung oder zum Weitermachen.
3. **Wer promptet:** nur Luca oder Lucas, eine Sitzung zur Zeit. Wer promptet, protokolliert.
4. **Pro Sitzung:**
   - Modell/Version und Ausgangs-Commit notieren
   - Jeden Prompt **wörtlich** in `sessions/YYYY-MM-DD_NN.md` (Vorlage unten)
   - Am Ende den Verlauf exportieren (`/export` in Claude Code) nach `exports/YYYY-MM-DD_NN.txt`
   - Übersichtstabelle unten ergänzen
5. **Commits:** Claude Code committet selbst. Die Commit-Message enthält die Prompt-Nummer, z. B. `feat: Buchungslogik (P-007)`.
6. **Keine Handarbeit:** Kein Editor auf `app/` in Phase 1. Auch Tippfehler, Konfiguration und Start-Probleme werden per Prompt gelöst.
7. **Abschluss:** Tag `v0-baseline` und PR `phase1/baseline` → `main`. PDF-Export von Protokoll und App-Beschreibung für die Abgabe.

## Übersicht

| Nr. | Datum | Person | Zweck | Ergebnis / Commit |
|---|---|---|---|---|
| P-001 | 25.11.2026 | Luca Bader | Initiale Generierung aus Spezifikation ([Prompt](prompts/P-001.txt), [Sitzung](sessions/2026-11-25_01.md)) | läuft, Commit „feat(baseline) … (P-001)“ |

## Vorlage je Sitzung

```markdown
# Sitzung <NN> – <Datum> – <Person>

Werkzeug/Modell:
Ausgangs-Commit:
End-Commit:
Export: exports/<datei>

## P-<nr>
**Prompt (wörtlich):**
<...>

**Wesentliche Antwort / Aktion der KI:**
<Zusammenfassung: welche Dateien, welche Entscheidungen>

**Ergebnis:** läuft / Fehler: …
```
