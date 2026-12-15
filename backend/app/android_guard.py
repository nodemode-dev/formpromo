"""What the engine does differently inside FormPromo for Android (contract C5): which programs it runs from the app's native
library folder, which packages have no Android build, and the plain sentence each feature that needs one says instead."""

import importlib.util
import os
import shutil

from .agent import agent_config as cfg

PACKAGES = {"playwright": "Playwright, which drives the headless Chromium the film renderer draws every frame in"}
ANDROID = f"{cfg.APP_NAME} for Android"
HOSTS = "it is written by that app's own engine on a computer, and {app} cannot start or find another app's engine on this device"
OUTPUTS = {
    "film": f"Film export is not available in {ANDROID}: it renders every frame in a headless Chromium driven by Playwright, and neither has an Android build. Preview plays the promo here, and the film renders on a computer.",
    "loop": f"Loop export (GIF and WebM) is not available in {ANDROID}: it renders the film first, in a headless Chromium that has no Android build.",
    "formcut": f"FormCut projects are not available in {ANDROID}: " + HOSTS.format(app=ANDROID) + ".",
    "formvfx": f"FormVFX projects are not available in {ANDROID}: " + HOSTS.format(app=ANDROID) + ".",
    "formencoder": f"FormEncoder deliveries are not available in {ANDROID}: " + HOSTS.format(app=ANDROID) + ".",
}
HELPERS = f"is not available in {ANDROID}: it runs a separate Python program, and Android apps cannot start one"


def on_android() -> bool:
    return cfg.on_android()


def program(name: str) -> str | None:
    given = cfg.env(name.upper()).strip()
    if given and os.path.isfile(given):
        return given
    if on_android():
        return None
    return shutil.which(name)


def no_program(name: str) -> str:
    if on_android():
        return f"{name} is not in this build of {ANDROID}, so this step cannot run here"
    return f"{name} is not on the PATH; install ffmpeg (https://ffmpeg.org/download.html)"


def available(package: str) -> bool:
    try:
        return importlib.util.find_spec(package) is not None
    except (ImportError, ValueError):
        return False


def missing() -> list[dict]:
    return [{"package": name, "carries": what} for name, what in PACKAGES.items() if not available(name)]


def output_refusal(name: str) -> str | None:
    return OUTPUTS.get(name) if on_android() else None


def helper_refusal(what: str) -> str | None:
    return f"{what} {HELPERS}." if on_android() else None
