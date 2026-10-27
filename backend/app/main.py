import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI

from . import __version__, panel
from .agent import agent_config as cfg
from .agent import agents_router, claude_router, discovery, install_router, mcp_router, terminal, terminal_router
from .agent.bus import bus
from .agent.local_guard import LocalGuard
from .api import router as api_router
from .api_jobs import router as jobs_router
from .api_preview import router as preview_router
from .api_window import router as window_router
from .engine import jobs
from .window_static import mount_window

ROUTERS = (api_router, window_router, preview_router, jobs_router, agents_router.router, install_router.router, claude_router.router,
           terminal_router.router, mcp_router.router)


@asynccontextmanager
async def lifespan(app: FastAPI):
    terminal.bind(asyncio.get_running_loop())
    jobs.bind(asyncio.get_running_loop(), bus.broadcast)
    try:
        discovery.publish(cfg.engine_port(), __version__)
    except OSError:
        pass
    await panel.start()
    yield
    await panel.stop()
    jobs.shutdown()
    terminal.close_all()
    discovery.withdraw()


app = FastAPI(title=f"{cfg.APP_NAME} engine", version=__version__, lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(LocalGuard)
for r in ROUTERS:
    app.include_router(r)
mount_window(app)
