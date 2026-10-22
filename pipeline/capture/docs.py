"""Builders for the documents the shots open, made inside formvis with its own engine calls (off camera)."""
import json
from lib2 import open_file, A

OPENER = A + "/MAIN-OPENER_/photon-studio-is-dead_v3.png"

# The neon flicker, as Neon opacity keys (hold) at 30 fps: dark, three stutters, lit at 0:01, one dip at 0:04.
FLICKER = [(0, 0), (9, 1), (11, 0), (17, 1), (19, 0.25), (21, 0), (26, 1), (28, 0), (30, 1), (124, 0.2), (126, 1)]


def js_select_rect(pg, x, y, w, h, feather=0):
    pg.evaluate("""async ([x,y,w,h,f]) => { const E = await import('/src/engine/index.ts'); const e = window.formvis.engine;
      let m = E.SelectionMask.cropped(x, y, w, h, new Uint8Array(w * h).fill(255)); if (f) m = e.featherMask(m, f);
      e.applySelection(m, 'replace', 'Rectangular Marquee'); }""", [x, y, w, h, feather])


def js_select_bright(pg, x, y, w, h, lo=0.42, hi=0.62):
    """Select the bright pixels of a region (soft ramp from lo to hi of max channel), as Color Range would."""
    pg.evaluate("""async ([x,y,w,h,lo,hi]) => { const E = await import('/src/engine/index.ts'); const e = window.formvis.engine;
      const c = e.flattened(); const d = c.getContext('2d').getImageData(x, y, w, h).data; const m = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) { const v = Math.max(d[4*i], d[4*i+1], d[4*i+2]) / 255; m[i] = Math.round(255 * Math.min(1, Math.max(0, (v - lo) / (hi - lo)))); }
      e.applySelection(E.SelectionMask.cropped(x, y, w, h, m), 'replace', 'Color Range'); }""", [x, y, w, h, lo, hi])


def layer_ids(pg):
    return pg.evaluate("window.formvis.engine.current.doc.layers.map(l => [l.id, l.name])")


def build_opener(pg, timeline=True, seconds=8):
    """The opener as a layered document: Corridor, Neon off (Exposure, masked to the sign), Neon (the lit letters, with
    an Outer Glow), Mural. With timeline, a video timeline whose Neon opacity keys make the flicker."""
    open_file(pg, OPENER)
    e = "window.formvis.engine"
    (bg, _), = layer_ids(pg)
    pg.evaluate(f"{e}.renameLayer({json.dumps(bg)}, 'Corridor')")
    # Neon: the lit letters only, copied to their own layer
    js_select_bright(pg, 2250, 1330, 2100, 860)
    pg.evaluate(f"{e}.layerViaCopy()"); pg.wait_for_timeout(500)
    neon = pg.evaluate(f"{e}.current.activeLayer.id")
    pg.evaluate(f"{e}.renameLayer({json.dumps(neon)}, 'Neon')")
    # Mural
    js_select_rect(pg, 4660, 2180, 2060, 2300)
    pg.evaluate(f"{e}.layerViaCopy()"); pg.wait_for_timeout(500)
    mural = pg.evaluate(f"{e}.current.activeLayer.id")
    pg.evaluate(f"{e}.renameLayer({json.dumps(mural)}, 'Mural')")
    # Neon off: an Exposure layer above the Corridor, masked to the sign and its light on the wall
    pg.evaluate(f"{e}.selectLayer({json.dumps(bg)})")
    js_select_rect(pg, 2000, 900, 2700, 1650, feather=260)
    off = pg.evaluate(f"""(() => {{ const e = {e}; const id = e.addAdjustmentLayer('exposure');
      e.beginLive('Edit Exposure'); e.updateLive((p) => p.updateLayer(id, {{ adjustment: {{ kind: 'exposure', data: {{ exposureSettings: {{ exposure: -3.2, offset: 0, gamma: 1 }} }} }} }})); e.commitLive();
      e.addMask(false); e.current.maskTarget = false; return id; }})()""")
    pg.evaluate(f"{e}.renameLayer({json.dumps(off)}, 'Neon off')")
    pg.evaluate(f"{e}.deselect()")
    # the Neon's glow
    pg.evaluate(f"""(async () => {{ const T = await import('/src/engine/types.ts'); const fx = T.defaultEffects();
      fx.outerGlow = {{ enabled: true, color: {{ r: 255, g: 46, b: 96 }}, opacity: 0.85, blend: 'screen', size: 70 }};
      {e}.setLayerEffects({json.dumps(neon)}, fx); }})()""")
    pg.wait_for_timeout(500)
    if timeline:
        pg.evaluate(f"{e}.createVideoTimeline(30, {seconds})")
        keys = [{"t": t, "v": v, "interp": "hold"} for t, v in FLICKER]
        pg.evaluate(f"""(() => {{ const e = {e}; e.editVideo((vt) => {{ vt.tracks[{json.dumps(neon)}].keys.opacity = {json.dumps(keys)}; }}, 'Neon flicker'); e.setVideoTime(40); }})()""")
    pg.evaluate(f"{e}.selectLayer({json.dumps(neon)})")
    pg.wait_for_timeout(800)
    return {"corridor": bg, "neon": neon, "mural": mural, "off": off}
