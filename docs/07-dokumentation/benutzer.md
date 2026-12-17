# Benutzerdokumentation ExpenseFlow

> Stand 17.12.2026, Entwurf (KI-unterstützt: Claude), verantwortlich: Fabian (E-013). Grundlage: Spezifikation Abschnitt 4 und die Bedienungsanleitung der Erstellergruppe (`docs/USER_GUIDE.md` im App-Stand). Das Reengineering hat die Bedienung **nicht** verändert.

## Rollen

| Rolle | Was sie tut |
|---|---|
| Mitarbeitende | erfassen Dienstreisen und Belege, reichen Abrechnungen ein |
| Vorgesetzte | genehmigen Abrechnungen der direkt zugeordneten Personen oder weisen sie zurück |
| Buchhaltung | prüft genehmigte Abrechnungen, gibt sie zur Auszahlung frei, pflegt Pauschalen, erstellt Auswertungen und Exporte |
| Administration | verwaltet Konten, Rollen, Kostenstellen, Vorgesetzte und die Aufbewahrungsfrist |

Jede Person kann unabhängig von ihrer Rolle **eigene** Dienstreisen abrechnen. Niemand kann eigene Abrechnungen genehmigen oder freigeben.

## 1. Anmelden

1. E-Mail-Adresse und Passwort eingeben, **Anmelden**.
2. Beim ersten Mal: Initialpasswort ändern (mindestens 12 Zeichen).

Gut zu wissen:
- Nach **5 Fehlversuchen** ist die Anmeldung **15 Minuten** gesperrt, die Sperre endet automatisch.
- Nach **30 Minuten ohne Aktivität** wirst du abgemeldet (auch in anderen Tabs).
- **Mein Konto**: Passwort ändern und eigene Daten als JSON-Datei herunterladen (DSGVO Art. 15/20).

## 2. Dienstreise abrechnen (alle)

1. **Meine Abrechnungen → Neue Dienstreise**.
2. Beginn und Ende (deutsche Ortszeit), Reiseziel, Anlass (3–200 Zeichen), Kostenstelle eingeben. Eine Reise dauert höchstens 30 Tage und darf sich nicht mit einer anderen eigenen Reise überschneiden.
3. Bei Übernachtung das Häkchen setzen. Unter **Gestellte Mahlzeiten erfassen** Frühstück, Mittag- oder Abendessen je Tag ankreuzen; die Pauschale wird dann gekürzt.
4. **Reise anlegen**. Es entsteht eine Abrechnung im Status **Entwurf**.

Bei der Umstellung auf Sommer-/Winterzeit fragt ExpenseFlow nach, wenn eine Uhrzeit doppelt vorkommt.

## 3. Belege erfassen

1. In der Abrechnung **Beleg hinzufügen**.
2. Datum, Kategorie (Fahrtkosten, Übernachtung, Sonstiges), Bruttobetrag in Euro, MwSt-Satz (0, 7 oder 19 %).
3. Datei hochladen: **PDF, JPG oder PNG, höchstens 5 MB**. Andere Dateien werden abgewiesen, auch wenn nur die Endung passt.
4. Früh gekaufte Fahrkarten als **Fahrkarte** markieren (bis 90 Tage vor Reisebeginn erlaubt).

Netto und MwSt werden centgenau berechnet. Belege lassen sich bearbeiten oder entfernen, solange die Abrechnung im Entwurf oder zurückgewiesen ist.

## 4. Einreichen

**Abrechnung einreichen** ist möglich nach Reiseende und höchstens sechs Monate danach. Ist der Knopf gesperrt, steht darüber der Grund (z. B. offene Bearbeitung, Reise noch nicht beendet, fehlender Pauschalensatz).

Statusablauf: **Entwurf → Eingereicht → Genehmigt → Freigegeben**. Aus „Eingereicht“ oder „Genehmigt“ kann eine Abrechnung **zurückgewiesen** werden; dann kann sie bearbeitet und erneut eingereicht werden. Jeder Wechsel steht im **Verlauf** mit Zeit, Person und ggf. Begründung.

## 5. Genehmigen (Vorgesetzte)

1. **Postfach** öffnen, Abrechnung auswählen.
2. Reise, Belege und Pauschalen prüfen.
3. **Genehmigen** – oder Begründung eintragen und **Zurückweisen** (ohne Begründung nicht möglich).

Hat eine andere Sitzung den Vorgang inzwischen bearbeitet, erscheint „wurde inzwischen bereits bearbeitet“ – Übersicht neu laden.

## 6. Prüfen, freigeben, auswerten (Buchhaltung)

- **Postfach**: genehmigte Abrechnungen mit Belegdateien prüfen, **Zur Auszahlung freigeben** oder begründet zurückweisen. Abrechnungen der Geschäftsführung genehmigt die Buchhaltung.
- **Verpflegungspauschalen**: Teil- und Vollsatz mit Gültigkeitsdatum pflegen. Maßgeblich ist der Satz am jeweiligen Reisetag.
- **Auswertung und Export**: Kosten je Kostenstelle und Kategorie für einen Zeitraum (nach Freigabedatum), als CSV herunterladen. **Neuen Export erzeugen** erstellt die CSV für die Finanzbuchhaltung; jede Abrechnung wird genau einmal exportiert.

## 7. Verwaltung (Administration)

- **Organisation → Konto anlegen**: Name, E-Mail (eindeutig), Personalnummer (eindeutig), Kostenstelle, Rolle, vorgesetzte Person, Initialpasswort.
- Konten **deaktivieren**: Die Person kann sich nicht mehr anmelden; wartende Genehmigungen gehen an deren vorgesetzte Person über.
- Es muss immer mindestens ein aktives Administrationskonto geben; Vorgesetzten-Zuordnungen dürfen keinen Kreis bilden.
- **Kostenstellen** anlegen, umbenennen, deaktivieren.
- **Aufbewahrung**: Frist in Jahren ab Ende des Freigabejahres. Danach werden freigegebene Abrechnungen samt Belegen automatisch gelöscht. Konten mit noch aufzubewahrenden Abrechnungen können nur gesperrt, nicht gelöscht werden.

## 8. Häufige Meldungen

| Meldung | Bedeutung / was tun |
|---|---|
| „Anmeldung fehlgeschlagen …“ | Zugangsdaten prüfen; nach 5 Fehlversuchen 15 Minuten warten |
| „Die Abrechnung wurde inzwischen geändert …“ | jemand anderes hat gespeichert – neu laden und prüfen |
| „… wurde inzwischen bereits bearbeitet“ | Vorgang wurde parallel entschieden – Übersicht neu laden |
| „Der Zeitraum überschneidet sich …“ | es gibt schon eine eigene Reise in diesem Zeitraum |
| „Für mindestens einen Reisetag fehlt ein gültiger Pauschalensatz.“ | Buchhaltung muss den Satz pflegen |
