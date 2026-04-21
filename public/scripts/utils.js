/* Helpers — pure functions used across the app. */
const Utils = (() => {
  const uid = (prefix = 'id') =>
    `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const SUBJECT_COLORS = [
    '#3b82f6', '#8b5cf6', '#10b981', '#ef4444',
    '#f59e0b', '#ec4899', '#06b6d4', '#84cc16',
  ];

  const colorForIndex = (i) => SUBJECT_COLORS[i % SUBJECT_COLORS.length];

  const daysBetween = (a, b) => {
    const ms = new Date(b).setHours(0,0,0,0) - new Date(a).setHours(0,0,0,0);
    return Math.round(ms / 86400000);
  };

  const todayISO = () => new Date().toISOString().slice(0, 10);

  const fmtDate = (iso) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const escapeHTML = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  const debounce = (fn, ms = 200) => {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  };

  const progressColor = (pct) => (pct < 31 ? 'red' : pct < 70 ? 'amber' : 'green');

  const daysUrgency = (days) => (days < 14 ? 'red' : days < 30 ? 'amber' : 'green');

  function compressImage(file, maxSize = 800, quality = 0.6) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let w = img.width;
        let h = img.height;
        if (w > maxSize || h > maxSize) {
          if (w > h) { h = (maxSize / w) * h; w = maxSize; }
          else { w = (maxSize / h) * w; h = maxSize; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl.split(',')[1]); // pure base64
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  const QUOTES = [
    "The secret of getting ahead is getting started. – Mark Twain",
    "It always seems impossible until it's done. – Nelson Mandela",
    "Success is the sum of small efforts, repeated day in and day out. – Robert Collier",
    "Don't let what you cannot do interfere with what you can do. – John Wooden",
    "The expert in anything was once a beginner. – Helen Hayes",
    "There are no shortcuts to any place worth going. – Beverly Sills",
    "Strive for progress, not perfection.",
    "Focus on being productive instead of busy. – Tim Ferriss",
    "Doubt kills more dreams than failure ever will. – Suzy Kassem",
    "The only way to do great work is to love what you do. – Steve Jobs",
    "Every accomplishment starts with the decision to try. – John F. Kennedy",
    "Quality is not an act, it is a habit. – Aristotle",
    "Don't watch the clock; do what it does. Keep going. – Sam Levenson",
    "We generate fears while we sit. We overcome them by action. – Dr. Rollo May",
    "Your future is created by what you do today, not tomorrow. – Robert Kiyosaki"
  ];

  return { uid, SUBJECT_COLORS, colorForIndex, daysBetween, todayISO, fmtDate, escapeHTML, clamp, debounce, progressColor, daysUrgency, compressImage, QUOTES };
})();
