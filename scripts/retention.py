"""Run the same retention task locally that Cloudflare runs via Cron."""

import asyncio

from src.api import scheduled_cleanup
from src.gateway import Settings, Supabase


if __name__ == "__main__":
    asyncio.run(scheduled_cleanup(Supabase(Settings.local())))
