from js import Object, Uint8Array, fetch
from pyodide.ffi import to_js
from starlette.formparsers import MultiPartParser
from workers import WorkerEntrypoint, asgi

from src.api import MAX_MULTIPART_BYTES, app, scheduled_cleanup
from src.gateway import GatewayError, Settings, Supabase

# Pyodide cannot run the threadpool used when a parsed upload spills to disk.
# The ASGI middleware bounds the total request before the parser can exceed this.
MultiPartParser.spool_max_size = MAX_MULTIPART_BYTES


async def worker_http(url, method, headers, body):
    try:
        # Older compatibility dates support manual redirects. The gateway rejects 3xx responses.
        options = {"method": method, "headers": headers, "redirect": "manual"}
        if body is not None:
            options["body"] = Uint8Array.new(to_js(body))
        response = await fetch(url, to_js(options, dict_converter=Object.fromEntries))
        response_body = await response.arrayBuffer()
        return response.status, Uint8Array.new(response_body).to_py().tobytes()
    except Exception as error:
        raise GatewayError(503, "Der Datendienst ist vorübergehend nicht erreichbar.") from error


class Default(WorkerEntrypoint):
    def service(self):
        return Supabase(Settings(
            getattr(self.env, "SUPABASE_URL", "") or "",
            getattr(self.env, "SUPABASE_SECRET_KEY", "") or "",
            getattr(self.env, "APP_ORIGIN", None),
        ), worker_http)

    async def fetch(self, request):
        async def allow_login():
            ip = request.headers.get("CF-Connecting-IP")
            if not ip:
                return True
            result = await self.env.LOGIN_LIMIT.limit(to_js({"key": ip}, dict_converter=Object.fromEntries))
            return bool(result.success)

        async def configured_app(scope, receive, send):
            scope["ef_gateway"] = self.service()
            scope["ef_login_rate_limit"] = allow_login
            await app(scope, receive, send)

        return await asgi.fetch(configured_app, request, self.env)

    async def scheduled(self, _controller, _env, _ctx):
        await scheduled_cleanup(self.service())
