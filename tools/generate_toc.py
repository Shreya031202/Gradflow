import sys
import os
from gemini_hybrid import extract_chapter_headings

def generate_toc(pdf_path):
    if not os.path.exists(pdf_path):
        print(f"Error: File '{pdf_path}' not found.")
        sys.exit(1)
        
    print(f"Extracting Table of Contents from: {os.path.basename(pdf_path)}...", file=sys.stderr)
    try:
        result = extract_chapter_headings(pdf_path)
    except Exception as e:
        print(f"Failed to generate TOC: {e}", file=sys.stderr)
        sys.exit(1)
        
    print("\n\n=== COPY & PASTE LIST ===")
    
    # Check if chapters have their own numbering or if we should add it
    for i, chapter in enumerate(result.chapters, 1):
        # Determine if heading already starts with a number like "1. ", "Chapter 1", etc.
        heading = chapter.heading.strip()
        
        # We output a simple list that works great with the 'Paste TOC' feature in GradFlow
        print(f"{i}. {heading}")
        
    print("=========================\n")

if __name__ == "__main__":
    # If no argument is provided, default to the optic slides
    target = sys.argv[1] if len(sys.argv) > 1 else "/Users/Mak/01_Study/Resources/TUD/SEM 2/Optical Communication/Lecture Handouts-20250730/OC - Week 01-3 - Geometric Optics, Lenses.pdf"
    generate_toc(target)
