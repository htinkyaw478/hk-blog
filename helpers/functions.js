const getSessionFlash = (req) => {
  const old = req.session ? req.session.old || {} : {};
  const message = req.session ? req.session.message || null : null;
  if (req.session) {
    delete req.session.old;
    delete req.session.message;
  }
  return { old, message };
};

const checkUserAccess = (req, res, user, viewPath, title) => {
  if (user === undefined || user.length === 0) {
    res.render(viewPath, {
      title,
      message: "User not found",
      old: null,
      user: null,
    });
    return false;
  }
  if (req.session.userId !== user.id) {
    res.render(viewPath, {
      title,
      message: "You are not authorized to view this profile",
      old: null,
      user: null,
    });
    return false;
  }
  return true;
};

/**
 * Strip HTML tags and decode basic entities for clean feed excerpts.
 */
const stripHtml = (html) => {
  if (!html || typeof html !== "string") return "";
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
};

/**
 * Generate a clean Medium-style excerpt from rich HTML content.
 */
const getExcerpt = (html, maxLength = 145) => {
  const text = stripHtml(html);
  if (text.length <= maxLength) return text;
  const sliced = text.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).trim() + "…";
};

/**
 * Calculate estimated reading time in minutes (200 wpm average).
 */
const calcReadTime = (html) => {
  const text = stripHtml(html);
  if (!text) return 1;
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
};

/**
 * Format date in crisp Medium style (e.g., "Nov 18" or "Nov 18, 2025").
 */
const formatMediumDate = (dateInput) => {
  if (!dateInput) return "";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  const now = new Date();
  const options =
    d.getFullYear() === now.getFullYear()
      ? { month: "short", day: "numeric" }
      : { month: "short", day: "numeric", year: "numeric" };
  return d.toLocaleDateString("en-US", options);
};

module.exports = {
  getSessionFlash,
  checkUserAccess,
  stripHtml,
  getExcerpt,
  calcReadTime,
  formatMediumDate,
};
