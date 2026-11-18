# junta quadros lado a lado: python3 sheet.py saida.png a.png b.png ... [--w 400]
import sys
from PIL import Image
args = sys.argv[1:]
w = 420
if '--w' in args:
    i = args.index('--w'); w = int(args[i + 1]); del args[i:i + 2]
out, files = args[0], args[1:]
ims = [Image.open(f).convert('RGB') for f in files]
h = int(w * ims[0].height / ims[0].width)
sheet = Image.new('RGB', (w * len(ims) + 8 * (len(ims) - 1), h), (20, 20, 20))
for i, im in enumerate(ims):
    sheet.paste(im.resize((w, h), Image.LANCZOS), (i * (w + 8), 0))
sheet.save(out)
