# Startprompt Phase 1 (P-001), Entwurf

> **Status: final bis auf Dozenten-Freigabe.** Nutzung erst nach Freigabe des KI-Werkzeugs durch den Dozenten (Abschnitt 5: „vorher mit dem Dozenten abzustimmen“).
>
> Bewusst **minimal**: nur Spezifikation, Stack und die Vorgaben zum Starten. Keine Hinweise auf gute Architektur, Patterns, Tests oder Sicherheit. Die Baseline soll zeigen, was die KI aus der Spezifikation allein macht. Genau das wird in Phase 2 bewertet.

---

```text
Erstelle im Ordner app/ eine lauffähige Webanwendung nach der folgenden Spezifikation.

Technische Rahmenbedingungen (Entscheidung der Projektgruppe):
- Backend: Java 21, Spring Boot 3, Maven
- Datenbank: PostgreSQL 16
- Frontend: serverseitig gerendert mit Thymeleaf
- Start der gesamten Anwendung inkl. Datenbank mit `docker compose up` aus dem Ordner app/
- Lege eine kurze README in app/ mit Start-Anleitung und den Zugangsdaten eines initialen Admin-Kontos an (nur Testdaten)

Spezifikation:

<<< Inhalt von docs/01-spezifikation/roombook-spezifikation.md ab „RoomBook ist eine webbasierte Anwendung …“ unverändert einfügen >>>
```

---

Offene Punkte vor Freigabe:
- [x] Stack bestätigt (E-003)
- [ ] Werkzeug freigegeben (E-004, Frage 1 an Dozent)
- [ ] Frage 8 an Dozent geklärt (Stack/Startvorgaben mitgeben erlaubt?)
