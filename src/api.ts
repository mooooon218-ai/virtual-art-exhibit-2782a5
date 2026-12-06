import type { Theme } from "./theme";

export interface Settings {
  exhibitTitle: string;
  subtitle: string;
  schoolName: string;
  teacherName: string;
  logoUrl: string;
  theme?: Partial<Theme>;
}

export interface Artwork {
  id: number;
  title: string;
  studentName: string;
  grade: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
}

export interface Exhibit {
  settings: Settings;
  artworks: Artwork[];
}

/** Resized image URL. Bundled images go through the Netlify Image CDN; uploads are already resized on upload. */
export function imgSrc(url: string, width: number): string {
  if (!url) return "";
  if (url.startsWith("/img/") && !import.meta.env.DEV) {
    return `/.netlify/images?url=${encodeURIComponent(url)}&w=${width}&fm=webp&q=82`;
  }
  return url;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, { credentials: "same-origin", ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "تعذّر الاتصال بالخادم، حاولي مرة أخرى.");
  return data as T;
}

export const loadExhibit = () => api<Exhibit>("/api/exhibit");

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
export const arNum = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
