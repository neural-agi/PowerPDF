"""Render ByteTrim's original pixel B mark. Requires Pillow for asset maintenance."""
from pathlib import Path
from PIL import Image, ImageDraw

OUTPUT = Path(__file__).resolve().parents[1] / "public" / "icons"
OUTPUT.mkdir(exist_ok=True)
NAVY = "#18233a"
WHITE = "#f4f7ff"
BLUE = "#88aaff"


def mark(size, maskable=False):
    canvas = Image.new("RGBA", (1024, 1024), NAVY if maskable else (0, 0, 0, 0))
    drawing = ImageDraw.Draw(canvas)
    if not maskable:
        drawing.rounded_rectangle((0, 0, 1023, 1023), radius=192, fill=NAVY)
    # A B built from a five-row pixel grid, with a detached output pixel.
    grid = ["1100", "1010", "1100", "1010", "1101"]
    step = 104
    left, top = 304, 252
    for row, cells in enumerate(grid):
        for column, cell in enumerate(cells):
            if cell == "1":
                color = BLUE if (row, column) == (4, 3) else WHITE
                x, y = left + column * step, top + row * step
                drawing.rectangle((x, y, x + step - 1, y + step - 1), fill=color)
    return canvas.resize((size, size), Image.Resampling.LANCZOS)


for size in [16, 32, 48, 180, 192, 512, 1024]:
    mark(size).save(OUTPUT / f"icon-{size}.png", optimize=True)
mark(512, True).convert("RGB").save(OUTPUT / "maskable-512.png", optimize=True)
mark(256).save(OUTPUT.parent / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])

# Source assets for the future Store listing and package artwork.
STORE = OUTPUT.parents[1] / "store" / "assets"
STORE.mkdir(parents=True, exist_ok=True)
for size in [44, 50, 150, 300]:
    mark(size).save(STORE / f"bytetrim-icon-{size}.png", optimize=True)
