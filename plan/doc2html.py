"""Turn the Claude Docs markdown export of the promo plan into one self-contained HTML file.

usage: python3 doc2html.py plan.md out.html
- export.json: the docs export result (data.bytes_b64 holds the markdown)
- image_map.json: {"alt text prefix": "/path/to/image"} so dropped images come back embedded
"""
import base64, json, mimetypes, re, sys, html
import markdown

src, out = sys.argv[1], sys.argv[2]
md = open(src).read()

def embed_path(alt, path):
    mime = mimetypes.guess_type(path)[0] or "image/jpeg"
    b64 = base64.b64encode(open(path, "rb").read()).decode()
    return f'<figure><img src="data:{mime};base64,{b64}" alt="{html.escape(alt)}"><figcaption>{html.escape(alt)}</figcaption></figure>'

# local images: a line "![alt](path)" becomes an embedded figure
md = re.sub(r"^!\[(.*?)\]\((.*?)\)\s*$", lambda m: "\n@@IMG@@" + m.group(1) + "|" + m.group(2) + "@@\n", md, flags=re.M)
title = md.splitlines()[0].lstrip("# ").strip()
body = markdown.markdown(md, extensions=["tables", "sane_lists"])
body = re.sub(r"<p>@@IMG@@(.*?)\|(.*?)@@</p>", lambda m: embed_path(html.unescape(m.group(1)), html.unescape(m.group(2))), body)
# checklist items
body = body.replace("<li>[ ] ", '<li class="task"><span class="box"></span>').replace("<li>[x] ", '<li class="task done"><span class="box">✓</span>')
# status chips
for word, cls in (("Recorded (two takes)", "ok"), ("Recorded, weak", "warn"), ("Recorded", "ok"), ("Edit", "edit"), ("Verified here", "ok"), ("To rehearse", "warn"), ("Needs your input", "need")):
    body = body.replace(f"<td>{word}</td>", f'<td><span class="chip {cls}">{word}</span></td>')
# wrap tables so they scroll on narrow screens
body = body.replace("<table>", '<div class="tw"><table>').replace("</table>", "</table></div>")

page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title>
<style>
:root{{--bg:#0b0b0e;--panel:#131318;--line:#24242c;--ink:#ececf1;--dim:#9a9aa8;--accent:#f97316;--ok:#3ccf8e;--warn:#f5b94a;--need:#ff6b6b}}
@media (prefers-color-scheme: light){{:root{{--bg:#fafaf9;--panel:#ffffff;--line:#e4e4e7;--ink:#18181b;--dim:#5b5b66;--accent:#ea580c;--ok:#15803d;--warn:#a16207;--need:#c2410c}}}}
*{{box-sizing:border-box}}
html{{background:var(--bg)}}
body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}}
main{{max-width:1180px;margin:0 auto;padding:56px 24px 96px}}
h1{{font-size:clamp(28px,4vw,44px);line-height:1.1;letter-spacing:-.02em;margin:0 0 6px}}
h1+p{{color:var(--dim);margin-top:0}}
h2{{font-size:24px;letter-spacing:-.01em;margin:56px 0 10px;padding-top:18px;border-top:1px solid var(--line)}}
h2::before{{content:"";display:inline-block;width:10px;height:10px;border-radius:2px;background:var(--accent);margin-right:12px;vertical-align:2px}}
p,li{{max-width:78ch}}
a{{color:var(--accent)}}
code{{font:14px "JetBrains Mono",ui-monospace,monospace;background:var(--panel);border:1px solid var(--line);border-radius:4px;padding:1px 5px}}
.tw{{overflow-x:auto;margin:18px 0 22px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}}
table{{border-collapse:collapse;width:100%;font-size:14px;line-height:1.45}}
th,td{{text-align:left;vertical-align:top;padding:10px 12px;border-bottom:1px solid var(--line)}}
th{{position:sticky;top:0;background:var(--panel);color:var(--dim);font-weight:600;font-size:12px;letter-spacing:.04em;text-transform:uppercase;white-space:nowrap}}
tr:last-child td{{border-bottom:0}}
td:first-child{{font-weight:600;white-space:nowrap}}
blockquote{{margin:18px 0;padding:12px 18px;border-left:3px solid var(--accent);background:var(--panel);border-radius:0 8px 8px 0;color:var(--ink)}}
figure{{margin:22px 0}}
figure img{{display:block;width:100%;height:auto;border-radius:10px;border:1px solid var(--line)}}
figcaption{{color:var(--dim);font-size:13px;margin-top:8px}}
.chip{{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;border:1px solid currentColor}}
.chip.ok{{color:var(--ok)}}.chip.warn{{color:var(--warn)}}.chip.need{{color:var(--need)}}.chip.edit{{color:var(--dim)}}
li.task{{list-style:none;margin-left:-22px;display:flex;gap:10px}}
li.task .box{{flex:0 0 16px;height:16px;margin-top:4px;border:1.5px solid var(--dim);border-radius:4px;font-size:12px;line-height:14px;text-align:center;color:var(--ok)}}
li.task.done{{color:var(--dim)}}
@media print{{:root{{--bg:#fff;--panel:#fff;--ink:#000;--dim:#444;--line:#ccc}} main{{padding:0}} h2{{break-before:auto}} .tw{{overflow:visible}}}}
</style></head>
<body><main>
{body}
</main></body></html>"""
open(out, "w").write(page)
print(out, len(page) // 1024, "KB")
