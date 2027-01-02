# @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218
"""Render the existing mark on the opaque background of the game."""
from pathlib import Path

import gi

gi.require_version("GdkPixbuf", "2.0")
from gi.repository import GdkPixbuf

public = Path(__file__).parent / "public"


def draw(name, size, share):
    side = round(size * share / 2) * 2
    edge = (size - side) // 2
    mark = GdkPixbuf.Pixbuf.new_from_file_at_scale(str(public / "atg.svg"), side, side, True)
    image = GdkPixbuf.Pixbuf.new(GdkPixbuf.Colorspace.RGB, False, 8, size, size)
    image.fill(0x030711FF)
    mark.composite(image, edge, edge, side, side, edge, edge, 1, 1, GdkPixbuf.InterpType.NEAREST, 255)
    image.savev(str(public / name), "png", [], [])


draw("atg-192.png", 192, 0.88)
draw("atg-512.png", 512, 0.88)
# Keep even the orbit and the tail inside the safe circle of radius 40%.
draw("atg-maskable.png", 512, 0.70)
draw("apple-touch-icon.png", 180, 0.80)
