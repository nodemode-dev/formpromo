import sys, glob
from PIL import Image, ImageDraw, ImageFont
d, per, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
fs = sorted(glob.glob(f'{d}/f*.jpg'))
font = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 18)
h = w * 9 // 16
for part in range(0, len(fs), per):
    chunk = fs[part:part + per]
    rows = (len(chunk) + cols - 1) // cols
    can = Image.new('RGB', (cols * (w + 2), rows * (h + 2)), 'gray')
    for k, f in enumerate(chunk):
        can.paste(Image.open(f).resize((w, h)), ((k % cols) * (w + 2), (k // cols) * (h + 2)))
        ImageDraw.Draw(can).text(((k % cols) * (w + 2) + 6, (k // cols) * (h + 2) + 4), f.split('/')[-1][1:6], fill='yellow', font=font)
    can.save(f'{d}/sheet{part // per}.jpg', quality=85)
