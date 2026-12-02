"""Convert generated 2.5D character illustrations on #00FFFF chroma-key into crisp transparent PNG standees.

Features:
- Global cyan chroma-key removal (cleanly removes both exterior background and interior gaps between legs/arms/straps)
- Smooth anti-aliased edge feathering + dark-ink cyan spill suppression (zero cyan halo!)
- Tight bounding crop + consistent feet-grounded alignment onto 512x768 RGBA sprites
- Saves contact sheet preview over warm oak floor so we can visually inspect edge quality immediately.
"""
import os
from PIL import Image

BRAIN = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/35e7b485-51fc-4079-b4f3-2430b5748737'
OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'sprites', 'chars'))
os.makedirs(OUT_DIR, exist_ok=True)

SOURCES = {
    'chef': 'chef_zhang_25d_1796212488862.jpg',
    'sous_chef': 'xiaobao_25d_1796212553982.jpg',
    'waiter': 'waiter_lin_25d_1796212518276.jpg',
    'courier': 'marcus_onfoot_25d_1796212580309.jpg',
    'customer_a': 'chloe_25d_1796212521748.jpg',
    'customer_b': 'david_25d_1796212521079.jpg',
    'customer_c': 'mei_25d_1796212523229.jpg',
    'customer_d': 'arthur_25d_1796212549432.jpg',
}

CANVAS_W = 512
CANVAS_H = 768
TARGET_H = 740
BOTTOM_PAD = 6


def key_out_cyan(img: Image.Image) -> Image.Image:
    rgba = img.convert('RGBA')
    w, h = rgba.size
    pix = rgba.load()

    # Pass 1: Remove solid & semi-transparent cyan chroma background + suppress cyan edge spill
    for y in range(h):
        for x in range(w):
            r, g, b, _ = pix[x, y]
            c_min = g if g < b else b
            cyan_excess = c_min - r
            # Pure neon cyan has r~0, g~255, b~255 -> cyan_excess ~ 255
            # Dark navy / charcoal / forest green inside clothing have cyan_excess <= 25
            if cyan_excess >= 105 and c_min >= 140:
                pix[x, y] = (0, 0, 0, 0)
            elif cyan_excess > 30 and c_min >= 105:
                # Anti-aliased outline transition pixel -> smooth alpha + espresso-ink despill
                t = (cyan_excess - 30) / 75.0
                a = max(0, min(255, int(round(255 * (1.0 - t)))))
                # Remove cyan cast so edge reads as clean warm dark ink
                nr = min(255, int(r * 0.92))
                ng = min(g, int(r + 14))
                nb = min(b, int(r + 10))
                pix[x, y] = (nr, ng, nb, a)

    # Pass 2: 1px halo cleanup on opaque pixels directly touching transparent pixels
    alpha_copy = rgba.getchannel('A').load()
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            a = alpha_copy[x, y]
            if a == 0:
                continue
            touches_bg = (
                alpha_copy[x - 1, y] < 128
                or alpha_copy[x + 1, y] < 128
                or alpha_copy[x, y - 1] < 128
                or alpha_copy[x, y + 1] < 128
            )
            if touches_bg:
                r, g, b, a0 = pix[x, y]
                c_min = g if g < b else b
                if c_min - r > 12:
                    ng = min(g, r + 10)
                    nb = min(b, r + 8)
                    pix[x, y] = (r, ng, nb, a0)

    return rgba


def process_one(char_id: str, filename: str) -> Image.Image:
    src_path = os.path.join(BRAIN, filename)
    img = Image.open(src_path)
    cut = key_out_cyan(img)

    # Tightly crop to non-transparent bounding box
    bbox = cut.getbbox()
    if not bbox:
        raise RuntimeError(f'Empty cutout for {char_id}')
    cropped = cut.crop(bbox)
    cw, ch = cropped.size

    # Scale cleanly to fit CANVAS_W x TARGET_H while preserving aspect ratio
    scale = min((CANVAS_W - 24) / cw, TARGET_H / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    out = Image.new('RGBA', (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    ox = (CANVAS_W - nw) // 2
    oy = CANVAS_H - BOTTOM_PAD - nh
    out.paste(resized, (ox, oy), resized)

    out_path = os.path.join(OUT_DIR, f'{char_id}.png')
    out.save(out_path, optimize=True)
    print(f'Saved {out_path} ({os.path.getsize(out_path) // 1024} KB, subject {nw}x{nh})')
    return out


def main():
    sprites = []
    for cid, fn in SOURCES.items():
        sprites.append((cid, process_one(cid, fn)))

    # Build a quick 4x2 contact sheet over warm restaurant wood color (#a67c52) to verify zero halo!
    tw, th = 256, 384
    sheet = Image.new('RGB', (tw * 4, th * 2), (166, 124, 82))
    for i, (_, sp) in enumerate(sprites):
        thumb = sp.resize((tw, th), Image.Resampling.LANCZOS)
        sheet.paste(thumb, ((i % 4) * tw, (i // 4) * th), thumb)
    preview_path = os.path.join(BRAIN, 'scratch', 'cutout_25d_contact_sheet.jpg')
    os.makedirs(os.path.dirname(preview_path), exist_ok=True)
    sheet.save(preview_path, quality=92)
    print(f'Saved contact sheet preview: {preview_path}')


if __name__ == '__main__':
    main()
