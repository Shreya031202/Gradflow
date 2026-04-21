import fitz  # PyMuPDF
from typing import List, Dict, Optional
import os

def get_text_lines(page: fitz.Page) -> List[Dict]:
    """
    Extracts text lines from a page along with font size, text, and coordinates.
    We aggregate spans into full lines so that multi-word headings aren't split.
    """
    lines_info = []
    # get_text("dict") provides detailed layout info
    page_dict = page.get_text("dict")
    
    for block in page_dict.get("blocks", []):
        if block.get("type") == 0:  # 0 indicates a text block
            for line in block.get("lines", []):
                text_parts = []
                max_size = 0.0
                bbox = [float('inf'), float('inf'), -float('inf'), -float('inf')]
                fonts = set()
                
                for span in line.get("spans", []):
                    text = span.get("text", "").strip()
                    if text:
                        text_parts.append(text)
                        max_size = max(max_size, span.get("size", 0.0))
                        fonts.add(span.get("font", ""))
                        
                        # Expand bounding box to encompass the full line
                        sx0, sy0, sx1, sy1 = span.get("bbox", (0, 0, 0, 0))
                        bbox[0] = min(bbox[0], sx0)
                        bbox[1] = min(bbox[1], sy0)
                        bbox[2] = max(bbox[2], sx1)
                        bbox[3] = max(bbox[3], sy1)
                
                full_text = " ".join(text_parts).strip()
                if full_text:
                    lines_info.append({
                        "text": full_text,
                        "size": max_size,
                        "font": list(fonts)[0] if fonts else "",
                        "bbox": tuple(bbox)
                    })
    return lines_info

def score_candidate(line_info: Dict, page_height: float, max_font_size: float) -> float:
    """
    Scores a text line based on its likelihood of being a slide heading.
    """
    score = 0.0
    text = line_info["text"]
    y0 = line_info["bbox"][1]
    font_size = line_info["size"]
    
    # 1. Position Check
    # Headings usually live in the top 5% to 30% of the page
    relative_y = y0 / page_height
    if 0.04 <= relative_y <= 0.35:
        score += 6.0
    elif relative_y < 0.04:
        # Might be a runner header / page number / logo text
        score += 1.0
    elif relative_y > 0.4:
        # Too low on the slide to be the main heading
        score -= 8.0
        
    # 2. Font Size Check
    # Normalize against the largest font on the page to find the most prominent text
    if max_font_size > 0:
        size_ratio = font_size / max_font_size
        score += size_ratio * 12.0  # Up to 12 points for being the largest font
        
    # 3. Length Check
    # Headings shouldn't be single confusing chars, nor should they be full paragraphs
    num_words = len(text.split())
    if 1 <= num_words <= 12:
        score += 4.0
    elif num_words > 15:
        score -= 5.0  # Penalize heavy bullets/paragraphs
        
    # 4. Keyword Pattern Matching
    lower_text = text.lower()
    if lower_text.startswith("chapter") or lower_text.startswith("module") or lower_text.startswith("section") or lower_text.startswith("lecture"):
        score += 3.0
        
    return score

def extract_headings(pdf_path: str, debug: bool = False, min_score_threshold: float = 8.0) -> List[str]:
    """
    Extracts the main heading from each page of a PDF presentation.
    
    Args:
        pdf_path: Path to the PDF file.
        debug: If True, prints scoring information to the console.
        min_score_threshold: Headings scoring below this are discarded (considered no heading).
        
    Returns:
        A list of heading strings (one per page). Empty string if none found.
    """
    headings = []
    
    if not os.path.exists(pdf_path):
        raise FileNotFoundError(f"PDF not found at {pdf_path}")
        
    try:
        doc = fitz.open(pdf_path)
    except Exception as e:
        print(f"Error opening PDF: {e}")
        return []

    for page_num in range(len(doc)):
        page = doc[page_num]
        lines = get_text_lines(page)
        page_height = page.rect.height
        
        if not lines:
            headings.append("")
            if debug:
                print(f"\n--- Page {page_num + 1} ---")
                print("No text found. Possibly an image-only slide.")
            continue
            
        # Determine the maximum font size on this specific page for normalization
        max_font_size = max([line["size"] for line in lines])
        
        best_heading = ""
        best_score = -float('inf')
        
        if debug:
            print(f"\n--- Page {page_num + 1} ---")
            
        for line in lines:
            score = score_candidate(line, page_height, max_font_size)
            
            if debug and score > 0:
                print(f"Candidate: '{line['text'][:40]}...' | Size: {line['size']:.1f} | "
                      f"Y-Pos: {line['bbox'][1]:.1f} | Score: {score:.2f}")
                
            if score > best_score:
                best_score = score
                best_heading = line["text"]
                
        # If the best candidate still doesn't meet the threshold, it's likely not a heading
        if best_score < min_score_threshold:
            best_heading = ""
            if debug:
                print(f"-> Selected: NONE (Highest score {best_score:.2f} was below threshold {min_score_threshold})")
        else:
            if debug:
                print(f"-> Selected: '{best_heading}' (Score: {best_score:.2f})")
                
        headings.append(best_heading)
        
    doc.close()
    return headings

if __name__ == "__main__":
    # --- Example Usage ---
    # 1. Install dependencies: pip install PyMuPDF
    # 2. Run the script: python extract_headings.py
    
    sample_pdf = "/Users/Mak/01_Study/Resources/TUD/SEM 2/Optical Communication/Lecture Handouts-20250730/OC - Week 01-3 - Geometric Optics, Lenses.pdf" 
    output_pdf = "extracted_headings.pdf"
    
    if os.path.exists(sample_pdf):
        print(f"Extracting headings from '{sample_pdf}'...\n")
        
        # Turn debug=True to see the scoring logic in action!
        results = extract_headings(sample_pdf, debug=False)
        
        print("\n=== Extraction Results ===")
        for i, heading in enumerate(results):
            display = heading if heading else "[No Heading Detected]"
            print(f"Slide {i + 1}: {display}")
            
        # Create a new PDF to store the output
        print(f"\nSaving results to '{output_pdf}'...")
        out_doc = fitz.open()  # create new empty PDF
        page = out_doc.new_page()
        text_origin = fitz.Point(50, 50)
        
        # Generate the formatted text
        output_text = "Extracted Headings:\n\n"
        for i, heading in enumerate(results):
            display = heading if heading else "[No Heading Detected]"
            output_text += f"Slide {i + 1}: {display}\n"
            
        page.insert_text(text_origin, output_text, fontsize=12)
        out_doc.save(output_pdf)
        out_doc.close()
        print("Done!")
    else:
        print("This is an example script. Update 'sample_pdf' to point to your actual PDF path.")
