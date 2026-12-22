# Lucas – Oberfläche (React)

> KI-unterstützt (Claude). PR #55 (Befunde #41 B-002, #42 B-003 Teil `api.ts`). Lies diese Seite zusammen mit dem PR-Diff.

## Das Bild in einem Satz

Drei Komponenten haben vorher **alles gleichzeitig** gemacht: Daten laden, Zustand halten, Browser-Verlauf steuern und die Oberfläche zeichnen. Wir haben sie nach dem Muster **Container/Presentational + Custom Hooks** aufgeteilt: Hooks laden und merken sich Dinge, kleine Komponenten zeichnen nur, und eine dünne Komponente setzt alles zusammen. **Was man im Browser sieht, ist exakt gleich geblieben.**

## Vorher → Nachher

| Vorher | CCN | Nachher (Dateien) |
|---|---|---|
| `main.tsx: Workspace` | 48 | `workspace.tsx` (zusammensetzen), `workspaceHooks.ts` (Laden, Verlauf), `workspaceRules.ts` (Navigation, Titel), `layout.tsx` (Seitenleiste, Kopfzeile), `pages.tsx` + `claimPages.tsx` (welcher Inhalt bei welcher Adresse) |
| `main.tsx: App` | – | `main.tsx` (nur noch 10 Zeilen), `appSession.ts` (Sitzung, 30-Minuten-Timeout), `account.tsx` (Login, Passwort) |
| `claims.tsx: ClaimDetail` | 44 | `claimDetail.tsx` (vier Abschnitte), `claimRules.ts` (wer darf was, warum kann ich nicht einreichen) |
| `claims.tsx: TripForm`, `BerlinTimeField` | 13, 12 | `tripForm.tsx` (Zeitfeld, Mahlzeitentabelle, Formular) |
| `organization.tsx: Organization` | 34 | `organization.tsx` (Hooks + Zusammensetzen), `adminForms.tsx` (Tabellen und Formulare) |
| `api.ts: api` | 19 | dieselbe Datei, in fünf kleine Funktionen zerlegt |
| `api('/claims/' + id + …)` überall in Komponenten | – | `endpoints.ts`: typisierte Funktion je Endpunkt (`claimsApi.transition(claim, …)`), PR #57 |

| Maß | vorher | nachher |
|---|---|---|
| TypeScript-Funktionen mit CCN > 10 | 9 (max 48) | **0** |
| Module mit Fan-out ≤ 5 und ohne Zyklus (MMo-1-G) | 6 von 7 | **21 von 21** |
| Frontend-Unit-Tests | 5 | 11 |
| Browser-Tests (Playwright, Desktop + Tablet) | 20 | 32, alle grün – die 12 neuen laufen auch gegen die Baseline grün |

## Das Muster: Container/Presentational + Custom Hooks

- **Presentational** (nur Darstellung): bekommt Daten und Funktionen als Props, hat kaum Zustand. Beispiele: `Sidebar`, `PageHeader`, `AccountTable`, `ReceiptRow`, `SubmitAction`.
- **Custom Hook** (Logik ohne Darstellung): eine `useXyz()`-Funktion, die `useState`/`useEffect` bündelt. Beispiele: `useClaimRows` (Liste laden), `useWorkspaceRoute` (Adresse und Vor/Zurück), `useAppSession` (Anmeldung und Timeout), `useAdminSave` (Speichern mit Meldung).
- **Container** (zusammensetzen): ruft Hooks auf und reicht die Ergebnisse an Presentational-Komponenten weiter. Beispiele: `Workspace`, `ClaimDetail`, `Organization`.
- **Regeln ohne React** (`claimRules.ts`, `workspaceRules.ts`): reine Funktionen, die man direkt mit `node:test` prüfen kann.
- **Typisierte Endpunkte** (`endpoints.ts`): Komponenten rufen `claimsApi.get(id)` oder `adminApi.saveRate(rate)` statt Pfade als Text zusammenzubauen – das Gegenstück zum Repository im Backend. Ein Test prüft, dass alle 18 Aufrufe dieselben Anfragen schicken wie vorher.

## So liest du den neuen Code (Reihenfolge)

1. `main.tsx` → `App`: Sitzung holen, dann Login **oder** Arbeitsbereich.
2. `workspace.tsx` → `Workspace`: oben die Hooks (Adresse, Kostenstellen, Liste, Detail), unten das Layout.
3. `workspaceHooks.ts` → `useWorkspaceRoute`: Hier steckt die ganze Browser-Verlauf-Logik (Vor/Zurück, „ungespeicherte Änderungen verwerfen?“).
4. `pages.tsx` → `PageContent`: entscheidet, was in der Hauptfläche steht. Gleiche Reihenfolge wie vorher im großen `? :`-Ausdruck.
5. `claimDetail.tsx` → `ClaimDetail`: vier Abschnitte `TripSection`, `ReceiptsSection`, `CostSection`, `HistorySection`.

## Feinheiten, die du kennen solltest

- **Zustand bleibt, wo er hingehört.** Filter und Seitenposition der Listen liegen in `useListState` innerhalb von `Workspace`. Würden sie in der Listenkomponente liegen, wären sie beim Öffnen einer Abrechnung und Zurückgehen weg – in der Baseline bleiben sie erhalten, also bei uns auch.
- **`emptyFilters` ist ein gemeinsames Objekt** (`claimRules.ts`). „Filter zurücksetzen“ übergibt genau dieses Objekt. Mit einer Kopie würde React eine Änderung erkennen und die Liste unnötig neu laden.
- **Gleiche HTML-Struktur.** Komponenten erzeugen kein zusätzliches HTML. Deshalb greifen CSS und alle bestehenden Browser-Tests unverändert.
- **Module, die `node:test` lädt, importieren mit `.ts`-Endung** (`'./api.ts'`), weil Node sonst die Datei nicht findet. Komponenten (`.tsx`) importieren ohne Endung (Vite).

## Zeigen (Code-Stellen)

| Was | Wo |
|---|---|
| Vorher: Workspace mit allem | `git show v0-baseline-extern:frontend/main.tsx` |
| Nachher: Workspace als Container | `frontend/workspace.tsx` |
| Ein Custom Hook | `frontend/workspaceHooks.ts`, `useClaimRows` |
| Presentational-Komponente | `frontend/layout.tsx`, `Sidebar` |
| Regeln ohne React + Test | `frontend/claimRules.ts` und `tests/frontend.test.mjs` |
| Browser-Test, der Baseline und neu vergleicht | `tests/browser/ui-reengineering.spec.ts` |

## In 2 Minuten erklärt

„Die KI hat die Oberfläche in drei sehr große Komponenten geschrieben – `Workspace` hatte eine Komplexität von 48. Darin waren Laden, Zustand, Browser-Verlauf und Darstellung gemischt. Wir haben das nach dem Muster Container/Presentational mit Custom Hooks aufgeteilt: Hooks kümmern sich um Daten und Abläufe, kleine Komponenten zeichnen nur, und der Container verbindet beides. Die Regeln, wer was darf, sind reine Funktionen und werden direkt getestet. Jetzt hat keine Funktion mehr eine Komplexität über 10 und kein Modul mehr als fünf Abhängigkeiten. Dass sich für die Nutzerinnen nichts geändert hat, zeigen 32 Browser-Tests auf Desktop und Tablet, und die neuen davon laufen auch gegen die alte Oberfläche grün.“

## Fragen des Dozenten

| Frage | Antwort |
|---|---|
| Warum Hooks und nicht Klassen/Redux? | Die Baseline nutzt Funktionskomponenten. Hooks sind der Standardweg, Logik aus Komponenten herauszulösen, ohne neue Bibliothek. Redux wäre eine Neuentwicklung der Zustandsverwaltung. |
| Woher wisst ihr, dass die Oberfläche gleich aussieht? | Gleiche HTML-Struktur. Die bestehenden Playwright-Tests der Erstellergruppe und unsere zusätzlichen Tests laufen alle grün, auch auf dem Tablet. |
| Sind das nicht einfach mehr Dateien? | Ja, 21 statt 7 Module, aber jedes hat eine Aufgabe und höchstens fünf Abhängigkeiten. Wer den Belegdialog ändern will, öffnet `receiptForm.tsx` und muss den Rest nicht verstehen. |
| Warum gibt es `endpoints.ts`? | Vorher standen Pfade wie `'/claims/' + id + '/transitions?revision=…'` in den Komponenten. Ein Tippfehler fiel erst im Betrieb auf. Jetzt gibt es eine typisierte Funktion je Endpunkt, wie das Repository im Backend. |
| Warum ist `api.ts` jetzt anders? | `api()` hat Anfrage bauen, Fehler übersetzen und Sitzung pflegen in einer Funktion gemacht (CCN 19). Jetzt ist jeder Schritt eine eigene Funktion. `errorFromResponse` ist exportiert und getestet. |
| Was würdet ihr als Nächstes tun? | Komponententests mit React Testing Library für die Hooks; im Projektumfang haben wir das über Browser-Tests abgedeckt. |
