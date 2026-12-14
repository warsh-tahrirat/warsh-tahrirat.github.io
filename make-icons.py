from PIL import Image, ImageDraw, ImageFont

SAND = (250, 247, 242)
TEAL = (79, 139, 124)
GOLD = (176, 122, 60)
BORDER = (229, 223, 212)
FONT = "/usr/share/fonts/truetype/noto/NotoNaskhArabic-Bold.ttf"
TEXT = "ورش"


def fit_font(draw, size, max_w, max_h):
    pt = int(size * 0.6)
    while pt > 8:
        font = ImageFont.truetype(FONT, pt)
        box = draw.textbbox((0, 0), TEXT, font=font)
        if (box[2] - box[0]) <= max_w and (box[3] - box[1]) <= max_h:
            return font, box
        pt -= 2
    return font, box


def make(size, path, fill_ratio):
    img = Image.new("RGB", (size, size), SAND)
    draw = ImageDraw.Draw(img)
    radius = int(size * 0.22)
    draw.rounded_rectangle([2, 2, size - 3, size - 3], radius=radius, outline=BORDER, width=max(2, size // 160))

    max_w = size * fill_ratio
    max_h = size * fill_ratio * 0.62
    font, box = fit_font(draw, size, max_w, max_h)
    w, h = box[2] - box[0], box[3] - box[1]

    x = (size - w) / 2 - box[0]
    y = (size - h) / 2 - box[1] - size * 0.045
    draw.text((x, y), TEXT, font=font, fill=TEAL)

    rule_w = min(w * 1.05, size * 0.56)
    rule_y = int(y + box[1] + h + size * 0.055)
    draw.line([(size - rule_w) / 2, rule_y, (size + rule_w) / 2, rule_y], fill=GOLD, width=max(3, size // 96))
    img.save(path, "PNG", optimize=True)
    print(path, img.size, "font", font.size, "text", int(w), "x", int(h))


make(192, "/downloads/pwa/icon-192.png", 0.66)
make(512, "/downloads/pwa/icon-512.png", 0.66)
make(512, "/downloads/pwa/icon-maskable-512.png", 0.46)
