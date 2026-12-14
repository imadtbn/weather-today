#!/usr/bin/env python3
"""Create smaller WebP derivatives while preserving every original source image."""
from pathlib import Path
from PIL import Image, ImageOps
import sys

ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "images"
OUTPUT_DIR = SOURCE_DIR / "optimized"
SUPPORTED = {".jpg", ".jpeg", ".png"}
QUALITY = 80
MAX_WIDTH = 1280

def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    converted = skipped = saved = 0
    for source in sorted(SOURCE_DIR.iterdir()):
        if not source.is_file() or source.suffix.lower() not in SUPPORTED:
            continue
        target = OUTPUT_DIR / (source.stem + ".webp")
        try:
            with Image.open(source) as opened:
                image = ImageOps.exif_transpose(opened)
                if image.width > MAX_WIDTH:
                    height = round(image.height * MAX_WIDTH / image.width)
                    image = image.resize((MAX_WIDTH, height), Image.Resampling.LANCZOS)
                if image.mode not in ("RGB", "RGBA"):
                    image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
                image.save(target, "WEBP", quality=80, method=6)
            source_size, output_size = source.stat().st_size, target.stat().st_size
            if output_size >= source_size:
                target.unlink()
                skipped += 1
                continue
            converted += 1
            saved += source_size - output_size
        except Exception as error:
            print(f"WARNING: Could not optimize {source.name}: {error}", file=sys.stderr)
            if target.exists():
                target.unlink()
            skipped += 1
    print(f"WebP optimization complete: {converted} smaller variants, {skipped} unchanged/unsupported, {saved:,} bytes saved.")
    if converted == 0:
        print("WARNING: No smaller WebP variants were generated.", file=sys.stderr)

if __name__ == "__main__":
    main()
