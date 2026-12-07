"""
Milkyway MCP server — Streamable HTTP tools backed by shared SQLite.
Compatible with MCP Python SDK v2 (MCPServer).
"""
from __future__ import annotations

import os
from typing import Optional
from urllib.parse import urlparse

from core.db import connect, init_app_tables
from mcp_milkyway.context import get_user

try:
    from mcp.server.mcpserver import MCPServer as _Server
except ImportError:
    try:
        from mcp.server import MCPServer as _Server
    except ImportError:
        from mcp.server.fastmcp import FastMCP as _Server


def _transport_security():
    try:
        from mcp.server.transport_security import TransportSecuritySettings
    except ImportError:
        return None

    hosts = [
        "localhost",
        "localhost:*",
        "127.0.0.1",
        "127.0.0.1:*",
    ]
    base = os.environ.get("PUBLIC_BASE_URL") or os.environ.get("RENDER_EXTERNAL_URL") or ""
    if base:
        host = urlparse(base).hostname or base.replace("https://", "").replace("http://", "").split("/")[0]
        if host:
            hosts.append(host)
            hosts.append(f"{host}:*")

    relax = os.environ.get("MCP_RELAX_HOST_CHECK", "").lower() in ("1", "true", "yes")
    if os.environ.get("RENDER") or os.environ.get("RENDER_EXTERNAL_URL"):
        if os.environ.get("MCP_RELAX_HOST_CHECK", "1") != "0":
            relax = True

    if relax:
        return TransportSecuritySettings(enable_dns_rebinding_protection=False)

    return TransportSecuritySettings(
        enable_dns_rebinding_protection=True,
        allowed_hosts=list(dict.fromkeys(hosts)),
        allowed_origins=["*"],
    )


_ts = _transport_security()
_server_kwargs = {
    "instructions": (
        "You are connected to Milkyway, a shared long-term memory for multiple AIs. "
        "Use save_memory to store facts, decisions, preferences, and project context. "
        "Use search_memories / list_memories to recall them. "
        "Always set source_ai to your name (Claude, Grok, GPT, etc.). "
        "Never claim success unless a tool returns ok/status saved."
    ),
}
mcp = None
if _ts is not None:
    try:
        mcp = _Server("milkyway", transport_security=_ts, **_server_kwargs)
    except TypeError:
        pass
if mcp is None:
    mcp = _Server("milkyway", **_server_kwargs)


def _log(action: str, details: str):
    conn = connect()
    try:
        conn.execute(
            "INSERT INTO activities (action, details) VALUES (?, ?)",
            (action, details),
        )
        conn.commit()
    finally:
        conn.close()


@mcp.tool()
def save_memory(
    title: str,
    content: str,
    source_ai: str = "Unknown",
    project: str = "General",
) -> dict:
    """Save a memory / fact / decision / preference so any connected AI can recall it later."""
    user = get_user()
    init_app_tables()
    conn = connect()
    try:
        cur = conn.execute(
            "INSERT INTO memories (title, content, source_ai, project) VALUES (?,?,?,?)",
            (title.strip(), content.strip(), source_ai.strip(), project.strip()),
        )
        mem_id = cur.lastrowid
        conn.commit()
    finally:
        conn.close()
    _log("Memory", f"MCP save by {user.get('email')}: {title} (from {source_ai})")
    return {
        "ok": True,
        "id": mem_id,
        "title": title,
        "status": "saved",
        "message": f"Memory '{title}' stored and available to all connected AIs.",
    }


@mcp.tool()
def search_memories(query: str, limit: int = 10) -> list[dict]:
    """Search memories by keyword (title, content, source AI, or project)."""
    get_user()
    init_app_tables()
    like = f"%{query.strip()}%"
    conn = connect()
    try:
        rows = conn.execute(
            """
            SELECT id, title, content, source_ai, project, created_at
            FROM memories
            WHERE title LIKE ? OR content LIKE ? OR source_ai LIKE ? OR project LIKE ?
            ORDER BY created_at DESC LIMIT ?
            """,
            (like, like, like, like, max(1, min(limit, 50))),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@mcp.tool()
def list_memories(limit: int = 20, project: Optional[str] = None) -> list[dict]:
    """List recent memories. Optionally filter by project name."""
    get_user()
    init_app_tables()
    conn = connect()
    try:
        if project:
            rows = conn.execute(
                """
                SELECT id, title, content, source_ai, project, created_at
                FROM memories WHERE project = ?
                ORDER BY created_at DESC LIMIT ?
                """,
                (project, max(1, min(limit, 50))),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT id, title, content, source_ai, project, created_at
                FROM memories ORDER BY created_at DESC LIMIT ?
                """,
                (max(1, min(limit, 50)),),
            ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@mcp.tool()
def get_memory(memory_id: int) -> dict:
    """Get a single memory by its ID."""
    get_user()
    init_app_tables()
    conn = connect()
    try:
        row = conn.execute(
            "SELECT id, title, content, source_ai, project, created_at FROM memories WHERE id = ?",
            (memory_id,),
        ).fetchone()
        if not row:
            return {"ok": False, "error": f"Memory {memory_id} not found"}
        return {"ok": True, **dict(row)}
    finally:
        conn.close()


@mcp.tool()
def delete_memory(memory_id: int) -> dict:
    """Delete a memory by ID."""
    user = get_user()
    init_app_tables()
    conn = connect()
    try:
        row = conn.execute("SELECT title FROM memories WHERE id = ?", (memory_id,)).fetchone()
        if not row:
            return {"ok": False, "error": f"Memory {memory_id} not found"}
        conn.execute("DELETE FROM memories WHERE id = ?", (memory_id,))
        conn.commit()
        title = row["title"]
    finally:
        conn.close()
    _log("Memory", f"MCP delete by {user.get('email')}: {title}")
    return {"ok": True, "status": "deleted", "id": memory_id, "title": title}


@mcp.tool()
def list_projects() -> list[dict]:
    """List all projects that memories can be attached to."""
    get_user()
    init_app_tables()
    conn = connect()
    try:
        rows = conn.execute(
            "SELECT id, name, description, created_at FROM projects ORDER BY name"
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@mcp.tool()
def create_project(name: str, description: str = "") -> dict:
    """Create a new project for grouping memories."""
    user = get_user()
    init_app_tables()
    conn = connect()
    try:
        cur = conn.execute(
            "INSERT INTO projects (name, description) VALUES (?,?)",
            (name.strip(), description.strip()),
        )
        pid = cur.lastrowid
        conn.commit()
    finally:
        conn.close()
    _log("Project", f"MCP created by {user.get('email')}: {name}")
    return {"ok": True, "id": pid, "name": name, "status": "created"}


@mcp.tool()
def get_stats() -> dict:
    """Return high-level stats about the shared memory store."""
    get_user()
    init_app_tables()
    conn = connect()
    try:
        total = conn.execute("SELECT COUNT(*) FROM memories").fetchone()[0]
        by_ai = conn.execute(
            "SELECT source_ai, COUNT(*) as cnt FROM memories GROUP BY source_ai ORDER BY cnt DESC"
        ).fetchall()
        by_project = conn.execute(
            "SELECT project, COUNT(*) as cnt FROM memories GROUP BY project ORDER BY cnt DESC"
        ).fetchall()
        projects = conn.execute("SELECT COUNT(*) FROM projects").fetchone()[0]
        return {
            "ok": True,
            "total_memories": total,
            "total_projects": projects,
            "by_ai": [dict(r) for r in by_ai],
            "by_project": [dict(r) for r in by_project],
        }
    finally:
        conn.close()


def create_mcp_asgi_app(path: str = "/mcp"):
    """Return the Streamable HTTP ASGI app for mounting at /mcp."""
    if hasattr(mcp, "streamable_http_app"):
        return mcp.streamable_http_app()
    if hasattr(mcp, "sse_app"):
        return mcp.sse_app()
    if hasattr(mcp, "http_app"):
        return mcp.http_app()
    raise RuntimeError(
        "Could not create MCP ASGI app. Install mcp>=2.0 and use MCPServer with streamable HTTP support."
    )
