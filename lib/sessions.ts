export const SESSION_BUCKET = "session-files";
export const MAX_SLIDES_BYTES = 50 * 1024 * 1024;
export const SLIDES_ACCEPT = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-powerpoint",
];

export type ClassSession = {
  id: string;
  title: string;
  held_on: string | null;
  summary: string | null;
  recording_url: string | null;
  slides_path: string | null;
  slides_name: string | null;
  slides_url: string | null;
  published: boolean;
  academy_step: string | null;
  created_at: string;
  updated_at: string;
};

export const SESSION_COLUMNS =
  "id, title, held_on, summary, recording_url, slides_path, slides_name, slides_url, published, academy_step, created_at, updated_at";

/** "Tuesday, 15 December 2026" from a date column (no timezone shift). */
export function formatSessionDate(value: string | null | undefined) {
  if (!value) return "";
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Accepts a plain link or a pasted embed code (`<iframe src="…">`) and returns just the link. */
export function cleanRecordingInput(raw: string): string {
  const value = raw.trim();
  const src = value.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  return (src ? src[1] : value).replace(/&amp;/g, "&");
}

/**
 * Turns a share link into a URL that can be embedded in an <iframe>, or null if we don't
 * recognise the host (the page then shows a plain "Watch recording" link instead).
 */
export function toEmbedUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(cleanRecordingInput(raw));
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\./, "");

  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const v = url.searchParams.get("v");
    if (v) return `https://www.youtube-nocookie.com/embed/${v}?rel=0`;
    const m = url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/);
    return m ? `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0` : null;
  }
  if (host === "drive.google.com") {
    const m = url.pathname.match(/\/file\/d\/([\w-]+)/);
    const id = m?.[1] ?? url.searchParams.get("id");
    return id ? `https://drive.google.com/file/d/${id}/preview` : null;
  }
  if (host === "vimeo.com") {
    const m = url.pathname.match(/^\/(\d+)/);
    return m ? `https://player.vimeo.com/video/${m[1]}` : null;
  }
  if (host === "player.vimeo.com") return url.toString();
  if (host === "share.fireflies.ai" || host === "app.fireflies.ai") {
    // share.fireflies.ai/embed/meetings/ID, or a view link ending in ::ID
    const m = url.pathname.match(/\/embed\/meetings\/(\w+)/) ?? url.pathname.match(/::(\w+)\/?$/);
    return m ? `https://share.fireflies.ai/embed/meetings/${m[1]}` : null;
  }
  if (host === "loom.com") {
    const m = url.pathname.match(/^\/(?:share|embed)\/(\w+)/);
    return m ? `https://www.loom.com/embed/${m[1]}` : null;
  }
  return null;
}

export function isHttpUrl(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}
