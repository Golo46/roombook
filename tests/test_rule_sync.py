"""Gleichlauf der doppelt geprüften Regeln (Reengineering B-009, #48), KI-unterstützt: Claude.

Jede Regel aus src/rules.py wird mit ihrer Quelle der Wahrheit in supabase/migrations/ verglichen. Ändert jemand
nur eine Seite, schlägt dieser Test fehl.
"""
import re
import typing
import unittest
from pathlib import Path

from src import rules
from src.models import Receipt

MIGRATIONS = "\n".join(path.read_text(encoding="utf-8")
                       for path in sorted(Path(__file__).parent.parent.glob("supabase/migrations/*.sql")))


def between(column: str):
    """Grenzen einer CHECK-Bedingung `... column ... between a and b` (letzte Definition zählt)."""
    found = re.findall(rf"{column}\)?\)? between (\d+) and (\d+)", MIGRATIONS)
    if not found:
        raise AssertionError(f"Keine between-Prüfung für {column} in den Migrationen gefunden.")
    return tuple(int(value) for value in found[-1])


class RuleSyncTest(unittest.TestCase):
    def test_trip(self):
        hours = re.findall(r"end_at <= start_at \+ interval '(\d+) hours'", MIGRATIONS)[-1]
        self.assertEqual(rules.TRIP_MAX_DURATION.total_seconds(), int(hours) * 3600)
        self.assertEqual(between(r"length\(btrim\(destination"), rules.DESTINATION_LENGTH)
        self.assertEqual(between(r"length\(btrim\(purpose"), rules.PURPOSE_LENGTH)

    def test_receipt(self):
        self.assertEqual(between("gross_cents"), (1, rules.GROSS_CENTS_MAX))
        vat = re.findall(r"vat_rate in \(([\d,\s]+)\)", MIGRATIONS)[-1]
        self.assertEqual(tuple(int(value) for value in vat.split(",")), rules.VAT_RATES)
        self.assertEqual(typing.get_args(Receipt.model_fields["vat_rate"].annotation), rules.VAT_RATES)
        self.assertEqual(between(r"length\(filename"), (1, rules.FILENAME_MAX))

    def test_rates(self):
        self.assertEqual(between("partial_cents"), (0, rules.RATE_CENTS_MAX))
        self.assertIn(f"full_cents between partial_cents and {rules.RATE_CENTS_MAX}", MIGRATIONS.replace("_000", "000"))

    def test_organization(self):
        self.assertIn(f"code ~ '{rules.CENTER_CODE_PATTERN}'", MIGRATIONS)
        self.assertEqual(re.findall(r"length\(btrim\(name\)\) between (\d+) and (\d+)", MIGRATIONS)[:2],
                         [("1", str(rules.CENTER_NAME_MAX)), ("1", str(rules.ACCOUNT_NAME_MAX))])
        self.assertEqual(between(r"length\(btrim\(personnel_no"), (1, rules.PERSONNEL_NO_MAX))
        self.assertEqual(between("retention_years"), rules.RETENTION_YEARS)

    def test_password(self):
        check = (f"length(p_password) < {rules.PASSWORD_MIN_NEW} "
                 f"or octet_length(p_password) > {rules.PASSWORD_MAX_BYTES}")
        self.assertIn(check, MIGRATIONS)


if __name__ == "__main__":
    unittest.main()
