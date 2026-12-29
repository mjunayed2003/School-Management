#!/usr/bin/env python3
"""
High-resolution logo converter and asset generator.

Converts a raster logo image into:
  - Razor-sharp vector SVG (subpixel marching-squares color-layer vectorization)
  - 4096x4096 ultra-high-resolution transparent PNG master
  - 2048x2048 high-resolution transparent PNG for web use
  - 512x512, 192x192, 180x180 app/PWA/Apple icons
  - Multi-resolution favicon.ico (16x16, 32x32, 48x48)

Uses only Python stdlib + system Cairo / GdkPixbuf / Rsvg (no extra pip installs).
"""

from __future__ import annotations

import math
import os
import struct
import sys
from collections import deque
from pathlib import Path
from typing import Iterable

import cairo
import gi

gi.require_version("GdkPixbuf", "2.0")
gi.require_version("Rsvg", "2.0")
from gi.repository import GdkPixbuf, Rsvg  # noqa: E402

# Exact brand palette sampled from the source artwork
NAVY_RGB = (0, 29, 79)      # #001D4F
RED_RGB = (241, 2, 33)      # #F10221
GREEN_RGB = (3, 156, 14)    # #039C0E
WHITE_RGB = (255, 255, 255) # #FFFFFF

NAVY_HEX = "#001D4F"
RED_HEX = "#F10221"
GREEN_HEX = "#039C0E"
WHITE_HEX = "#FFFFFF"


def load_rgb_grid(image_path: Path) -> tuple[int, int, bytearray]:
    """Load an image into a tightly packed RGB bytearray."""
    pb = GdkPixbuf.Pixbuf.new_from_file(str(image_path))
    w, h = pb.get_width(), pb.get_height()
    rs = pb.get_rowstride()
    nc = pb.get_n_channels()
    raw = pb.get_pixels()
    rgb = bytearray(w * h * 3)
    for y in range(h):
        src_row = y * rs
        dst_row = y * w * 3
        if nc == 3:
            rgb[dst_row : dst_row + w * 3] = raw[src_row : src_row + w * 3]
        else:
            for x in range(w):
                si = src_row + x * nc
                di = dst_row + x * 3
                rgb[di] = raw[si]
                rgb[di + 1] = raw[si + 1]
                rgb[di + 2] = raw[si + 2]
    return w, h, rgb


def find_content_bbox(w: int, h: int, rgb: bytearray, white_thresh: int = 238) -> tuple[int, int, int, int]:
    """Find tight bounding box of non-white artwork."""
    min_x, min_y, max_x, max_y = w, h, -1, -1
    for y in range(h):
        row = y * w * 3
        for x in range(w):
            i = row + x * 3
            if rgb[i] < white_thresh or rgb[i + 1] < white_thresh or rgb[i + 2] < white_thresh:
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y
    if max_x < min_x:
        raise ValueError("No non-white logo content detected in source image.")
    return min_x, min_y, max_x, max_y


def crop_with_square_padding(
    w: int,
    h: int,
    rgb: bytearray,
    bbox: tuple[int, int, int, int],
    pad_ratio: float = 0.06,
) -> tuple[int, bytearray]:
    """Crop artwork and center it on a square white canvas with uniform padding."""
    min_x, min_y, max_x, max_y = bbox
    cw = max_x - min_x + 1
    ch = max_y - min_y + 1
    content_side = max(cw, ch)
    pad = int(round(content_side * pad_ratio))
    side = content_side + 2 * pad
    out = bytearray([255] * (side * side * 3))
    ox = (side - cw) // 2
    oy = (side - ch) // 2
    for y in range(ch):
        src_start = ((min_y + y) * w + min_x) * 3
        dst_start = ((oy + y) * side + ox) * 3
        out[dst_start : dst_start + cw * 3] = rgb[src_start : src_start + cw * 3]
    return side, out


def compute_exterior_mask(side: int, rgb: bytearray) -> bytearray:
    """
    Flood-fill from all 4 border edges across near-white pixels to identify
    ONLY the exterior background (preserving enclosed white sails & book pages).
    """
    n = side * side
    ext = bytearray(n)
    q: deque[int] = deque()

    def is_bg_white(idx: int) -> bool:
        i = idx * 3
        r, g, b = rgb[i], rgb[i + 1], rgb[i + 2]
        # Pure/near-white with low saturation
        mx = max(r, g, b)
        mn = min(r, g, b)
        return mn >= 210 and (mx - mn) <= 28

    for x in range(side):
        for idx in (x, (side - 1) * side + x):
            if not ext[idx] and is_bg_white(idx):
                ext[idx] = 1
                q.append(idx)
    for y in range(1, side - 1):
        for idx in (y * side, y * side + side - 1):
            if not ext[idx] and is_bg_white(idx):
                ext[idx] = 1
                q.append(idx)

    # Also seed exterior sky from near-white pixels within 3px of pure red
    # (the rising sun borders exterior sky pockets, never interior sails or book pages)
    def is_pure_red(idx: int) -> bool:
        i = idx * 3
        r, g, b = rgb[i], rgb[i + 1], rgb[i + 2]
        return r > 180 and g < 60 and b < 60

    for y in range(3, side - 3):
        row = y * side
        for x in range(3, side - 3):
            idx = row + x
            if not ext[idx] and is_bg_white(idx):
                if (
                    is_pure_red(idx - 3)
                    or is_pure_red(idx + 3)
                    or is_pure_red(idx - 3 * side)
                    or is_pure_red(idx + 3 * side)
                ):
                    ext[idx] = 1
                    q.append(idx)

    while q:
        idx = q.popleft()
        y, x = divmod(idx, side)
        if x > 0:
            ni = idx - 1
            if not ext[ni] and is_bg_white(ni):
                ext[ni] = 1
                q.append(ni)
        if x + 1 < side:
            ni = idx + 1
            if not ext[ni] and is_bg_white(ni):
                ext[ni] = 1
                q.append(ni)
        if y > 0:
            ni = idx - side
            if not ext[ni] and is_bg_white(ni):
                ext[ni] = 1
                q.append(ni)
        if y + 1 < side:
            ni = idx + side
            if not ext[ni] and is_bg_white(ni):
                ext[ni] = 1
                q.append(ni)
    return ext


def build_scalar_fields(side: int, rgb: bytearray, ext: bytearray) -> dict[str, list[float]]:
    """
    Compute smooth [0.0, 1.0] continuous membership fields for each layer:
      - 'silhouette': everything that is NOT exterior background (interior white + colored art)
      - 'red': red sun & flag
      - 'green': green waves
      - 'navy': navy hull, book outlines, mast, sails outline
    """
    n = side * side
    f_red = [0.0] * n
    f_green = [0.0] * n
    f_navy = [0.0] * n
    f_sil = [0.0] * n

    for idx in range(n):
        i = idx * 3
        r, g, b = rgb[i], rgb[i + 1], rgb[i + 2]
        # Softness / darkness relative to pure white
        non_white = 1.0 - min(r, g, b) / 255.0

        # Red score: strong R vs G, B
        red_excess = max(0.0, (r - max(g, b)) / 230.0)
        # Green score: strong G vs R, B
        green_excess = max(0.0, (g - max(r, b)) / 150.0)
        # Navy score: low R & G, moderate B, dark overall
        # Distance from navy vs white along the navy-white segment
        # White=(255,255,255), Navy=(0,29,79) -> delta=(-255,-226,-176)
        # Project (r-255, g-255, b-255) onto navy vector, suppressing red/green pixels
        dot = (255 - r) * 255 + (255 - g) * 226 + (255 - b) * 176
        navy_proj = dot / (255 * 255 + 226 * 226 + 176 * 176)
        # Penalize pixels that are red or green
        if r > b + 35:
            navy_proj *= max(0.0, 1.0 - (r - b - 35) / 80.0)
        if g > b + 25:
            navy_proj *= max(0.0, 1.0 - (g - b - 25) / 60.0)

        f_red[idx] = min(1.0, max(0.0, red_excess))
        f_green[idx] = min(1.0, max(0.0, green_excess))
        f_navy[idx] = min(1.0, max(0.0, navy_proj))

        if ext[idx]:
            # Outside flood-filled white: smooth transition right at boundary
            f_sil[idx] = min(1.0, max(0.0, non_white * 1.4))
        else:
            f_sil[idx] = 1.0

    # Seal any hairline gap between red fills (flag, sun) and overlying navy outlines:
    # extend red by up to 2px ONLY into genuine dark-navy pixels (never pink sun edges!).
    f_red_sealed = list(f_red)
    for y in range(2, side - 2):
        row = y * side
        for x in range(2, side - 2):
            idx = row + x
            i = idx * 3
            r, g, b = rgb[i], rgb[i + 1], rgb[i + 2]
            is_true_navy = f_navy[idx] > 0.25 and b > r + 10 and g < 160
            if is_true_navy and f_red_sealed[idx] < 0.85:
                max_nb = 0.0
                for dy in (-2, -1, 0, 1, 2):
                    r_off = (y + dy) * side
                    for dx in (-2, -1, 0, 1, 2):
                        v = f_red[r_off + x + dx]
                        if v > max_nb:
                            max_nb = v
                if max_nb > 0.45:
                    f_red_sealed[idx] = max_nb

    # Painter's order:
    #   1. Interior white silhouette (slightly inset so it never pokes outside navy)
    #   2. Red (sun & flag, sealed under navy borders)
    #   3. Navy (hull, book, mast, sails, flag outline) - drawn ON TOP of red & white!
    #   4. Green (waves)
    return {
        "silhouette": f_sil,
        "red": f_red_sealed,
        "navy": f_navy,
        "green": f_green,
    }


def marching_squares_contours(
    side: int, field: list[float], level: float = 0.5
) -> list[list[tuple[float, float]]]:
    """
    Extract closed subpixel iso-contours at `level` using Marching Squares.
    Returns a list of closed polygons (each a list of (x, y) floats).
    """
    # Map each edge endpoint (quantized to avoid float drift) to outgoing segments
    # Edge coordinates: horizontal edges (x + t, y), vertical edges (x, y + t)
    # To stitch segments cleanly without float issues, represent edge keys by (orientation, ix, iy)
    # where orientation 0 = top/bottom horizontal edge at row iy, col ix (between (ix,iy)-(ix+1,iy))
    # orientation 1 = left/right vertical edge at col ix, row iy (between (ix,iy)-(ix,iy+1))
    adj: dict[tuple[int, int, int], list[tuple[tuple[int, int, int], tuple[float, float], tuple[float, float]]]] = {}

    def interp(v0: float, v1: float) -> float:
        dv = v1 - v0
        if abs(dv) < 1e-9:
            return 0.5
        t = (level - v0) / dv
        return min(1.0, max(0.0, t))

    def add_seg(
        k1: tuple[int, int, int],
        p1: tuple[float, float],
        k2: tuple[int, int, int],
        p2: tuple[float, float],
    ) -> None:
        adj.setdefault(k1, []).append((k2, p1, p2))

    # Pad 1 pixel of 0.0 around field so all contours close cleanly
    def val(x: int, y: int) -> float:
        if x < 0 or y < 0 or x >= side or y >= side:
            return 0.0
        return field[y * side + x]

    for y in range(-1, side):
        for x in range(-1, side):
            tl = val(x, y)
            tr = val(x + 1, y)
            br = val(x + 1, y + 1)
            bl = val(x, y + 1)

            c = (
                (8 if tl >= level else 0)
                | (4 if tr >= level else 0)
                | (2 if br >= level else 0)
                | (1 if bl >= level else 0)
            )
            if c == 0 or c == 15:
                continue

            # Edge keys and subpixel positions (pixel centers at x+0.5, y+0.5)
            # Top edge (between tl and tr)
            top_k = (0, x, y)
            top_p = (x + 0.5 + interp(tl, tr), y + 0.5)
            # Right edge (between tr and br)
            right_k = (1, x + 1, y)
            right_p = (x + 1.5, y + 0.5 + interp(tr, br))
            # Bottom edge (between bl and br)
            bot_k = (0, x, y + 1)
            bot_p = (x + 0.5 + interp(bl, br), y + 1.5)
            # Left edge (between tl and bl)
            left_k = (1, x, y)
            left_p = (x + 0.5, y + 0.5 + interp(tl, bl))

            # Oriented consistently (high value on the right of directed segment)
            if c == 1:
                add_seg(left_k, left_p, bot_k, bot_p)
            elif c == 2:
                add_seg(bot_k, bot_p, right_k, right_p)
            elif c == 3:
                add_seg(left_k, left_p, right_k, right_p)
            elif c == 4:
                add_seg(right_k, right_p, top_k, top_p)
            elif c == 5:
                center = 0.25 * (tl + tr + br + bl)
                if center >= level:
                    add_seg(left_k, left_p, top_k, top_p)
                    add_seg(right_k, right_p, bot_k, bot_p)
                else:
                    add_seg(left_k, left_p, bot_k, bot_p)
                    add_seg(right_k, right_p, top_k, top_p)
            elif c == 6:
                add_seg(bot_k, bot_p, top_k, top_p)
            elif c == 7:
                add_seg(left_k, left_p, top_k, top_p)
            elif c == 8:
                add_seg(top_k, top_p, left_k, left_p)
            elif c == 9:
                add_seg(top_k, top_p, bot_k, bot_p)
            elif c == 10:
                center = 0.25 * (tl + tr + br + bl)
                if center >= level:
                    add_seg(top_k, top_p, right_k, right_p)
                    add_seg(bot_k, bot_p, left_k, left_p)
                else:
                    add_seg(top_k, top_p, left_k, left_p)
                    add_seg(bot_k, bot_p, right_k, right_p)
            elif c == 11:
                add_seg(top_k, top_p, right_k, right_p)
            elif c == 12:
                add_seg(right_k, right_p, left_k, left_p)
            elif c == 13:
                add_seg(right_k, right_p, bot_k, bot_p)
            elif c == 14:
                add_seg(bot_k, bot_p, left_k, left_p)

    # Trace closed loops
    polygons: list[list[tuple[float, float]]] = []
    while adj:
        start_k = next(iter(adj))
        edges = adj[start_k]
        nxt_k, p1, p2 = edges.pop()
        if not edges:
            del adj[start_k]
        poly = [p1, p2]
        curr_k = nxt_k
        while curr_k != start_k:
            nxt_edges = adj.get(curr_k)
            if not nxt_edges:
                break
            nxt_k, _pa, pb = nxt_edges.pop()
            if not nxt_edges:
                del adj[curr_k]
            poly.append(pb)
            curr_k = nxt_k
        if len(poly) >= 3:
            # Remove duplicate closing point if identical
            if math.hypot(poly[0][0] - poly[-1][0], poly[0][1] - poly[-1][1]) < 1e-6:
                poly.pop()
            if len(poly) >= 3:
                polygons.append(poly)
    return polygons


def polygon_area(poly: list[tuple[float, float]]) -> float:
    area = 0.0
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        area += x1 * y2 - x2 * y1
    return 0.5 * area


def rdp_simplify_closed(poly: list[tuple[float, float]], eps: float) -> list[tuple[float, float]]:
    """Ramer-Douglas-Peucker simplification for a closed polygon."""
    if len(poly) <= 4:
        return poly

    # Find pair of furthest points to split closed loop cleanly
    p0 = poly[0]
    max_d2 = -1.0
    split_i = 0
    for i in range(1, len(poly)):
        dx = poly[i][0] - p0[0]
        dy = poly[i][1] - p0[1]
        d2 = dx * dx + dy * dy
        if d2 > max_d2:
            max_d2 = d2
            split_i = i

    def rdp_open(pts: list[tuple[float, float]]) -> list[tuple[float, float]]:
        if len(pts) <= 2:
            return pts
        stack: list[tuple[int, int]] = [(0, len(pts) - 1)]
        keep = [False] * len(pts)
        keep[0] = True
        keep[-1] = True
        eps2 = eps * eps
        while stack:
            s, e = stack.pop()
            if e <= s + 1:
                continue
            ax, ay = pts[s]
            bx, by = pts[e]
            vx, vy = bx - ax, by - ay
            len2 = vx * vx + vy * vy
            best_d2 = -1.0
            best_i = -1
            for i in range(s + 1, e):
                px, py = pts[i]
                if len2 < 1e-12:
                    d2 = (px - ax) ** 2 + (py - ay) ** 2
                else:
                    t = ((px - ax) * vx + (py - ay) * vy) / len2
                    t = min(1.0, max(0.0, t))
                    qx, qy = ax + t * vx, ay + t * vy
                    d2 = (px - qx) ** 2 + (py - qy) ** 2
                if d2 > best_d2:
                    best_d2 = d2
                    best_i = i
            if best_d2 > eps2 and best_i != -1:
                keep[best_i] = True
                stack.append((s, best_i))
                stack.append((best_i, e))
        return [pts[i] for i, k in enumerate(keep) if k]

    part1 = rdp_open(poly[: split_i + 1])
    part2 = rdp_open(poly[split_i:] + [poly[0]])
    merged = part1[:-1] + part2[:-1]
    return merged if len(merged) >= 3 else poly


def smooth_polygon_preserve_corners(
    poly: list[tuple[float, float]],
    corner_deg: float = 132.0,
    iterations: int = 2,
) -> list[tuple[float, float]]:
    """
    Corner-preserving Chaikin subdivision:
    Smooths gentle curves (like sails & waves) while keeping sharp corners
    (like sun ray tips, boat corners, and flag tips) razor sharp!
    """
    pts = list(poly)
    cos_thresh = math.cos(math.radians(corner_deg))
    for _ in range(iterations):
        n = len(pts)
        if n < 3:
            break
        # Identify sharp corners
        is_corner = [False] * n
        for i in range(n):
            p_prev = pts[(i - 1) % n]
            p_curr = pts[i]
            p_next = pts[(i + 1) % n]
            v1x, v1y = p_prev[0] - p_curr[0], p_prev[1] - p_curr[1]
            v2x, v2y = p_next[0] - p_curr[0], p_next[1] - p_curr[1]
            l1 = math.hypot(v1x, v1y)
            l2 = math.hypot(v2x, v2y)
            if l1 < 1e-6 or l2 < 1e-6:
                continue
            cos_a = (v1x * v2x + v1y * v2y) / (l1 * l2)
            # Angle < corner_deg => cos(angle) > cos(corner_deg)
            if cos_a > cos_thresh:
                is_corner[i] = True

        new_pts: list[tuple[float, float]] = []
        for i in range(n):
            p0 = pts[i]
            p1 = pts[(i + 1) % n]
            c0 = is_corner[i]
            c1 = is_corner[(i + 1) % n]
            if c0 and c1:
                new_pts.append(p0)
            elif c0:
                new_pts.append(p0)
                new_pts.append((0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]))
            elif c1:
                new_pts.append((0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]))
            else:
                new_pts.append((0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]))
                new_pts.append((0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]))
        pts = new_pts
    return pts


def polygons_to_svg_path(
    polygons: Iterable[list[tuple[float, float]]],
    min_area: float = 4.0,
    rdp_eps: float = 0.45,
) -> str:
    """Convert polygons into a compact SVG path string with evenodd fill rule."""
    parts: list[str] = []
    for poly in polygons:
        if abs(polygon_area(poly)) < min_area:
            continue
        simp = rdp_simplify_closed(poly, eps=rdp_eps)
        smooth = smooth_polygon_preserve_corners(simp, corner_deg=128.0, iterations=2)
        final_pts = rdp_simplify_closed(smooth, eps=0.18)
        if len(final_pts) < 3:
            continue
        cmds = [f"M{final_pts[0][0]:.2f} {final_pts[0][1]:.2f}"]
        for x, y in final_pts[1:]:
            cmds.append(f"L{x:.2f} {y:.2f}")
        cmds.append("Z")
        parts.append("".join(cmds))
    return " ".join(parts)


def erode_field(side: int, field: list[float], radius: int = 1) -> list[float]:
    """Morphological min-filter to inset interior white slightly underneath dark outlines."""
    out = [0.0] * (side * side)
    for y in range(side):
        y0 = max(0, y - radius)
        y1 = min(side - 1, y + radius)
        for x in range(side):
            x0 = max(0, x - radius)
            x1 = min(side - 1, x + radius)
            m = 1.0
            for yy in range(y0, y1 + 1):
                row = yy * side
                for xx in range(x0, x1 + 1):
                    v = field[row + xx]
                    if v < m:
                        m = v
            out[y * side + x] = m
    return out


def build_logo_svg(
    side: int,
    fields: dict[str, list[float]],
    with_white_card: bool = False,
    card_radius_ratio: float = 0.18,
) -> str:
    """Generate clean, resolution-independent vector SVG from the extracted color fields."""
    # Inset the interior white mask by 2px so white NEVER peeks outside the navy outlines
    inner_white_field = erode_field(side, fields["silhouette"], radius=2)
    white_polys = marching_squares_contours(side, inner_white_field, level=0.5)
    red_polys = marching_squares_contours(side, fields["red"], level=0.45)
    navy_polys = marching_squares_contours(side, fields["navy"], level=0.48)
    green_polys = marching_squares_contours(side, fields["green"], level=0.45)

    white_d = polygons_to_svg_path(white_polys, min_area=12.0, rdp_eps=0.55)
    red_d = polygons_to_svg_path(red_polys, min_area=3.0, rdp_eps=0.35)
    navy_d = polygons_to_svg_path(navy_polys, min_area=3.0, rdp_eps=0.38)
    green_d = polygons_to_svg_path(green_polys, min_area=6.0, rdp_eps=0.45)

    bg_el = ""
    if with_white_card:
        r = side * card_radius_ratio
        bg_el = f'  <rect width="{side}" height="{side}" rx="{r:.2f}" fill="{WHITE_HEX}"/>\n'

    # Slight padding when rendered inside a rounded icon card so logo stays large & crisp in browser tabs
    if with_white_card:
        scale = 0.94
        offset = side * (1.0 - scale) / 2.0
        g_open = f'  <g transform="translate({offset:.2f} {offset:.2f}) scale({scale:.4f})">\n'
        g_close = "  </g>\n"
    else:
        g_open = "  <g>\n"
        g_close = "  </g>\n"

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {side} {side}" width="{side}" height="{side}">\n'
        f"{bg_el}"
        f"{g_open}"
        f'    <path d="{white_d}" fill="{WHITE_HEX}" fill-rule="evenodd"/>\n'
        f'    <path d="{red_d}" fill="{RED_HEX}" fill-rule="evenodd"/>\n'
        f'    <path d="{navy_d}" fill="{NAVY_HEX}" fill-rule="evenodd"/>\n'
        f'    <path d="{green_d}" fill="{GREEN_HEX}" fill-rule="evenodd"/>\n'
        f"{g_close}"
        f"</svg>\n"
    )


def render_svg_to_png(svg_bytes: bytes, size: int, out_path: Path) -> None:
    """Render SVG to a crisp, anti-aliased RGBA PNG at exact `size x size` pixels."""
    handle = Rsvg.Handle.new_from_data(svg_bytes)
    surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, size, size)
    ctx = cairo.Context(surface)
    ctx.set_antialias(cairo.ANTIALIAS_BEST)
    viewport = Rsvg.Rectangle()
    viewport.x = 0.0
    viewport.y = 0.0
    viewport.width = float(size)
    viewport.height = float(size)
    handle.render_document(ctx, viewport)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    surface.write_to_png(str(out_path))


def write_multi_size_ico(png_entries: list[tuple[int, bytes]], out_path: Path) -> None:
    """
    Create a standard Windows/browser multi-resolution .ico file embedding PNG frames
    (supported natively by all modern browsers and OSes since Vista/macOS/Linux).
    """
    count = len(png_entries)
    header = struct.pack("<HHH", 0, 1, count)
    dir_entries = bytearray()
    payload = bytearray()
    offset = 6 + 16 * count
    for size, png_data in png_entries:
        dim = 0 if size >= 256 else size
        dir_entries += struct.pack(
            "<BBBBHHII",
            dim,            # width
            dim,            # height
            0,              # color palette
            0,              # reserved
            1,              # color planes
            32,             # bits per pixel
            len(png_data),  # size of PNG data
            offset,         # offset from start of file
        )
        payload += png_data
        offset += len(png_data)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(header + bytes(dir_entries) + bytes(payload))


def main() -> int:
    if len(sys.argv) < 3:
        print("Usage: generate_logo_assets.py <source_image> <frontend_dir>", file=sys.stderr)
        return 1

    src_path = Path(sys.argv[1]).resolve()
    frontend_dir = Path(sys.argv[2]).resolve()
    public_dir = frontend_dir / "public"
    app_dir = frontend_dir / "src" / "app"

    print(f"Loading source image: {src_path}")
    w, h, rgb = load_rgb_grid(src_path)
    bbox = find_content_bbox(w, h, rgb)
    print(f"Source: {w}x{h}, content bbox: {bbox}")

    side, cropped = crop_with_square_padding(w, h, rgb, bbox, pad_ratio=0.015)
    print(f"Cropped square canvas: {side}x{side}")

    ext = compute_exterior_mask(side, cropped)
    fields = build_scalar_fields(side, cropped, ext)

    # 1. Generate vector SVGs (transparent logo + white-card app icon)
    transparent_svg = build_logo_svg(side, fields, with_white_card=False)
    icon_card_svg = build_logo_svg(side, fields, with_white_card=True, card_radius_ratio=0.18)

    transparent_svg_bytes = transparent_svg.encode("utf-8")
    icon_card_svg_bytes = icon_card_svg.encode("utf-8")

    # Save SVGs
    for svg_target, content in [
        (public_dir / "images" / "default-logo.svg", transparent_svg_bytes),
        (public_dir / "images" / "logo.svg", transparent_svg_bytes),
        (public_dir / "icons" / "icon-192.svg", icon_card_svg_bytes),
        (public_dir / "icons" / "icon-512.svg", icon_card_svg_bytes),
    ]:
        svg_target.parent.mkdir(parents=True, exist_ok=True)
        svg_target.write_bytes(content)
        print(f"Wrote SVG: {svg_target} ({len(content):,} bytes)")

    # 2. Render ultra-high-resolution & standard PNGs
    # Note: Do NOT write public/icon.png or public/favicon.ico because Next.js App Router
    # serves src/app/icon.png, src/app/apple-icon.png, and src/app/favicon.ico directly.
    png_targets = [
        (public_dir / "images" / "logo-4k.png", transparent_svg_bytes, 4096),
        (public_dir / "images" / "logo.png", transparent_svg_bytes, 2048),
        (public_dir / "icons" / "icon-512.png", icon_card_svg_bytes, 512),
        (public_dir / "icons" / "icon-192.png", icon_card_svg_bytes, 192),
        (app_dir / "icon.png", icon_card_svg_bytes, 512),
        (app_dir / "apple-icon.png", icon_card_svg_bytes, 180),
    ]
    for target, svg_data, size in png_targets:
        render_svg_to_png(svg_data, size, target)
        print(f"Rendered {size}x{size} PNG: {target} ({target.stat().st_size:,} bytes)")

    # 3. Render multi-size favicon.ico (16, 32, 48) in src/app/favicon.ico only
    ico_frames: list[tuple[int, bytes]] = []
    tmp_dir = Path("/tmp/logo_ico_frames")
    tmp_dir.mkdir(parents=True, exist_ok=True)
    for sz in (16, 32, 48):
        tmp_png = tmp_dir / f"favicon_{sz}.png"
        render_svg_to_png(icon_card_svg_bytes, sz, tmp_png)
        ico_frames.append((sz, tmp_png.read_bytes()))
        tmp_png.unlink(missing_ok=True)

    ico_target = app_dir / "favicon.ico"
    write_multi_size_ico(ico_frames, ico_target)
    print(f"Wrote ICO: {ico_target} ({ico_target.stat().st_size:,} bytes)")

    print("All high-resolution logo assets generated successfully!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
