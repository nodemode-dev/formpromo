import time
from lib import *
import fpconfig
with sync_playwright() as p:
    b,ctx,pg=boot(p,scale=2)
    open_file(pg, A+"/platform-storytelling-visuals_/pexels-lusaya-401107.jpg")
    t=time.time()
    for i in range(10): pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/timing_t{i}.png")
    print("per 4K frame", round((time.time()-t)/10,3),"s")
    pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/19_bulbs_4k.png")
    b.close()
