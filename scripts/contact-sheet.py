"""Joins the captured screens into one overview image, one row per pair (a on the left, b on the right)."""
import json
from PIL import Image, ImageDraw, ImageFont

pairs = json.load(open("pairs/index.json"))
font = ImageFont.load_default(size=30)
gap, label_h = 48, 56
rows = [(p, Image.open(f"shots/{p['id']}-a.png"), Image.open(f"shots/{p['id']}-b.png")) for p in pairs]
width = max(a.width + b.width for _, a, b in rows) + gap * 3
height = sum(max(a.height, b.height) + label_h + gap for _, a, b in rows) + gap
sheet = Image.new("RGB", (width, height), (246, 245, 242))
draw, y = ImageDraw.Draw(sheet), gap
for p, a, b in rows:
    kind = p.get("attribute") or "before / after"
    draw.text((gap, y), f"{p['id']}  ·  {kind}  ·  \"{p['userMessage']}\"", fill=(60, 60, 60), font=font)
    y += label_h
    sheet.paste(a, (gap, y), a.convert('RGBA')); sheet.paste(b, (a.width + gap * 2, y), b.convert('RGBA'))
    y += max(a.height, b.height) + gap
sheet.save("shots/overview.png")
print(sheet.size)
