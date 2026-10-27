import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI

from . import __version__
from .agent import agent_config as cfg
from .agent import agents_router, claude_router, discovery, mcp_router, terminal, terminal_router
from .agent.local_guard import LocalGuard
from .api import router as api_router

ROUTERS = (api_router, agents_router.router, claude_router.router, terminal_router.router, mcp_router.router)


@asynccontextmanager
async def lifespan(app: FastAPI):
    terminal.bind(asyncio.get_running_loop())
    try:
        discovery.publish(cfg.engine_port(), __version__)
    except OSError:
        pass
    yield
    terminal.close_all()
    discovery.withdraw()


app = FastAPI(title=f"{cfg.APP_NAME} engine", version=__version__, lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(LocalGuard)
for r in ROUTERS:
    app.include_router(r)
