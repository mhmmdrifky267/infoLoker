const ALLOWED_TAGS = new Set(["p", "br", "ul", "ol", "li", "strong", "b", "em", "i", "h3", "h4", "a"]);
const DROP_WITH_CONTENT = /<(script|style|iframe|object|embed|template|noscript)\b[\s\S]*?<\/\1\s*>/gi;
const SAFE_ENTITY_AT_START = /^&(?:amp|lt|gt|quot|#39);/;

function escapeText(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i] as string;
    if (ch === "&") {
      out += SAFE_ENTITY_AT_START.test(s.slice(i, i + 6)) ? "&" : "&amp;";
    } else if (ch === "<") out += "&lt;";
    else if (ch === ">") out += "&gt;";
    else if (ch === '"') out += "&quot;";
    else if (ch === "'") out += "&#39;";
    else out += ch;
  }
  return out;
}

/** Hanya http(s) dan mailto yang lolos; selain itu null. */
export function sanitizeExternalUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/[\u0000-\u001f\u007f\s]/.test(trimmed)) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (u.username || u.password) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Teks polos: buang tag, karakter kontrol, dan rapikan spasi. */
export function sanitizePlainText(raw: string, maxLength = 500): string {
  return raw
    .replace(DROP_WITH_CONTENT, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/**
 * Sanitasi HTML whitelist sisi server. Semua atribut dibuang kecuali href pada <a>
 * (hanya http/https/mailto). Teks selalu di-escape.
 */
export function sanitizeJobHtml(raw: string): string {
  const cleaned = raw.replace(/<!--[\s\S]*?-->/g, "").replace(DROP_WITH_CONTENT, "");
  const tagRe = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^<>]*)>/g;
  let out = "";
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(cleaned)) !== null) {
    out += escapeText(cleaned.slice(last, m.index));
    last = m.index + m[0].length;
    const closing = m[1] === "/";
    const name = (m[2] as string).toLowerCase();
    if (!ALLOWED_TAGS.has(name)) continue;
    if (closing) {
      if (name !== "br") out += `</${name}>`;
      continue;
    }
    if (name === "a") {
      const href = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[3] ?? "");
      const safe = sanitizeExternalUrl(href?.[1] ?? href?.[2] ?? "");
      out += safe ? `<a href="${escapeText(safe)}" rel="nofollow noopener noreferrer ugc" target="_blank">` : "<a>";
    } else {
      out += `<${name}>`;
    }
  }
  out += escapeText(cleaned.slice(last));
  return out;
}
