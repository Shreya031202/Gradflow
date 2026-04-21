#!/usr/bin/env python3
"""
extract_chapters.py — Extract chapter list from a syllabus PDF and write it
to a clean output PDF (one chapter per line).

Usage:
    python3 extract_chapters.py input.pdf [output.pdf]

Strategy:
    1. Try the PDF's built-in outline (bookmarks) — most accurate.
    2. Fallback: regex-scan extracted text for "Chapter N: ...", "Module N ...",
       "Unit N ...", or numbered "1. Title" / "1.1 Title" lines.

Dependencies:
    pip install pypdf reportlab
"""

import re
import sys
from pathlib import Path

try:
    from pypdf import PdfReader
except ImportError:
    sys.exit("Missing dependency: pip install pypdf reportlab")

try:
    from reportlab.lib.pagesizes import LETTER
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import inch
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
except ImportError:
    sys.exit("Missing dependency: pip install reportlab")


CHAPTER_PATTERNS = [
    re.compile(r"^\s*(chapter|module|unit|lesson|ch\.?)\s*(\d+)[\s:.\-]+(.+?)(?:\s*\.{2,}\s*\d+)?\s*$", re.I),
    re.compile(r"^\s*(\d+(?:\.\d+)?)[\s:.\-]+([A-Z][^\d].{2,}?)(?:\s*\.{2,}\s*\d+)?\s*$"),
]


def from_outline(reader: PdfReader):
    """Walk the PDF outline tree and pull top-level / numbered entries."""
    chapters = []

    def walk(items):
        for it in items:
            if isinstance(it, list):
                walk(it)
            else:
                title = getattr(it, "title", None)
                if title and title.strip():
                    chapters.append(title.strip())

    try:
        outline = reader.outline
        if outline:
            walk(outline)
    except Exception:
        pass
    return chapters


def from_text(reader: PdfReader):
    """Regex-scan extracted text for chapter-like lines."""
    chapters, seen = [], set()
    for page in reader.pages:
        try:
            text = page.extract_text() or ""
        except Exception:
            continue
        for line in text.splitlines():
            line = line.strip()
            if not line or len(line) > 200:
                continue
            for pat in CHAPTER_PATTERNS:
                m = pat.match(line)
                if not m:
                    continue
                if m.re is CHAPTER_PATTERNS[0]:
                    num, name = m.group(2), m.group(3).strip()
                else:
                    num, name = m.group(1), m.group(2).strip()
                key = f"{num}|{name.lower()}"
                if key in seen:
                    break
                seen.add(key)
                chapters.append(f"Chapter {num}: {name}")
                break
    return chapters


def extract_chapters(pdf_path: Path):
    reader = PdfReader(str(pdf_path))
    chapters = from_outline(reader)
    if not chapters:
        chapters = from_text(reader)
    # Filter junk: drop ultra-short or page-number-only entries
    chapters = [c for c in chapters if len(c) >= 4 and not re.fullmatch(r"\d+", c)]
    return chapters


def write_pdf(chapters, source_name: str, out_path: Path):
    doc = SimpleDocTemplate(
        str(out_path),
        pagesize=LETTER,
        leftMargin=0.9 * inch,
        rightMargin=0.9 * inch,
        topMargin=1 * inch,
        bottomMargin=1 * inch,
    )
    styles = getSampleStyleSheet()
    title_style = styles["Title"]
    meta_style = ParagraphStyle("meta", parent=styles["Normal"], textColor="#666666", fontSize=10, spaceAfter=18)
    item_style = ParagraphStyle("item", parent=styles["Normal"], fontSize=12, leading=18, spaceAfter=4)

    story = [
        Paragraph("Extracted Chapters", title_style),
        Paragraph(f"Source: {source_name} &nbsp;·&nbsp; {len(chapters)} chapters", meta_style),
        Spacer(1, 6),
    ]
    if not chapters:
        story.append(Paragraph("<i>No chapters detected.</i>", item_style))
    else:
        for i, ch in enumerate(chapters, 1):
            safe = ch.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            story.append(Paragraph(f"{i}. {safe}", item_style))

    doc.build(story)


def main():
    if len(sys.argv) < 2:
        sys.exit("Usage: python3 extract_chapters.py input.pdf [output.pdf]")
    src = Path(sys.argv[1]).expanduser().resolve()
    if not src.exists():
        sys.exit(f"File not found: {src}")
    out = Path(sys.argv[2]).expanduser().resolve() if len(sys.argv) > 2 else src.with_name(src.stem + "_chapters.pdf")

    print(f"→ Reading {src.name}")
    chapters = extract_chapters(src)
    print(f"→ Found {len(chapters)} chapters")
    for c in chapters:
        print(f"   • {c}")
    write_pdf(chapters, src.name, out)
    print(f"✓ Wrote {out}")


if __name__ == "__main__":
    main()
