#!/usr/bin/env python3
"""Builds the README screenshots from the headless capture harness.

The harness saves two images per shot: the shell chrome (top and bottom bars)
and the page view (the WebContentsView the shell covers). Compose them so the
docs show what the phone shows.

Usage:
  python3 scripts/make-screenshots.py [shot-dir] [--dest build]

`shot-dir` must contain <name>.png, <name>.page.png and <name>.log, where
<name> is one of the README shots below. The log is the harness stdout: it
carries the `SHOT {...}` line with the page bounds in CSS pixels.
"""
import json
import os
import re
import sys

from PIL import Image, ImageStat

SHOTS = {
    'newtab': 'screenshot-newtab.png',
    'omni': 'screenshot-omnibox.png',
    'tabs': 'screenshot-tabs.png',
    'menu': 'screenshot-menu.png',
    'error': 'screenshot-error.png',
    'reader': 'screenshot-reader.png',
}

SHOT_LINE = re.compile(r'^SHOT (\{.*\})\s*$', re.MULTILINE)


def page_box(log_text, chrome):
    """The page view rectangle in device pixels, from the harness log."""
    match = SHOT_LINE.search(log_text)
    if not match:
        raise SystemExit('no SHOT line in log')
    info = json.loads(match.group(1))
    scale = info['chrome']['width'] / info['tabBounds']['width']
    bounds = info['tabBounds']
    return (
        round(bounds['x'] * scale),
        round(bounds['y'] * scale),
        round((bounds['x'] + bounds['width']) * scale),
        round((bounds['y'] + bounds['height']) * scale),
    )


def has_overlay(chrome, box, threshold=2.0):
    """True when the shell paints more than the page-area background.

    The page view is its own surface, so the shell shows a flat colour where it
    lives. A sheet, its blurred backdrop or the tab grid make that area busy;
    then the shell is what the user sees and it wins over the page.
    """
    region = chrome.convert("L").crop(box).resize((64, 64), Image.BILINEAR)
    return ImageStat.Stat(region).stddev[0] > threshold


def compose(chrome, page, box):
    """Shell chrome with the page view where it belongs.

    The page view lives on its own surface the shell capture cannot see, so the
    box comes from the harness log: the page is scaled into it and the shell
    supplies the bars around it. When the shell paints an overlay over the page
    area (sheet, backdrop, tab grid) that region is kept from the shell instead.
    """
    left, top, right, bottom = box
    canvas = chrome.convert("RGB")
    canvas.paste(page.convert("RGB").resize((right - left, bottom - top), Image.LANCZOS), (left, top))
    if has_overlay(chrome, box):
        canvas.paste(chrome.crop(box), (left, top))
    return canvas


def main(argv):
    shot_dir = 'build/shots'
    dest = 'build'
    args = argv[1:]
    if '--dest' in args:
        i = args.index('--dest')
        dest = args[i + 1]
        del args[i : i + 2]
    if args:
        shot_dir = args[0]

    for name, target in SHOTS.items():
        base = os.path.join(shot_dir, name)
        paths = [f'{base}.png', f'{base}.page.png', f'{base}.log']
        if not all(os.path.exists(p) for p in paths):
            print('skip', name, '(no capture)')
            continue
        chrome = Image.open(paths[0]).convert('RGBA')
        page = Image.open(paths[1])
        with open(paths[2], encoding='utf-8', errors='replace') as fh:
            box = page_box(fh.read(), chrome)
        out = os.path.join(dest, target)
        compose(chrome, page, box).save(out, optimize=True)
        print('wrote', out, box)


if __name__ == '__main__':
    main(sys.argv)
