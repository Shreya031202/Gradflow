/* Wraps PDF.js: takes a File and returns extracted plain text. */
const PdfExtractor = (() => {
  async function extractText(file) {
    if (typeof pdfjsLib === 'undefined') {
      throw new Error('PDF.js failed to load. Check your network connection.');
    }
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const str = content.items.map((it) => it.str).join(' ');
      pages.push(str);
    }
    return pages.join('\n\n');
  }

  async function extractMetadata(file) {
    if (typeof pdfjsLib === 'undefined') throw new Error('PDF.js failed to load.');
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    
    const pageItems = [];
    const allTexts = [];
    
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 1.0 });
      const content = await page.getTextContent();
      
      const linesMap = new Map();
      let pageMaxFont = 0.0;
      
      content.items.forEach(item => {
        if (!item.str || !item.str.trim()) return;
        const size = Math.abs(item.transform[3] || item.transform[0]);
        const y = item.transform[5];
        pageMaxFont = Math.max(pageMaxFont, size);
        
        // Group items around the same Y coordinate
        const roundedY = Math.round(y / 4) * 4;
        if (!linesMap.has(roundedY)) {
          linesMap.set(roundedY, { textParts: [], size: 0, y: y });
        }
        const lineData = linesMap.get(roundedY);
        lineData.textParts.push(item.str.trim());
        lineData.size = Math.max(lineData.size, size);
      });
      
      const lines = Array.from(linesMap.values()).map(l => ({
        text: l.textParts.join(' ').trim(),
        size: l.size,
        y: l.y
      }));
      
      const candidates = [];
      const pageTextFragments = [];
      
      lines.forEach(line => {
        const text = line.text;
        allTexts.push(text);
        pageTextFragments.push(text);
        
        if (text.length < 2) return;
        const wordCount = text.split(/\s+/).length;
        if (wordCount > 12) return;
        if (/^\d+$/.test(text)) return;
        
        const fontRatio = pageMaxFont > 0 ? line.size / pageMaxFont : 0;
        // In PDF.js standard coordinates, Y=0 is the bottom
        const yRatio = viewport.height > 0 ? (viewport.height - line.y) / viewport.height : 1.0;
        
        let score = 0;
        if (fontRatio >= 0.95) score += 4;
        else if (fontRatio >= 0.80) score += 3;
        else if (fontRatio >= 0.65) score += 2;
        
        if (yRatio <= 0.20) score += 3;
        else if (yRatio <= 0.35) score += 2;
        
        if (wordCount >= 1 && wordCount <= 6) score += 2;
        if (/^\d/.test(text)) score += 1;
        
        candidates.push({
          text,
          font_ratio_to_page_max: Number(fontRatio.toFixed(3)),
          y_position_ratio: Number(yRatio.toFixed(3)),
          word_count: wordCount,
          heuristic_score: Number(score.toFixed(2))
        });
      });
      
      candidates.sort((a, b) => b.heuristic_score - a.heuristic_score);
      
      pageItems.push({
        page: i,
        page_summary: pageTextFragments.slice(0, 40).join(' ').substring(0, 500),
        candidates: candidates.slice(0, 5)
      });
    }
    
    // Detect repeated templates
    const textCounts = {};
    allTexts.forEach(t => { textCounts[t] = (textCounts[t] || 0) + 1; });
    const repeated = Object.entries(textCounts)
      .filter(([t, count]) => count >= 3 && t.split(/\s+/).length <= 6)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(e => e[0]);
        
    const repeatedSet = new Set(repeated);
    pageItems.forEach(pi => {
      pi.candidates.forEach(c => {
        c.repeated_across_pages = repeatedSet.has(c.text);
      });
    });
    
    return {
      document_title: file.name,
      global_stats: {
        num_pages: pdf.numPages,
        repeated_template_text: repeated
      },
      pages: pageItems
    };
  }

  function parseTOC(text) {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const chapters = [];
    const re = /^(?:chapter|module|unit|ch\.?)\s*(\d+)[\s:.\-]+(.+?)(?:\s*\.{2,}\s*\d+)?$/i;
    const numRe = /^(\d+(?:\.\d+)?)(?:[.\):-]\s*|\s+)([A-Za-z0-9].{2,}?)(?:\s*\.{2,}\s*\d+)?$/;
    for (const line of lines) {
      if (line.length > 150) continue; // Prevent massive math equations from being parsed as valid TOC chapters length
      let m = line.match(re);
      if (m) { chapters.push({ number: m[1], name: m[2].trim() }); continue; }
      m = line.match(numRe);
      if (m) chapters.push({ number: m[1], name: m[2].trim() });
    }
    return chapters;
  }

  return { extractText, extractMetadata, parseTOC };
})();
