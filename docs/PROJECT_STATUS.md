# Projektstatus

## Abschlusskandidat am 07.12.2026

Die menschliche Abnahme der vier Fachrollen ist dokumentiert. Max und Luca melden GO, Benny meldet 14 erfolgreiche Fälle, Lenn meldet Vorbehalte zur Darstellung von Fehlern und Sperrursachen. Die offenen Korrekturen und die Acht-Stunden-Prüfung sind im [Testbericht](TEST_REPORT.md#finale-menschliche-abnahme-am-07122026) dokumentiert. Frühere NO-GO- und Kandidatenstände unten sind historische Prüfungen.

Ausgangspunkt ist `main` nach PR #5 (`0414e4f4da74d2cc6e1b2ee6acc4a84314a8985c`). Der letzte technische Kriterienstand beträgt [33/33 Akzeptanzkriterien und 3/4 nachgewiesene NFAs](REQUIREMENTS_TRACEABILITY.md). NFA-04 bleibt bis zur Messung in Cloudflare einschließlich Kaltstart teilweise nachgewiesen. Der Feature Freeze umfasst nur FINAL-01 bis FINAL-04, ihre Nachtests und die Abschlussdokumentation. Merge, Produktionsdeployment und finaler Tag erfordern die Freigabe. Die Korrekturen benötigen keine neue Migration oder Stammdatenanwendung. [Technische Übergabe](HANDOVER.md) · [Hochschulabgabe](SUBMISSION.md).

## Stammdatenkorrektur vom 07.12.2026

Die Live-Abnahme hat eine unvollständige und fehlerhafte Konfiguration der Inlandssätze gezeigt. Die vorgesehenen Sätze sind ab 01.01.2014 12,00 € und 24,00 € sowie ab 01.01.2020 14,00 € und 28,00 €. Der aktuelle gesetzliche Satz gilt ohne jährlichen Neustart und deckt nach Rechtsstand 07.12.2026 auch 2027 ab. Für frühere Jahre liegt kein Testbedarf vor. [§ 9 Abs. 4a EStG](https://www.gesetze-im-internet.de/estg/__9.html) · [BMF zur Reform ab 2014](https://www.bundesfinanzministerium.de/Monatsberichte/2001-2016/Inhalte/Monatsbericht-Archiv-Downloads/2014/monatsbericht_2014_03_deutsch.pdf?__blob=publicationFile&v=1#page=40) · [BMF zur Erhöhung ab 2020](https://www.bundesfinanzministerium.de/Monatsberichte/2020/01/Inhalte/Kapitel-3-Analysen/3-1-steueraenderungen-2020_pdf.pdf?__blob=publicationFile&v=1#page=2)

Das Team verwendet für die gemeinsame Abnahme die stabilen Inlandssätze. Die Buchhaltung testet Satzpflege mit synthetischen Werten im isolierten Supabase-Stack. Dort sind abweichende Beträge und Stichtage reproduzierbar, ohne laufende Vorschauen anderer Teammitglieder zu beeinflussen. Die freigegebene Stammdatenkorrektur ist live. Die Projektgruppe kann die persönliche Abnahme fortsetzen. Bereits geöffnete Abrechnungsdetails einmal neu laden, damit die Vorschau die aktuellen Sätze verwendet. Für ältere Testreisen gilt weiterhin das reguläre Einreichungsfenster. [Live-Nachweis und Testumfang](TEST_REPORT.md#verpflegungspauschalen-am-07122026).

Stand 06.12.2026. Maßgeblich ist Abschnitt 4 der DHBW-Spezifikation V10. Der verbindliche fachliche Umfang besteht aus neun User Stories, 33 Akzeptanzkriterien und vier nicht-funktionalen Anforderungen. Die Spezifikation regelt zusätzlich die technischen Vorgaben, den Repository-Zugang für den Dozenten und die Anforderungen an die Projektphasen.

## Bereitgestellter Stand

- Der Release aus [PR #2](https://github.com/luzBluemlein/ExpenseFlow/pull/2) liegt auf `main` als Commit `6c4d7d3dd91122ea1f3713fd4f78f8dbd6d3ee14`. `develop` stand beim Abgleich auf `d4af1d3bd77b8a0814ceb177a35df7d2ecc5c565`. Der Dateivergleich zwischen beiden Ständen war leer.
- Der [Cloudflare-Build](https://dash.cloudflare.com/316372ca21ac3a5f10cf27971133dce6/workers/services/view/expenseflow/production/builds/dd162dbb-e2e5-4839-8f2f-05d18591341b) bestätigte Worker-Version `16cadd78-004a-4884-bdae-35558fb67f7d`. Der [Live-Smoke vom 03.12.2026](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47137160124) belegte die öffentliche Erreichbarkeit und die neuen OpenAPI-Operationen.
- Das Zielprojekt enthält alle sieben Migrationen aus `main`. Die zuletzt angewandten Versionen sind `20261203150632` und `20261203150727`. Die Freigabe umfasste bei dieser Testinstanz ausdrücklich den Release ohne vorherigen Datendump. Der Ablauf und die Wiederherstellung stehen in [DEPLOYMENT.md](DEPLOYMENT.md).
- React, TypeScript und Vite bilden die Weboberfläche. FastAPI läuft als Cloudflare Python Worker gegen Supabase PostgreSQL. [Architektur und Start](HANDOVER.md).

## Finale Abnahme

Die Abnahme am 06.12.2026 ergab 31 von 33 technisch bestätigten Akzeptanzkriterien und drei von vier technisch erfüllte NFAs. Die Empfehlung lautet **NO-GO** wegen EF-REG-01. Bei einem bestimmten Reisezeitpunkt am Tag der Winterzeitumstellung kann allein eine Änderung des Reiseanlasses die Abwesenheit und den Erstattungsbetrag ändern. Der geprüfte Anwendungscode und die Live-Konfiguration sind unverändert. Die Nachweise stehen in [TEST_REPORT.md](TEST_REPORT.md), [REQUIREMENTS_TRACEABILITY.md](REQUIREMENTS_TRACEABILITY.md) und [SECURITY_REVIEW.md](SECURITY_REVIEW.md). Die Entscheidung des Projektverantwortlichen folgt nach seiner persönlichen Abnahme.

## Release Candidate und Freigabe

Geprüfter Kandidat `cc0075c479d4a5693117048b6c164a42120d5508` auf `fix/final-release-candidate`. Die bestätigten Fehler EF-REG-01 und EF-ABN-01 sind für diesen Kandidaten korrigiert und isoliert nachgeprüft. Die Empfehlung lautet **CONDITIONAL GO**. Der Produktionsstand blieb unverändert. Eine kontrollierte Freigabe sowie der authentifizierte Live- und Geräte-Nachweis und der Cloudflare-Zielnachweis stehen aus. [Kandidatenprüfung](TEST_REPORT.md#prüfung-des-release-candidate-am-06122026).
