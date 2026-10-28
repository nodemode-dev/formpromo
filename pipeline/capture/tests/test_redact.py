import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

sync_api = pytest.importorskip("playwright.sync_api")

import redact
import stepped

SECRET = "e2e-test@example.com"
SPEC_FORBID = [{"forbid": SECRET}]
SPEC_SWAP = [{"replace": SECRET, "with": "support@example.com"}]


@pytest.fixture(scope="module")
def browser():
    with sync_api.sync_playwright() as pw:
        try:
            b = pw.chromium.launch()
        except Exception as e:
            pytest.skip(f"no Chromium for Playwright: {e}")
        yield b
        b.close()


@pytest.fixture
def page(browser):
    ctx = browser.new_context(viewport={"width": 640, "height": 360})
    pg = ctx.new_page()
    yield pg
    ctx.close()


SHADOW = f"""<div id=host></div><script>
const r = document.getElementById('host').attachShadow({{mode: 'open'}});
r.innerHTML = '<span id=chip>{SECRET}</span>';
</script>"""

IFRAME = f"""<p>outer</p><iframe srcdoc="<span id=chip>{SECRET}</span>"></iframe>"""


def text_in(frame, selector, shadow=False):
    js = "s => document.getElementById('host').shadowRoot.querySelector(s).textContent" if shadow else "s => document.querySelector(s).textContent"
    return frame.evaluate(js, selector)


def test_forbidden_text_in_an_open_shadow_root_stops_the_take(page):
    page.set_content(SHADOW)
    with pytest.raises(redact.Leak):
        redact.apply_page(page, SPEC_FORBID)


def test_replace_reaches_into_an_open_shadow_root(page):
    page.set_content(SHADOW)
    redact.apply_page(page, SPEC_SWAP)
    assert text_in(page, "#chip", shadow=True) == "support@example.com"
    assert redact.check_page(page, SPEC_SWAP) == []


def test_selector_mask_style_is_injected_into_the_shadow_root(page):
    page.set_content(SHADOW)
    spec = [{"selector": "#chip", "mode": "fill", "color": "#000"}, *SPEC_FORBID]
    redact.apply_page(page, spec)
    colour = page.evaluate("() => getComputedStyle(document.getElementById('host').shadowRoot.querySelector('#chip')).color")
    assert colour == "rgba(0, 0, 0, 0)"


def test_forbidden_text_in_an_iframe_stops_the_take(page):
    page.set_content(IFRAME)
    page.wait_for_function("document.querySelector('iframe').contentDocument && document.querySelector('iframe').contentDocument.getElementById('chip')")
    with pytest.raises(redact.Leak, match="in "):
        redact.apply_page(page, SPEC_FORBID)


def test_replace_reaches_into_an_iframe(page):
    page.set_content(IFRAME)
    page.wait_for_function("document.querySelector('iframe').contentDocument && document.querySelector('iframe').contentDocument.getElementById('chip')")
    redact.apply_page(page, SPEC_SWAP)
    child = next(f for f in page.frames if f != page.main_frame)
    assert text_in(child, "#chip") == "support@example.com"


LATE = f"""<p id=t>signed in</p><script>
window.once = false; window.always = false;
(function loop() {{
  const t = document.getElementById('t');
  if ((window.always || window.once) && !t.textContent.includes('{SECRET}')) {{ t.textContent = 'signed in {SECRET}'; window.once = false; }}
  requestAnimationFrame(loop);
}})();
</script>"""


def test_text_appearing_after_masking_is_never_written(page, tmp_path):
    page.set_content(LATE)
    cdp = page.context.new_cdp_session(page)
    redact.apply_page(page, SPEC_SWAP)
    page.evaluate("() => { window.always = true; }")
    path = tmp_path / "00000.jpg"
    with pytest.raises(redact.Leak, match="after the screenshot"):
        stepped.shoot(page, cdp, path, "jpeg", 80, SPEC_SWAP, 1, tmp_path)
    assert not path.exists()


def test_text_appearing_once_after_masking_is_shot_again(page, tmp_path):
    page.set_content(LATE)
    cdp = page.context.new_cdp_session(page)
    redact.apply_page(page, SPEC_SWAP)
    page.evaluate("() => { window.once = true; }")
    path = tmp_path / "00000.jpg"
    stepped.shoot(page, cdp, path, "jpeg", 80, SPEC_SWAP, 1, tmp_path)
    assert path.exists()
    assert redact.check_page(page, SPEC_SWAP) == []


def test_closed_shadow_roots_are_out_of_reach(page):
    page.set_content(f"<div id=host></div><script>document.getElementById('host').attachShadow({{mode: 'closed'}}).innerHTML = '<b>{SECRET}</b>';</script>")
    assert redact.check_page(page, SPEC_FORBID) == []


def masked_host(page, inline=""):
    page.set_content(f"""<div id=host></div><script>
const r = document.getElementById('host').attachShadow({{mode: 'open'}});
r.innerHTML = '<style>span {{ color: #0f0; }}</style><span style="{inline}">{SECRET}</span>';
</script>""")


OVERRIDE = "visibility: visible !important; color: #f00 !important; -webkit-text-fill-color: #f00 !important; filter: none !important"


@pytest.mark.parametrize("mode", ["blur", "fill", "hide"])
def test_shadow_text_under_a_masked_host_passes_when_it_renders_masked(page, mode):
    masked_host(page)
    redact.apply_page(page, [{"selector": "#host", "mode": mode}, *SPEC_FORBID])
    assert redact.check_page(page, [{"selector": "#host", "mode": mode}, *SPEC_FORBID]) == []


@pytest.mark.parametrize("mode", ["fill", "hide"])
def test_shadow_text_that_overrides_a_host_mask_stops_the_take(page, mode):
    masked_host(page, OVERRIDE)
    with pytest.raises(redact.Leak):
        redact.apply_page(page, [{"selector": "#host", "mode": mode}, *SPEC_FORBID])


def test_blur_on_the_host_covers_shadow_text_that_overrides_colour(page):
    masked_host(page, OVERRIDE)
    redact.apply_page(page, [{"selector": "#host", "mode": "blur"}, *SPEC_FORBID])


def test_a_light_blur_of_the_page_own_does_not_count_as_masked(page):
    masked_host(page, "filter: blur(2px)")
    with pytest.raises(redact.Leak):
        redact.apply_page(page, SPEC_FORBID)


def test_a_mask_radius_below_the_floor_is_raised_to_it(page):
    masked_host(page)
    redact.apply_page(page, [{"selector": "#host", "mode": "blur", "radius": 2}, *SPEC_FORBID])
    assert page.evaluate("() => getComputedStyle(document.getElementById('host')).filter") == f"blur({redact.MIN_BLUR}px)"


GRADIENT = f"""<style>.g {{ background-image: linear-gradient(90deg, #f00, #00f); -webkit-background-clip: text; background-clip: text;
color: transparent; -webkit-text-fill-color: transparent; font-size: 32px; }}</style><p class=g>{SECRET}</p>
<div class=g><span id=inner style="color: transparent">{SECRET}</span></div>"""


def test_unmasked_gradient_text_stops_the_take(page):
    page.set_content(GRADIENT)
    with pytest.raises(redact.Leak):
        redact.apply_page(page, SPEC_FORBID)


def test_gradient_text_under_a_fill_mask_still_stops_the_take_when_clipped_from_a_parent(page):
    page.set_content(GRADIENT)
    with pytest.raises(redact.Leak):
        redact.apply_page(page, [{"selector": "#inner", "mode": "fill"}, *SPEC_FORBID])


def test_transparent_text_without_a_mask_is_not_counted_as_masked(page):
    page.set_content(f"<p style='color: transparent'>{SECRET}</p>")
    with pytest.raises(redact.Leak):
        redact.apply_page(page, SPEC_FORBID)


def test_hidden_text_without_a_mask_is_not_counted_as_masked(page):
    page.set_content(f"<p style='visibility: hidden'>{SECRET}</p>")
    with pytest.raises(redact.Leak):
        redact.apply_page(page, SPEC_FORBID)
