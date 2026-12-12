"""Adjust the images named in content/works.json.

Reads each original from content/images, writes an adjusted JPEG copy to
content/images/adjusted. Originals are opened read-only and never written to.

Settings come from style.json ("adjust" block), not from this file:
  aspectRatio   target ratio, "w:h". Centre-crops to it; never stretches.
  longestSide   longest side of the output, in pixels. Downscales only.
  jpegQuality   JPEG quality, 1-100.

The minimum size is rule R1 and lives in style.json's "limits" block as
min_image_pixels: an original whose longest side is below it is skipped
rather than upscaled.

Usage: python adjust.py <kit-root>
Prints one JSON object per line: {"name","status","before","after",...}.
"""

import json
import sys
from pathlib import Path

import cv2


def load_settings(root):
    style = json.loads((root / "style.json").read_text(encoding="utf-8"))
    s = style["adjust"]
    w, h = (float(p) for p in str(s["aspectRatio"]).split(":"))
    return {
        "ratio": w / h,
        "ratio_text": s["aspectRatio"],
        "longest": int(s["longestSide"]),
        "min_size": int(style["limits"]["min_image_pixels"]),
        "quality": int(s["jpegQuality"]),
    }


def image_names(root):
    works = json.loads((root / "content" / "works.json").read_text(encoding="utf-8"))
    names, seen = [], set()
    for entry in works:
        name = (entry.get("image") or "").strip()
        if name and name not in seen:
            seen.add(name)
            names.append(name)
    return names


def centre_crop(img, ratio):
    h, w = img.shape[:2]
    if w / h > ratio:
        new_w = int(round(h * ratio))
        x = (w - new_w) // 2
        return img[:, x:x + new_w]
    new_h = int(round(w / ratio))
    y = (h - new_h) // 2
    return img[y:y + new_h, :]


def main():
    root = Path(sys.argv[1]).resolve()
    cfg = load_settings(root)
    src_dir = root / "content" / "images"
    out_dir = src_dir / "adjusted"
    out_dir.mkdir(parents=True, exist_ok=True)

    for name in image_names(root):
        src = src_dir / name
        rec = {"name": name}
        if not src.is_file():
            rec["status"] = "missing"
            print(json.dumps(rec), flush=True)
            continue

        img = cv2.imread(str(src), cv2.IMREAD_COLOR)
        if img is None:
            rec["status"] = "unreadable"
            print(json.dumps(rec), flush=True)
            continue

        h, w = img.shape[:2]
        rec["before"] = f"{w}x{h}"
        if max(w, h) < cfg["min_size"]:
            rec["status"] = "too-small"
            rec["minSize"] = cfg["min_size"]
            print(json.dumps(rec), flush=True)
            continue

        out = centre_crop(img, cfg["ratio"])
        ch, cw = out.shape[:2]
        scale = min(1.0, cfg["longest"] / max(cw, ch))
        if scale < 1.0:
            out = cv2.resize(
                out,
                (max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))),
                interpolation=cv2.INTER_AREA,
            )

        dst = out_dir / (Path(name).stem + ".jpg")
        ok = cv2.imwrite(str(dst), out, [cv2.IMWRITE_JPEG_QUALITY, cfg["quality"]])
        if not ok:
            rec["status"] = "write-failed"
            print(json.dumps(rec), flush=True)
            continue

        oh, ow = out.shape[:2]
        rec["status"] = "ok"
        rec["after"] = f"{ow}x{oh}"
        rec["ratio"] = cfg["ratio_text"]
        rec["out"] = dst.name
        rec["bytes"] = dst.stat().st_size
        print(json.dumps(rec), flush=True)


if __name__ == "__main__":
    main()
