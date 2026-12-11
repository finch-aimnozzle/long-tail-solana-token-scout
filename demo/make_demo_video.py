#!/usr/bin/env python3
"""Render the captioned demo slideshow (<=3 min) from the live agent capture.

Slides are drawn with PIL, then concatenated with ffmpeg.
Usage: python3 demo/make_demo_video.py
Output: demo/long-tail-scout-demo.mp4
"""
import subprocess
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
DEMO = ROOT / "demo"
W, H = 1280, 720
BG = (13, 17, 23)
FG = (230, 237, 243)
ACCENT = (88, 214, 141)
MUTED = (139, 148, 158)

SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
SANS_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"


def font(path, size):
    return ImageFont.truetype(path, size)


def slide(title, body_lines, caption, mono=False):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 10], fill=ACCENT)
    d.text((60, 48), title, font=font(SANS_B, 44), fill=FG)
    y = 140
    body_font = font(MONO, 21) if mono else font(SANS, 30)
    for line in body_lines:
        for wrapped in textwrap.wrap(line, width=88 if mono else 58) or [""]:
            d.text((60, y), wrapped, font=body_font, fill=FG)
            y += 30 if mono else 42
        y += 8
    # caption bar
    d.rectangle([0, H - 110, W, H], fill=(0, 0, 0))
    cy = H - 96
    for wrapped in textwrap.wrap(caption, width=72):
        d.text((60, cy), wrapped, font=font(SANS, 26), fill=(255, 235, 170))
        cy += 34
    return img


def main():
    live = (DEMO / "agent-live-output.txt").read_text().strip().splitlines()
    slides = [
        (15, slide(
            "Long-Tail Solana Token Scout",
            ["Discovering and scoring the long tail of Solana",
             "Powered by the CoinGecko Onchain API",
             "",
             "Superteam Long Tail hackathon — AI Agents track",
             "Finch Aimnozzle · @Zeentel"],
            "Long-Tail Solana Token Scout — discovering and scoring the long "
            "tail of Solana, powered by the CoinGecko Onchain API.")),
        (20, slide(
            "The problem",
            ["Thousands of new Solana pools launch every week.",
             "Discovery tools only show the top 50.",
             "The long tail is invisible — where the earliest",
             "entries AND the fastest rugs live."],
            "Solana sees thousands of new pools a week. Discovery tools show "
            "the top fifty. The long tail is invisible.")),
        (25, slide(
            "Live scout run (CoinGecko Analyst API)",
            live[:13],
            "The agent fetches trending and new Solana pools from CoinGecko "
            "and ranks them live. Top pick CASH, score 91, grade A.",
            mono=True)),
        (30, slide(
            "Explainable scoring (0-100)",
            ["Liquidity depth 25% · 24h volume 20%",
             "Trader activity + breadth 15% · pool age 15%",
             "Momentum 15% (clamped, no pump-chasing)",
             "Risk penalty up to -30 with readable flags:",
             "  volume >> liquidity = wash-trading signature",
             "  pool < 1-6 hours old · extreme 24h moves"],
            "Every score is explainable. Every point earned or lost has a "
            "stated reason — no black box.")),
        (20, slide(
            "CoinGecko API + Solana",
            ["GET /onchain/networks/solana/trending_pools",
             "GET /onchain/networks/solana/new_pools",
             "GET /onchain/networks/solana/pools/{address}",
             "GET /onchain/search/pools?network=solana",
             "",
             "SPL tokens, mint + pool addresses, Solscan links."],
            "Four CoinGecko Onchain endpoints on networks/solana do all the "
            "work. No mock chain data.")),
        (20, slide(
            "An agent that watches the tail",
            ["npm run agent:once   one ranked cycle",
             "npm run agent        loops every 15 minutes",
             "npm run dev          web dashboard",
             "npm test             19/19 tests passing"],
            "As an agent it loops unattended, watching the tail. The scoring "
            "engine is pure and unit-tested, 19 of 19.")),
        (15, slide(
            "Scored in the open",
            ["CoinGecko data. Solana's long tail.",
             "Scored in the open.",
             "",
             "Finch Aimnozzle · X @Zeentel",
             "Superteam finchaimnozzle"],
            "Long-Tail Scout: CoinGecko data, Solana's long tail, scored in "
            "the open.")),
    ]
    total = sum(d for d, _ in slides)
    assert total <= 180, total
    listfile = DEMO / "slides.txt"
    with open(listfile, "w") as fh:
        for i, (dur, img) in enumerate(slides):
            p = DEMO / f"slide-{i}.png"
            img.save(p)
            fh.write(f"file '{p}'\nduration {dur}\n")
        fh.write(f"file '{DEMO / f'slide-{len(slides)-1}.png'}'\n")
    out = DEMO / "long-tail-scout-demo.mp4"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(listfile),
         "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-r", "30", "-t", str(total),
         str(out)],
        check=True, capture_output=True)
    print(f"wrote {out} ({total}s, {out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
