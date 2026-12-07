"""
Milkyway ASGI entrypoint for Render / uvicorn.

Routes:
  /mcp  and  /mcp/*  -> authenticated MCP Streamable HTTP
  everything else   -> Flask (dashboard + OAuth)

Unauthenticated MCP requests receive an OAuth 401 challenge so Claude
detects the connector as requiring sign-in.
"""
from __future__ import annotations

import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path

from starlette.applications import Starlette
from starlette.types import ASGIApp, Receive, Scope, Send

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app import app as flask_app
from routes.oauth import oauth_bp

if "oauth" not in flask_app.blueprints:
    flask_app.register_blueprint(oauth_bp)

from core.oauth_store import ensure_oauth_tables, get_user_for_token
from mcp_milkyway.context import set_user

ensure_oauth_tables()

from mcp_milkyway.server import create_mcp_asgi_app, mcp as mcp_server

try:
    from a2wsgi import WSGIMiddleware
except ImportError:
    from starlette.middleware.wsgi import WSGIMiddleware

mcp_raw = create_mcp_asgi_app(path="/mcp")
flask_asgi = WSGIMiddleware(flask_app)


def _is_mcp(path: str) -> bool:
    return path == "/mcp" or path.startswith("/mcp/")


def _public_base(scope: Scope) -> str:
    configured = os.environ.get("PUBLIC_BASE_URL") or os.environ.get("RENDER_EXTERNAL_URL")
    if configured:
        return configured.rstrip("/")
    headers = {
        k.decode("latin1").lower(): v.decode("latin1")
        for k, v in (scope.get("headers") or [])
    }
    host = headers.get("host", "localhost:5000")
    scheme = scope.get("scheme", "https")
    forwarded_proto = headers.get("x-forwarded-proto")
    if forwarded_proto in ("http", "https"):
        scheme = forwarded_proto
    return f"{scheme}://{host}".rstrip("/")


class MCPAuthASGI:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def _unauthorized(self, scope: Scope, send: Send):
        base = _public_base(scope)
        metadata_url = f"{base}/.well-known/oauth-protected-resource"
        body = b'{"error":"invalid_token","error_description":"Authentication required"}'
        headers = [
            (b"content-type", b"application/json"),
            (b"content-length", str(len(body)).encode()),
            (b"www-authenticate", f'Bearer realm="milkyway", resource_metadata="{metadata_url}"'.encode()),
            (b"access-control-allow-origin", b"*"),
            (b"access-control-allow-headers", b"Authorization, Content-Type, Accept, Mcp-Session-Id"),
            (b"access-control-expose-headers", b"WWW-Authenticate, Mcp-Session-Id"),
        ]
        await send({"type": "http.response.start", "status": 401, "headers": headers})
        await send({"type": "http.response.body", "body": body})

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        if scope["type"] == "http":
            if scope.get("method") == "OPTIONS":
                headers = [
                    (b"access-control-allow-origin", b"*"),
                    (b"access-control-allow-methods", b"GET, POST, DELETE, OPTIONS"),
                    (b"access-control-allow-headers", b"Authorization, Content-Type, Accept, Mcp-Session-Id"),
                    (b"access-control-max-age", b"86400"),
                    (b"content-length", b"0"),
                ]
                await send({"type": "http.response.start", "status": 204, "headers": headers})
                await send({"type": "http.response.body", "body": b""})
                return

            headers = {
                k.decode("latin1").lower(): v.decode("latin1")
                for k, v in (scope.get("headers") or [])
            }
            auth = headers.get("authorization", "")
            token = ""
            if auth.lower().startswith("bearer "):
                token = auth[7:].strip()

            user = get_user_for_token(token) if token else None
            if not user:
                await self._unauthorized(scope, send)
                return

            set_user(user)

            async def send_wrapper(message):
                if message["type"] == "http.response.start":
                    hdrs = list(message.get("headers") or [])
                    hdrs.append((b"access-control-allow-origin", b"*"))
                    hdrs.append((b"access-control-allow-headers", b"Authorization, Content-Type, Accept, Mcp-Session-Id"))
                    hdrs.append((b"access-control-expose-headers", b"WWW-Authenticate, Mcp-Session-Id"))
                    message = {**message, "headers": hdrs}
                await send(message)

            try:
                await self.app(scope, receive, send_wrapper)
            finally:
                set_user(None)
            return

        await self.app(scope, receive, send)


mcp_asgi = MCPAuthASGI(mcp_raw)


@asynccontextmanager
async def lifespan(app: Starlette):
    sm = getattr(mcp_server, "session_manager", None)
    if sm is not None and hasattr(sm, "run"):
        async with sm.run():
            yield
        return
    router = getattr(mcp_raw, "router", None)
    if router is not None and hasattr(router, "lifespan_context"):
        async with router.lifespan_context(mcp_raw):
            yield
        return
    yield


class PathRouter:
    def __init__(self, mcp: ASGIApp, flask: ASGIApp, inner: ASGIApp):
        self.mcp = mcp
        self.flask = flask
        self.inner = inner

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        if scope["type"] == "lifespan":
            await self.inner(scope, receive, send)
            return
        if scope["type"] in ("http", "websocket"):
            path = scope.get("path") or ""
            if _is_mcp(path):
                await self.mcp(scope, receive, send)
                return
        await self.flask(scope, receive, send)


_starlette = Starlette(routes=[], lifespan=lifespan)
app = PathRouter(mcp_asgi, flask_asgi, _starlette)
