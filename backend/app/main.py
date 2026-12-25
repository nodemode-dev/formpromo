import asyncio
import logging
import mimetypes
from contextlib import asynccontextmanager

from fastapi import FastAPI

from . import __version__, ffmpeg_fetch, panel, providers
from .agent import agent_config as cfg
from .agent import agent_programs, discovery, session, terminal
from .agent.bus import bus
from .agent.key_guard import KeyGuard
from .agent.local_guard import LocalGuard
from .engine import jobs
from .routers import agents, api, assistant, claude, files, install, mcp, preview, window, window_store
from .routers import jobs as jobs_routes
from .routers import outbox as outbox_routes
from .routers import terminal as terminal_routes
from .window_static import mount_window

mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")
ffmpeg_fetch.start()

ROUTERS = (api.router, window.router, preview.router, jobs_routes.router, files.router, agents.router, install.router, claude.router,
           terminal_routes.router, terminal_routes.agents, mcp.router, assistant.router, window_store.router)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        await asyncio.to_thread(providers.start_keys)
    except providers.ProviderError as exc:
        logging.getLogger(cfg.APP_ID).warning("saved provider keys cannot be used: %s", exc)
    terminal.bind(asyncio.get_running_loop())
    agent_programs.sweep()
    if cfg.on_android():
        outbox_routes.outbox.clear()
    jobs.bind(asyncio.get_running_loop(), bus.broadcast)
    session.issue_agent_key()
    try:
        discovery.publish(cfg.engine_port(), __version__)
    except OSError:
        pass
    await panel.start()
    yield
    await panel.stop()
    jobs.shutdown()
    terminal.close_all()
    session.withdraw_agent_key()
    discovery.withdraw()


app = FastAPI(title=f"{cfg.APP_NAME} engine", version=__version__, lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(KeyGuard)
app.add_middleware(LocalGuard)
for r in ROUTERS:
    app.include_router(r)
app.include_router(outbox_routes.router)
mount_window(app)
