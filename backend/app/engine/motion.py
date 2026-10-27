from . import EngineError

BASE_DAMP = 0.78

PROFILES = {
    "calm": {"label": "Calm", "dur": 1.25, "step": 1.35, "budget": 0.5, "freq": 0.82, "damp": 0.14, "travel": 0.8, "drift": 0.7, "ease": 7.0, "hold": 1.2,
             "about": "Slower arrivals on a soft tail, no overshoot, short travel. Premium, tender, editorial."},
    "crisp": {"label": "Crisp", "dur": 1.0, "step": 1.0, "budget": None, "freq": 1.0, "damp": 0.0, "travel": 1.0, "drift": 1.0, "ease": 10.0, "hold": 0.8,
              "about": "The film's own timing: expo-out arrivals, a hair of overshoot, stagger as the scene types set it. Corporate, confident, clean."},
    "lively": {"label": "Lively", "dur": 0.85, "step": 0.8, "budget": 0.4, "freq": 1.15, "damp": -0.14, "travel": 1.12, "drift": 1.3, "ease": 12.0, "hold": 0.6,
               "about": "Quicker arrivals, tight stagger, a visible overshoot (about 7 percent on a word), longer travel. Playful, energetic, urgent."},
}
CHARACTERS = {"calm": "calm", "steady": "crisp", "punchy": "lively"}
FEELINGS = {
    "joy": "lively", "surprise": "lively", "urgency": "lively",
    "confidence": "crisp", "trust": "crisp",
    "calm": "calm", "elegance": "calm", "tenderness": "calm",
}
DEFAULT_PROFILE = "crisp"
SIGNATURE = {"duration": ("dur", 0.5, 2.0), "stagger": ("step", 0.5, 2.0), "travel": ("travel", 0.3, 2.0), "drift": ("drift", 0.0, 2.0)}

PRESETS = ("feed", "stories", "youtube", "app-store")
EDGE = 0.05
ZONES = {
    "feed": {"16:9": (0.05, 0.05, 0.05, 0.05), "1:1": (0.06, 0.06, 0.06, 0.06), "4:5": (0.05, 0.08, 0.06, 0.06), "9:16": (0.15, 0.15, 0.05, 0.05),
             "886:1920": (0.15, 0.15, 0.05, 0.05), "3:4": (0.05, 0.08, 0.06, 0.06)},
    "stories": {"9:16": (0.14, 0.22, 0.06, 0.12), "886:1920": (0.14, 0.22, 0.06, 0.12), "4:5": (0.08, 0.12, 0.06, 0.08), "1:1": (0.06, 0.06, 0.06, 0.06),
                "16:9": (0.05, 0.05, 0.05, 0.05), "3:4": (0.08, 0.12, 0.06, 0.08)},
    "youtube": {"16:9": (0.05, 0.10, 0.05, 0.05), "9:16": (0.10, 0.20, 0.06, 0.14), "886:1920": (0.10, 0.20, 0.06, 0.14), "1:1": (0.06, 0.08, 0.06, 0.06),
                "4:5": (0.06, 0.10, 0.06, 0.06), "3:4": (0.06, 0.10, 0.06, 0.06)},
    "app-store": {"886:1920": (0.06, 0.08, 0.05, 0.05), "3:4": (0.06, 0.06, 0.05, 0.05), "16:9": (0.05, 0.05, 0.05, 0.05), "9:16": (0.06, 0.08, 0.05, 0.05),
                  "1:1": (0.05, 0.05, 0.05, 0.05), "4:5": (0.05, 0.06, 0.05, 0.05)},
}


def damp_for(overshoot: float) -> float:
    import math
    if overshoot <= 0:
        return 0.98
    ln = math.log(overshoot)
    return -ln / math.sqrt(math.pi ** 2 + ln ** 2)


def profile_name(motion: dict | None) -> str:
    motion = motion or {}
    if motion.get("profile") in PROFILES:
        return motion["profile"]
    if motion.get("feeling") in FEELINGS:
        return FEELINGS[motion["feeling"]]
    return CHARACTERS.get(motion.get("character"), DEFAULT_PROFILE)


def resolve_profile(motion: dict | None, name: str | None = None) -> dict:
    name = name if name in PROFILES else profile_name(motion)
    p = {k: v for k, v in PROFILES[name].items() if k not in ("label", "about")}
    sig = (motion or {}).get("signature") or {}
    for key, (field, lo, hi) in SIGNATURE.items():
        if isinstance(sig.get(key), (int, float)) and lo <= sig[key] <= hi:
            p[field] = float(sig[key])
    if isinstance(sig.get("overshoot"), (int, float)) and 0 <= sig["overshoot"] <= 0.15:
        p["damp"] = round(damp_for(sig["overshoot"]) - BASE_DAMP, 4)
    return {"name": name, **p}


def table() -> dict:
    return {n: resolve_profile(None, n) for n in PROFILES}


def zone(style: dict | None, aspect: str) -> dict | None:
    area = (style or {}).get("safe_area") or {}
    if not area:
        return None
    top = bottom = left = right = None
    preset = area.get("preset")
    if preset:
        if preset not in ZONES:
            raise EngineError(f"safe_area preset {preset!r} is not one of {', '.join(PRESETS)}")
        top, bottom, left, right = ZONES[preset].get(aspect, (EDGE,) * 4)
    else:
        if "y" in area:
            top = bottom = area["y"]
        if "x" in area:
            left = right = area["x"]
    edges ={"top": area.get("top", top), "bottom": area.get("bottom", bottom), "left": area.get("left", left), "right": area.get("right", right)}
    if all(v is None for v in edges.values()):
        return None
    edges = {k: round(float(v or 0.0), 4) for k, v in edges.items()}
    return {**edges, "preset": preset}
