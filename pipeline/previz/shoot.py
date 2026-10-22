from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1920,"height":1080})
    for i in range(1,8):
        pg.goto(f"file:///home/claude/previz/previz_built.html?s=f{i}"); pg.wait_for_timeout(700)
        pg.screenshot(path=f"/home/claude/previz/frame_f{i}.jpg",type="jpeg",quality=88)
    b.close()
