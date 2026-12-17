"""Fachliche Grenzwerte an einer Stelle (Reengineering B-009, #48), KI-unterstützt: Claude.

Quelle der Wahrheit ist die Datenbank (CHECK-Bedingungen und Funktionen in `supabase/migrations/`): Sie schützt die
Daten auch bei parallelen Zugriffen. Python prüft dieselben Regeln vorab, um verständliche Feldmeldungen zu liefern
(NFA-03). Damit beide nicht auseinanderlaufen, stehen die Python-Werte hier gebündelt, und
`tests/test_rule_sync.py` vergleicht jeden Wert mit der zugehörigen Stelle in den Migrationen.
"""

from datetime import timedelta

# Dienstreise (claims): Dauer absolut gemessen, wie `end_at <= start_at + interval '720 hours'`
TRIP_MAX_DURATION = timedelta(hours=720)
DESTINATION_LENGTH = (1, 200)
PURPOSE_LENGTH = (3, 200)

# Beleg (receipts)
GROSS_CENTS_MAX = 9_999_999_999
VAT_RATES = (0, 7, 19)
FILENAME_MAX = 160

# Verpflegungspauschalen (allowance_rates)
RATE_CENTS_MAX = 1_000_000

# Organisation (cost_centers, accounts, settings)
CENTER_CODE_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9._-]{0,23}$"
CENTER_NAME_MAX = 100
ACCOUNT_NAME_MAX = 120
PERSONNEL_NO_MAX = 30
RETENTION_YEARS = (1, 99)

# Passwörter (hash_password): neue Passwörter mindestens 12 Zeichen, bcrypt verarbeitet höchstens 72 Bytes
PASSWORD_MIN_NEW = 12
PASSWORD_MAX_BYTES = 72
