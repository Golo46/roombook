# Testbericht

Stand 30.11.2026. Alle Testfälle verwenden synthetische Daten. Ausgeführte Komponentenprüfungen belegen die jeweils getesteten Funktionen. Für die Abnahme der vollständigen Anwendung sind Build-, Laufzeit- und Integrationstests erforderlich.

| Gegenstand und Bezug | Prüfung, Erwartung und Ergebnis | Status |
| --- | --- | --- |
| Formate, Datum und Werte, US-01, US-02, US-03, US-06, NFA-03 | 12 Python-Tests über `unittest` für Modellvalidierung, Passwort-/E-Mail-Eingaben, Dateisignaturen und Größe, Berliner Zeitzone, CSV-Ausgabe und Supabase-Gateway mit simuliertem Transport. Alle 12 bestanden. | Bestanden |
| Beträge und Berlin-Zeit, US-02, US-03 | Zwei Tests der TypeScript-Funktionen mit Node 24. Geldbeträge auf ganze Cent und Sommer-/Winterzeiten einschließlich übersprungener Uhrzeit wie erwartet. | Bestanden |
| Quelltext und Konfiguration | Python-Bytecode-Kompilierung und JSON-Parsing der Build-Konfigurationen. | Bestanden |
| TypeScript-Typprüfung, Vite-Build | `npm run build` erfordert npm und installierte Abhängigkeiten. Beides war in der Ausführungsumgebung nicht verfügbar. | Nicht ausgeführt |
| PostgreSQL und Regeln, US-01–US-09 | `tests/db.sql` prüft Migrationsergebnis, Rechte, Passwortwechsel, Sperre, Organisation, Überlappung, Centwerte, Pauschalen, Zuständigkeit, Status, Export und Löschung. PostgreSQL und eine lokale Supabase-Instanz standen nicht zur Verfügung. | Nicht ausgeführt |
| Desktop, Tablet und API, NFA-01–03 | Playwright-Fälle für Anmeldung, Reiseerfassung und einen falsch deklarierten Beleg. Kein vollständiger Frontend-/Backend-Stack und keine Projektzugriffe in dieser Umgebung. FastAPI-Serverstart und ausgelieferte OpenAPI sind ebenfalls offen. | Nicht ausgeführt |
| Antwortzeit, NFA-04 | Synthetische DB-Fixture mit 300 Konten und 10.000 Abrechnungen, HTTP-Messung von Übersichten und Statuswechseln mit Maximalwert gegen <1.000 ms. | Nicht ausgeführt |
| Bereitstellung und Cron | Worker-Build, Upload, Storage, Abruf, Löschung und Projekt-URL gegen die freigegebene Entwicklungsinstanz prüfen. Repository und Projekt waren nicht erreichbar. | Nicht ausgeführt |

FastAPI und weitere Abhängigkeiten konnten aus der lokalen Ausführungsumgebung nicht über PyPI installiert werden. Der Diagnoseaufruf meldete DNS-Auflösungsfehler. Das lokale npm-Paketarchiv enthielt die benötigten Pakete nicht. Python-Komponententests liefen mit dem vorhandenen Python-Runtime-Bundle und dessen Pydantic. Der Datenbanktransport wurde dabei simuliert.

## Wiederholung im vollständigen lokalen Stack

1. Anwendung nach dem README starten. Für den SQL-Test die leere lokale Testdatenbank mit allen Migrationen verwenden.

   ~~~powershell
   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f tests/db.sql
   ~~~

2. Für den Browsertest ein synthetisches Konto mit bereits geändertem Initialpasswort verwenden. Die Testwerte als `EXPENSEFLOW_E2E_EMAIL` und `EXPENSEFLOW_E2E_PASSWORD` in die lokale Prozessumgebung laden, dann `npx playwright install chromium` und `npm run test:e2e` ausführen. Für eine vollständige Abnahme zusätzlich genehmigen, freigeben, CSV- und JSON-Dateien öffnen und einen abgelaufenen Beleg tatsächlich aus Storage entfernen.
3. Lasttests auf einer separaten leeren lokalen Datenbank mit angewandten Migrationen ausführen. `tests/benchmark_seed.sql` erzeugt die Lasttestdaten. `uv run python -m scripts.benchmark` misst parallel Übersichten einer Führungskraft und vier Mitarbeitenden und anschließend 30 Statuswechsel. In der Auswertung Umgebung, Median, p95 und Maximalwert festhalten. Kaltstarts und Hosting-Latenz zusätzlich in der freigegebenen Zielumgebung prüfen.

   ~~~powershell
   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f tests/benchmark_seed.sql
   uv run python -m scripts.benchmark
   ~~~
