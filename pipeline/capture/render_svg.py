from playwright.sync_api import sync_playwright
svg=open('/home/claude/src/formvis/formvis/frontend/public/favicon.svg').read()
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":600,"height":300})
    pg.set_content(f"<body style='margin:0;background:#0a0a0a;display:flex;gap:40px;align-items:center;justify-content:center;height:300px'><div style='width:220px;height:220px'>{svg.replace('<svg','<svg width=\"220\" height=\"220\"',1)}</div><img src='file:///home/claude/src/formvis/formvis/assets/formvis_icon.png' width=220></body>")
    pg.wait_for_timeout(500); pg.screenshot(path='/home/claude/capture/survey/31_logos.png'); b.close()
