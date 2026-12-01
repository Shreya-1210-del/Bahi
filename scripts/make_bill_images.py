# Draws 10 clearly fictional sample bill images (SAMPLE watermark) matching seed/bills/*.json. Needs Pillow.
import json, glob, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
random.seed(7)
for p in sorted(glob.glob("seed/bills/bill_*.json")):
    j = json.load(open(p)); t = j["truth"]; kind = j["kind"]
    im = Image.new("RGB", (720, 960), "#FBFBF8"); d = ImageDraw.Draw(im)
    F = lambda s: ImageFont.load_default(size=s)
    d.text((40, 36), "SAMPLE - FICTIONAL BILL", font=F(22), fill="#9AA0A6")
    if kind == "blurry" and t["vendor"] == "Unreadable": im = im.filter(ImageFilter.GaussianBlur(14)); im.save(p.replace(".json", ".png")); continue
    y = 100
    for line, s in [(t["vendor"], 34), (f'GSTIN: {t["gstin"] or "not given"}', 22), (f'Invoice: {t["invoiceNo"] or "-"}    Date: {t["date"]}', 22), ("", 10), (f'Taxable value      Rs {t["taxable"]:,.2f}', 24), (f'CGST               Rs {t["cgst"]:,.2f}', 24), (f'SGST               Rs {t["sgst"]:,.2f}', 24), (f'TOTAL              Rs {t["total"]:,.2f}', 30)]:
        d.text((40 + (random.randint(-6, 6) if kind == "handwritten" else 0), y), line, font=F(s), fill="#2B2B2B"); y += s + 22
    if kind == "handwritten": im = im.rotate(2.5, fillcolor="#FBFBF8")
    if kind == "blurry": im = im.filter(ImageFilter.GaussianBlur(3.2))
    im.save(p.replace(".json", ".png"))
print("ok")
