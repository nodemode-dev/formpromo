import time
from lib import *
with sync_playwright() as p:
    b,ctx,pg=boot(p,scale=2)
    open_file(pg, A+"/platform-storytelling-visuals_/pexels-lusaya-401107.jpg")
    t=time.time()
    for i in range(10): pg.screenshot(path=f"/tmp/claude-0/-home-claude/3d1ff17c-a4b9-56c0-979c-d8e577731356/scratchpad/t{i}.png")
    print("per 4K frame", round((time.time()-t)/10,3),"s")
    pg.screenshot(path="/home/claude/capture/survey/19_bulbs_4k.png")
    b.close()
