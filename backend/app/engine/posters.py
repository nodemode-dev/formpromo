import shutil
from pathlib import Path
from typing import Callable

from PIL import Image

from ..agent import agent_config as cfg
from . import EngineError
from .paths import root

SAMPLE = "formpromo-sample"
WIDTH = 640
AT = 0.4
AT_FOR: dict[str, float] = {
    "agent-act": 0.6, "app-store-preview": 0.5, "before-after": 0.6, "carousel": 0.3, "credits-roll": 0.2, "device-turntable": 0.5,
    "end-card-cta": 0.75, "feature-spotlight": 0.3, "hero-loop": 0.5, "how-it-works": 0.6, "launch-film": 0.5, "lower-thirds": 0.75,
    "maker-intro": 0.2, "milestones-timeline": 0.2, "photo-montage": 0.6, "social-teaser": 0.3, "stat-reveal": 0.3, "story-sequence": 0.3, "zoom-tour": 0.5,
    "brand-style-reel": 0.27, "chapter-transitions": 0.17, "comparison-table": 0.7, "exit-sting": 0.3, "growth-chart": 0.62, "logo-morph": 0.85,
    "screenshot-showcase": 0.15, "webinar-promo": 0.3, "whats-new": 0.55,
}


def directory() -> Path:
    return cfg.data_dir() / "posters"


def stem(tid: str, version: str, aspect: str | None = None, first: str | None = None) -> str:
    base = f"{tid}-{version}"
    return base if not aspect or aspect == first else f"{base}-{aspect.replace(':', 'x')}"


def find(tid: str, version: str, folder: Path, origin: str, aspect: str | None = None, first: str | None = None) -> Path | None:
    cached = [directory() / f"{stem(tid, version)}.webp"]
    if aspect and aspect != first:
        cached.insert(0, directory() / f"{stem(tid, version, aspect, first)}.webp")
    own = Path(folder) / "poster.webp"
    order = [own, *cached] if origin == "user" else [*cached, own]
    return next((p for p in order if p.is_file()), None)


def sample_kit(ref: str) -> tuple[dict, Path]:
    from . import kits, schema
    try:
        kit, folder = kits.load(ref)
    except EngineError:
        raise EngineError(f"posters are drawn from a kit, and the kit {ref!r} is not in the kits folder ({root('kits')})"
                          + ("; the sample kit ships in examples/formpromo-sample and this copy of FormPromo does not have it, so name another kit to draw them from" if ref == SAMPLE else "")) from None
    errs = schema.errors("kit", kit)
    if errs:
        raise EngineError(f"the kit {ref!r} is not valid, so no poster is drawn from it: " + "; ".join(errs[:5]))
    return kit, folder


def render(tid: str, kit_ref: str = SAMPLE, cut: str | None = None, aspect: str | None = None,
           progress: Callable[[int, int], None] | None = None, register: Callable | None = None, at: float | None = None) -> Path:
    from . import resolve, templates
    from .outputs import film
    kit, kit_folder = sample_kit(kit_ref)
    tpl, _ = templates.load(tid)
    errs = templates.check(tpl)
    if errs:
        raise EngineError(f"template {tid} is not valid: " + "; ".join(errs[:3]))
    cut = cut or tpl["cuts"][0]["id"]
    aspect = aspect or tpl["aspects"][0]
    doc = resolve.resolve(kit, tpl, cut, None, aspect)
    work = directory() / ".work" / tid
    shutil.rmtree(work, ignore_errors=True)
    try:
        film.stage_film(doc, kit_folder, work)
        frame = max(0, min(doc["frames"] - 1, round(doc["frames"] * (AT_FOR.get(tid, AT) if at is None else at))))
        cmd = [*film.python(), str(film.FILM / "render.py"), str(work), str(work / "poster.mp4"), "--frames", str(frame), "--stills", str(work / "stills"), "--blur", "1"]
        code, report, tail = film.run(cmd, progress, register)
        still = next(iter(sorted((work / "stills").glob("*.png"))), None)
        if still is None:
            raise EngineError(f"the film renderer drew no frame for {tid} ({code}): {report.get('errors') or tail}")
        with Image.open(still) as im:
            im = im.convert("RGB")
            im.thumbnail((WIDTH, WIDTH * 4))
            dest = directory() / f"{stem(tid, tpl['version'], aspect, tpl['aspects'][0])}.webp"
            dest.parent.mkdir(parents=True, exist_ok=True)
            im.save(dest, "WEBP", quality=82)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    return dest
