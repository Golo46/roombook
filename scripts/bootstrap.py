"""Create the first administration account in an empty ExpenseFlow database."""

import argparse
import asyncio
from getpass import getpass

from src.domain import normalized_email, password_size
from src.gateway import GatewayError, Settings, Supabase


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--remote", action="store_true", help="Use the configured hosted project intentionally.")
    arguments = parser.parse_args()
    settings = Settings.local()
    if not arguments.remote and not settings.url.startswith(("http://127.0.0.1:", "http://localhost:")):
        parser.error("Für ein gehostetes Projekt ist --remote erforderlich.")
    if arguments.remote and settings.url != "https://pagshqorbvymrcwnpibf.supabase.co":
        parser.error("Für ExpenseFlow ist nur die bestätigte Supabase-Entwicklungsinstanz vorgesehen.")
    try:
        first_password = password_size(getpass("Initialpasswort (mindestens 12 Zeichen): "), 12)
        if getpass("Initialpasswort wiederholen: ") != first_password:
            parser.error("Die Passwörter stimmen nicht überein.")
        result = await Supabase(settings).rpc(
            "identity", "bootstrap", email=normalized_email(input("E-Mail-Adresse: ")),
            name=input("Anzeigename: ").strip(), personnel_no=input("Personalnummer: ").strip(),
            cost_center=input("Kostenstellennummer: ").strip(),
            cost_center_name=input("Kostenstellenbezeichnung: ").strip(), password=first_password,
        )
        print("Erstes Administrationskonto eingerichtet:", result["id"])
    except (GatewayError, ValueError) as error:
        parser.exit(1, str(error) + "\n")


if __name__ == "__main__":
    asyncio.run(main())
