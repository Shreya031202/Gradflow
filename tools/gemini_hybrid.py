import os
from dotenv import load_dotenv

load_dotenv()

import fitz
import json
from collections import Counter
from typing import List
from pydantic import BaseModel, Field
from google import genai
from google.genai import types

# -----------------------------
# Structured output models
# -----------------------------
class ChapterItem(BaseModel):
    heading: str = Field(description="Major chapter or section heading")
    page: int = Field(description="1-based page number where the chapter starts")
    confidence: float = Field(description="Confidence score from 0.0 to 1.0")
    reason: str = Field(description="Short reason why this was selected")

class ChapterExtractionResult(BaseModel):
    chapters: List[ChapterItem]

# -----------------------------
# Prompt templates
# -----------------------------
SYSTEM_INSTRUCTION = """
You are a precise document-structure extraction engine.
Your goal is to identify only major chapter or main section headings from PDF metadata.
You must be conservative. If uncertain, exclude rather than invent.
Return valid structured data only.
""".strip()

USER_PROMPT_TEMPLATE = """
You are a document-structure analyst.

Your task is to identify only the true chapter-level or major section headings of a PDF document.

You will receive structured page-level metadata extracted from the PDF. Do NOT assume that the largest text on each page is a chapter heading. Many pages may contain:
- ordinary slide titles
- subsection headings
- agenda slides
- decorative text
- repeated template text
- appendix or thank-you slides

Your job is to analyze the full document globally and infer the major document structure.

Rules:
1. Return only headings that represent major chapter/section boundaries in the overall document.
2. Reject ordinary slide titles, bullet headings, repeated headers/footers, page numbers, decorative text, and template text.
3. Prefer headings that:
   - introduce a broad new topic
   - are visually prominent
   - are semantically broader than subsection titles
   - may be followed by multiple pages discussing that topic
4. Do not rely only on numbering patterns.
5. If a heading is repeated across pages as a template element, reject it.
6. If two candidates are very similar, keep the broader chapter-level one.
7. If the document genuinely has no chapter structure, return an empty list rather than inventing chapters.

Analyze this metadata and return only the chapter-level headings.
DOCUMENT_METADATA:
{document_metadata_json}
""".strip()

# -----------------------------
# Stage 1 & 2: Local PDF extraction (Deterministic)
# -----------------------------
def extract_pdf_metadata(pdf_path: str) -> dict:
    if not os.path.exists(pdf_path):
        raise FileNotFoundError(f"PDF not found: {pdf_path}")
        
    doc = fitz.open(pdf_path)

    all_texts = []
    page_items = []

    for page_index in range(len(doc)):
        page = doc[page_index]
        page_rect = page.rect
        blocks = page.get_text("dict").get("blocks", [])

        candidates = []
        page_text_fragments = []
        page_max_font = 0.0
        spans_data = []

        # Collect spans
        for block in blocks:
            if "lines" not in block:
                continue
            for line in block["lines"]:
                for span in line["spans"]:
                    text = span.get("text", "").strip()
                    if not text:
                        continue

                    size = float(span.get("size", 0))
                    bbox = span.get("bbox", [0, 0, 0, 0])
                    flags = span.get("flags", 0)

                    page_max_font = max(page_max_font, size)

                    spans_data.append({
                        "text": text,
                        "size": size,
                        "bbox": bbox,
                        "flags": flags,
                    })

                    all_texts.append(text)
                    page_text_fragments.append(text)

        # Build heading candidates
        for item in spans_data:
            text = item["text"]
            size = item["size"]
            x0, y0, x1, y1 = item["bbox"]

            if len(text) < 2:
                continue
            if len(text.split()) > 12:
                continue
            if text.isdigit():
                continue

            font_ratio = size / page_max_font if page_max_font else 0.0
            y_ratio = y0 / page_rect.height if page_rect.height else 1.0

            heuristic_score = 0.0
            if font_ratio >= 0.95:
                heuristic_score += 4
            elif font_ratio >= 0.80:
                heuristic_score += 3
            elif font_ratio >= 0.65:
                heuristic_score += 2

            if y_ratio <= 0.20:
                heuristic_score += 3
            elif y_ratio <= 0.35:
                heuristic_score += 2

            if 1 <= len(text.split()) <= 6:
                heuristic_score += 2

            if any(ch.isdigit() for ch in text[:4]):
                heuristic_score += 1

            candidates.append({
                "text": text,
                "font_ratio_to_page_max": round(font_ratio, 3),
                "y_position_ratio": round(y_ratio, 3),
                "word_count": len(text.split()),
                "heuristic_score": round(heuristic_score, 2),
            })

        # Keep top few candidates only
        candidates = sorted(candidates, key=lambda x: x["heuristic_score"], reverse=True)[:5]

        page_summary = " ".join(page_text_fragments[:40])[:500]

        page_items.append({
            "page": page_index + 1,
            "page_summary": page_summary,
            "candidates": candidates,
        })

    # Detect repeated texts globally (Templates/Footers)
    counts = Counter(all_texts)
    repeated_template_text = [t for t, c in counts.items() if c >= 3 and len(t.split()) <= 6][:20]

    # Mark repeated_across_pages
    repeated_set = set(repeated_template_text)
    for page in page_items:
        for c in page["candidates"]:
            c["repeated_across_pages"] = c["text"] in repeated_set

    metadata = {
        "document_title": os.path.basename(pdf_path),
        "global_stats": {
            "num_pages": len(doc),
            "repeated_template_text": repeated_template_text,
        },
        "pages": page_items,
    }

    doc.close()
    return metadata

# -----------------------------
# Stage 4 & 5: LLM Reasoning
# -----------------------------
def get_gemini_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise EnvironmentError(
            "GEMINI_API_KEY is not set. Please export it or define it in your .env / console "
            "before running this script."
        )
    return genai.Client(api_key=api_key)

def extract_chapters_with_gemini(document_metadata: dict,
                                 model: str = "gemini-2.5-flash") -> ChapterExtractionResult:
    client = get_gemini_client()

    user_prompt = USER_PROMPT_TEMPLATE.format(
        document_metadata_json=json.dumps(document_metadata, ensure_ascii=False, indent=2)
    )

    print(f"[*] Calling {model} with compact metadata ({len(user_prompt)} characters)...")
    
    response = client.models.generate_content(
        model=model,
        contents=user_prompt,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
            response_mime_type="application/json",
            response_schema=ChapterExtractionResult,
            temperature=0.1,
        ),
    )

    if hasattr(response, "parsed") and response.parsed is not None:
        return response.parsed

    text = getattr(response, "text", None)
    if not text:
        raise ValueError("No structured response returned by Gemini.")
    return ChapterExtractionResult.model_validate_json(text)

# -----------------------------
# End-to-end Runner
# -----------------------------
def extract_chapter_headings(pdf_path: str, model: str = "gemini-2.5-flash") -> ChapterExtractionResult:
    print(f"[*] Extracting PDF metadata locally -> {pdf_path}")
    metadata = extract_pdf_metadata(pdf_path)
    
    print(f"[*] Generated metadata for {metadata['global_stats']['num_pages']} pages.")
    print(f"[*] Repeated texts detected: {len(metadata['global_stats']['repeated_template_text'])} blocks")
    
    return extract_chapters_with_gemini(metadata, model=model)


if __name__ == "__main__":
    # Feel free to change this hardcoded path to your actual PDF!
    target_pdf = "/Users/Mak/01_Study/Resources/TUD/SEM 2/Optical Communication/Lecture Handouts-20250730/OC - Week 01-3 - Geometric Optics, Lenses.pdf"
    
    if os.path.exists(target_pdf):
        try:
            result = extract_chapter_headings(target_pdf)
            print("\n=== FINAL EXTRACTED CHAPTERS ===")
            print(result.model_dump_json(indent=2, ensure_ascii=False))
        except Exception as e:
            print(f"\n[!] Error during extraction: {e}")
            print("\nEnsure you have run:")
            print("pip install -U google-genai pymupdf pydantic")
            print("export GEMINI_API_KEY='...'")
    else:
        print(f"[!] Example PDF not found: {target_pdf}")
        print("Update 'target_pdf' in __main__ to a valid file path.")
