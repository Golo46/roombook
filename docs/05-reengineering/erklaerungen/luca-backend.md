# Luca – Datenbank, Python-API, Messung

> KI-unterstützt (Claude). PRs: #52, #53 (SQL), #54 (Python), #56 (Regeln, Tests); Commits `0f01ea1`, `2be6c03`, `035870a`.

## Das Bild in einem Satz

Die Fachlogik von ExpenseFlow sitzt in PostgreSQL-Funktionen. Wir haben sie **nicht neu geschrieben**, sondern **zerlegt**: Statt einer Riesenfunktion mit zehn Aktionen gibt es jetzt eine kleine Funktion pro Aktion. Python ruft diese über **typisierte Methoden** auf statt über Textnamen.

## Vorher → Nachher

```
VORHER                                            NACHHER
Route ──► gateway.rpc("claims","create",…) ─┐     Route ──► ClaimRepository.create(trip) ──► ef_claim_create
                                            │            └─► Command (z. B. SaveReceipt) ──┘
                                            ▼
                               public.ef_claims(p_action, …)          10 kleine Funktionen ef_claim_*
                               if p_action = 'list' …                 + Hilfsfunktionen claim_for_change,
                               if p_action = 'create' …               submission_allowances, assert_may_decide …
                               … (CCN 37)                             (höchste CCN: 8)
```

| Maß | vorher | nachher |
|---|---|---|
| SQL-Funktionen mit CCN ≤ 10 | 79,2 % (max 37) | 94,4 % (max 16 = `ef_identity`, bewusst gelassen) |
| Python-Funktionen mit CCN ≤ 10 | 97,6 % (`gateway.request` 31) | 100 % |
| Ruff-Verstöße | 8 | 0 |
| Fehlerquote Lasttest | 0,06 % (404 bei parallelen Genehmigungen) | 0 % |

## 1. B-001: SQL-Dispatcher zerlegt (#52, #53)

**Problem:** `ef_claims` war eine einzige Funktion, die über `if p_action = 'list'`, `'create'`, `'transition'` … zehn verschiedene Dinge tat. Über 20 lokale Variablen wurden von allen Aktionen geteilt. Jede Änderung an „Beleg löschen“ berührte auch „Genehmigen“.

**Lösung:** Neue Migration `20261217120000_claim_operations.sql`. Für jede Aktion gibt es eine eigene Funktion (`ef_claim_list`, `ef_claim_create`, …). Was mehrere Aktionen brauchen, steht in kleinen Hilfsfunktionen:

| Hilfsfunktion | Aufgabe |
|---|---|
| `claim_for_read` | Abrechnung laden, Leserecht prüfen, sonst 404 |
| `claim_for_change` | Abrechnung **sperren** (`for update`), Recht und Revision prüfen, **B-007-Fix** |
| `submission_allowances` | Einreichen erlaubt? (Reiseende, 6-Monats-Frist, Pauschalensatz vorhanden) |
| `assert_may_decide` / `assert_may_release` | Darf diese Person genehmigen / freigeben? |
| `prepare_receipt` / `finish_receipt_change` | Gemeinsame Schritte beim Beleg speichern |

Die alten Migrationen bleiben unverändert (Historie), die neue löscht am Ende den Dispatcher (`drop function public.ef_claims`). `ef_admin` genauso in `20261217130000_admin_operations.sql`.

**Warum nicht nach Python verschieben?** Das wäre eine Neuentwicklung (verboten) und würde die Stärke der Baseline aufgeben: Die Datenbank schützt die Regeln mit Sperren und Constraints auch bei parallelen Zugriffen. Die Messung hat gezeigt: **Die Logik ist korrekt (33/33 AK), nur ihre Form ist schlecht wartbar.**

## 2. B-007: 409 statt 404 (#52)

**Problem:** Zwei Browser-Tabs derselben Vorgesetzten klicken gleichzeitig „Genehmigen“.

1. Tab A sperrt die Zeile und genehmigt → Status `approved`.
2. Tab B hat auf die Sperre gewartet, liest jetzt `approved`.
3. Die Leseregel `may_read()` sagt: Vorgesetzte sehen nur **eingereichte** Abrechnungen → `false`.
4. Ergebnis für Tab B: **404 „nicht gefunden“** – obwohl die Abrechnung existiert und eben noch angezeigt wurde.

**Lösung** (`claim_for_change`, Zeile ~33): Wenn die Person nicht mehr lesen darf, aber **die zuständige Person war** (`approver_id = p_actor.id`), dann **409 „wurde inzwischen bereits bearbeitet“**. Fremde bekommen weiter 404, es wird also nichts verraten.

**Nachweis:** `tests/parallel_transition.sh` startet zwei echte Datenbank-Sitzungen gleichzeitig. Baseline: 200 + 404. Nachher: 200 + 409, genau ein Verlaufseintrag. Im Lasttest (`zwischen-2`) Fehlerquote 0 %.

## 3. B-008: Repository + Command in Python (#54)

**Problem:** `rpc("claims", "create", token, **payload)` – Bereich und Aktion als Text, Nutzdaten als beliebiges Dictionary. Ein Tippfehler fällt erst zur Laufzeit in der Datenbank auf.

**Repository** (`src/repositories.py`): Pro SQL-Operation eine Methode mit Typen, z. B. `ClaimRepository.transition(claim_id: UUID, revision: int | None, transition: Transition)`. Die Routen kennen nur noch diese Methoden.

**Command** (`src/commands.py`): Anwendungsfälle mit eigener Logik sind eigene Klassen mit `execute()`:
- `SaveReceipt`: Belegangaben prüfen → Dateiname/Dateityp prüfen → Ablage reservieren → hochladen → speichern.
- `ListClaims`: Zeitraum prüfen, dann Liste laden.
- `SaveCenter` / `SaveRate`: Adresse und Inhalt müssen zusammenpassen.

Commands kennen nur Repositories → in `tests/test_commands.py` **ohne Datenbank** getestet (Fake-Gateway zeichnet die Aufrufe auf).

**Feinheit, die man erklären können sollte:** Das Repository liest die Sitzung erst beim Aufruf (`lambda: token(request)`). Warum? In der Baseline kam bei „Enddatum vor Startdatum“ **422**, auch ohne Anmeldung. Hätten wir die Sitzung sofort geprüft, käme 401 – ein bestehender Test hat das bemerkt.

## 4. B-003: Gateway mit Chain of Responsibility (`035870a`)

`Supabase.request` (CCN 31) machte alles: URL, Header, Transport, Fehler übersetzen. Jetzt fragt `_error` eine **Kette** von Übersetzern nacheinander: `_business_error` (fachliche Fehler „409|…“) → `_constraint_error` (Datenbankregeln) → `_storage_error` (Dateien) → sonst 502. Der erste, der zuständig ist, liefert den Fehler. Neuer Fehlertyp = neues Kettenglied, keine Änderung an den anderen. Verhalten alt/neu in 319 Fällen gleich (`tests/test_gateway.py`).

## 5. Sicherheit (#44, #45)

- **Lock-Dateien** (`uv.lock`, `package-lock.json`, `bun.lock`): Jede Installation bekommt exakt dieselben Paketversionen. Ohne sie könnte eine kompromittierte neue Version unbemerkt hineinrutschen (Lieferkette).
- **Sicherheitsheader**: Permissions-Policy, Cross-Origin-Opener/Resource-Policy. ZAP-Warnungen niedrig 3 → 1 (die übrige betrifft nur das Werkzeug selbst).

## Zeigen (Code-Stellen)

| Was | Wo |
|---|---|
| Alter Dispatcher (zum Vergleich) | `supabase/migrations/20261203150727_claim_revision_and_organization_status.sql`, `ef_claims` |
| Neue Einzelfunktionen | `supabase/migrations/20261217120000_claim_operations.sql` |
| B-007-Fix | dieselbe Datei, `claim_for_change` |
| Paralleltest | `tests/parallel_transition.sh` |
| Aufruf ohne Dispatcher | `src/gateway.py`, `_rpc_call` |
| Repository | `src/repositories.py` |
| Command | `src/commands.py`, `SaveReceipt.execute` |
| Chain of Responsibility | `src/gateway.py`, `Supabase._error` |

## In 2 Minuten erklärt

„Die Baseline hatte ihre Geschäftslogik korrekt, aber in wenigen Riesenfunktionen in der Datenbank – `ef_claims` hatte eine Komplexität von 37. Wir haben sie per Migration in eine Funktion pro Aktion zerlegt, ohne die Regeln anzufassen. Dass das Verhalten gleich geblieben ist, zeigen die 33 Akzeptanzkriterien, die vorher und nachher automatisch über die API geprüft werden. Dabei haben wir auch einen echten Fehler behoben: Bei gleichzeitigen Genehmigungen kam ‚nicht gefunden‘ statt ‚wurde bereits bearbeitet‘. In Python haben wir zwischen Routen und Datenbank ein Repository mit typisierten Methoden und Commands für die Anwendungsfälle eingezogen. Die lassen sich jetzt ohne Datenbank testen.“

## Fragen des Dozenten

| Frage | Antwort |
|---|---|
| Ist das nicht eine Neuentwicklung? | Nein. Regeln, Datenmodell, Sperren, Meldungstexte und REST-API sind unverändert (OpenAPI byte-gleich). Wir haben nur die Struktur geändert – Refactoring im Sinne von Fowler. |
| Warum bleibt die Logik in der Datenbank? | Weil sie dort korrekt und parallelsicher ist (Zeilensperren, Exclusion-Constraint gegen überlappende Reisen). Ein Umzug hätte Risiko ohne Nutzen gebracht und Regeln verdoppelt. |
| Wie wisst ihr, dass nichts kaputt ist? | 33/33 AK über die API vor und nach jeder Änderung, SQL-Testsuite, Upgrade-Test, Paralleltest, Unit-Tests, Browser-Tests. |
| Warum ist `ef_identity` noch 16? | Liegt unter 20, enthält die Anmeldung mit Sperrlogik (sicherheitskritisch). Bewusst nicht angefasst, um kein Risiko einzugehen. |
| Was ist der Unterschied zwischen Command und Repository? | Repository = **wie** kommt man an die Daten (eine Methode pro Operation). Command = **was** passiert in einem Anwendungsfall (Prüfen, Reihenfolge, mehrere Repository-Aufrufe). |
| Warum 409 und nicht 404? | 404 heißt „gibt es nicht“, das war falsch. 409 heißt „Konflikt mit dem aktuellen Stand“ – genau das ist passiert. Die Oberfläche kann dann „bitte neu laden“ anzeigen (NFA-03). |
