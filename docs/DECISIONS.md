# Technisches Entscheidungsprotokoll

## Abschlusskorrekturen

Organisationsformulare zeigen Fehler an der auslösenden Aktion und bei strukturierten Validierungsfehlern zusätzlich am Feld. Die vorhandene Formularverfolgung übernimmt Gültigkeit und Fokus. Die Anmeldung liefert einen öffentlichen Sammelhinweis und behält die technische Trennung zwischen administrativer Aktivität und temporärem Anmeldestopp. Die SQL-Berechnung der Acht-Stunden-Grenze entspricht US-04.1, daher werden nur die Regressionstests präzisiert. Dies sind technische Entscheidungen zum Abschlusskandidaten. Die Begründung der Design Patterns für das Hochschul-Reengineering ist in [SUBMISSION.md](SUBMISSION.md) als eigener Arbeitsstand erfasst.

| Zeitpunkt | Herkunft | Entscheidung | Begründung und Auswirkung |
| --- | --- | --- | --- |
| 30.11.2026 | Projektgruppe | React, TypeScript und Vite, FastAPI, PostgreSQL in Supabase, Cloudflare Workers und GitHub | FastAPI bleibt die fachliche HTTP-Grenze. |
| 30.11.2026 | Umsetzung | Ein Python Worker für die REST-API mit statischer React-SPA | Ein gemeinsamer Origin vereinfacht Sitzungen. Cloudflare dokumentiert FastAPI über ASGI und pfadabhängiges Routing. Der lokale Betrieb nutzt Uvicorn und den Vite-Proxy. |
| 30.11.2026 | Umsetzung | Anwendungsseitige Anmeldung und PostgreSQL-bcrypt | Der Password Verification Attempt Hook von gehostetem Supabase Auth verlangt Teams oder Enterprise. Der native Inaktivitätsparameter ist ab Pro verfügbar und prüft in Verbindung mit der Token-Erneuerung. Die Anwendung bildet fünf aufeinanderfolgende Fehlversuche, 15 Minuten Sperre und 30 Minuten Inaktivität unabhängig vom Tarif ab. |
| 30.11.2026 | Umsetzung | Privates Schema, FastAPI-RPCs über HTTPS und privater Storage-Bucket | PostgreSQL-Direktverbindungen würden Treiber mit zusätzlichem Pyodide-Kompatibilitätsbedarf voraussetzen. Der HTTP-Adapter nutzt in Cloudflare Fetch und lokal die Python-Standardbibliothek. |
| 30.11.2026 | Umsetzung | Eine Abrechnungszeile pro Reise, transaktionale Statusregeln und Exportläufe | PostgreSQL fängt Überlappungen, konkurrierende Statuswechsel und doppelte Exportzuordnungen ab. Ein erzeugter Export kann unter derselben ID erneut heruntergeladen werden. |
| 30.11.2026 | Umsetzung | Ganzzahlige Cent und historisierte Pauschalen | Netto und Steuer werden centgenau abgeleitet. Maßgeblich ist der am Reisetag gültige Satz. Bei Einreichung wird die Berechnung gespeichert. |
| 30.11.2026 | Umsetzung | Berlin als Fachkalender, 30 Tage als 720 Stunden, früherer Kalendertag bei Gleichstand über Mitternacht | Die Spezifikation nennt keine Zeitzone und keine Gleichstandsregel. Ein durchgehend bereister Zwischentag zählt auch bei Zeitumstellung als voller Kalendertag. Angrenzende Reiseintervalle sind zulässig. |
| 30.11.2026 | Umsetzung | Weiterleitung über aktive Vorgesetzte und Buchhaltung am Ende der Hierarchie | Im Regelfall entscheidet die direkt vorgesetzte Person. Die Buchhaltung übernimmt für die Geschäftsführung und wenn nach einer Sperre kein aktiver Vorgesetzter erreichbar ist. |
| 30.11.2026 | Umsetzung | Konfigurierbare Aufbewahrungsfrist ohne vorausgewählten Wert | Die Organisation legt die Frist fest. Der Cron löscht nach Ablauf Abrechnungs- und Belegdaten. Bis zur Konfiguration bleiben freigegebene Abrechnungen bestehen. |
| 30.11.2026 | Umsetzung | Begrenzte Multipart-Uploads bleiben im Python Worker im Speicher | Pyodide unterstützt den für ausgelagerte Upload-Dateien benötigten Threadpool nicht. Die API begrenzt sowohl deklarierte als auch tatsächlich empfangene Bytes. Der Browsertest deckt einen Upload und Download über 1 MiB ab. |
| 30.11.2026 | Umsetzung | Hosted-Migrationsversionen als Dateinamen, Korrektur der Umlaute in eigener Migration | Supabase erzeugt beim Anwenden die Versionszeitstempel. Identische Dateinamen verhindern eine erneute Ausführung durch die CLI. Die Korrekturmigration wirkt nur bei fehlerhaft übertragenen Zeichen. |

## Herstellerquellen

- [Cloudflare FastAPI](https://developers.cloudflare.com/workers/languages/python/packages/fastapi/)
- [Cloudflare statische Dateien und Routing](https://developers.cloudflare.com/workers/static-assets/binding/)
- [Supabase Auth Hooks](https://supabase.com/docs/guides/auth/auth-hooks)
- [Supabase Sitzungen](https://supabase.com/docs/guides/auth/sessions)
