"""Generate display-sized derivatives; never write to the approved source art."""
from pathlib import Path
from PIL import Image, ImageOps
root = Path(__file__).resolve().parents[1] / 'public' / 'assets'
for name, width, height, lossless in [
    ('o2ol-approved-logo', 256, 256, True),
    ('o2ol-header-logo', 440, 176, True),
    ('o2ol-hero', 1600, 1600, False),
]:
    source = root / (name + '.png')
    target = root / (name + '-display.webp')
    with Image.open(source) as original:
        im = ImageOps.exif_transpose(original).convert('RGBA' if lossless else 'RGB')
        im.thumbnail((width,height), Image.Resampling.LANCZOS)
        im.save(target, 'WEBP', lossless=lossless, quality=86, method=6)
    print(f'{name}: {source.stat().st_size} -> {target.stat().st_size} bytes')
