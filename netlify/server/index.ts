import type { Config } from "@netlify/server";
import { getStore } from "@netlify/blobs";
import { asc, eq } from "drizzle-orm";
import { createHmac, createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { db } from "../../db/index.js";
import { artworks, settings } from "../../db/schema.js";
import { DEFAULT_THEME, THEME_KEYS, isHexColor, normalizeTheme } from "../../src/theme.js";

const images = getStore("artwork-images");
const COOKIE = "admin_session";
const SESSION_MS = 1000 * 60 * 60 * 12; // 12 hours
const MAX_UPLOAD = 8 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const EXT_TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
const fail = (message: string, status = 400) => json({ error: message }, status);

// ---------- auth ----------
function secret() {
  const pw = process.env.ADMIN_PASSWORD ?? "";
  return createHash("sha256").update("ibdaat:" + pw).digest();
}
function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}
function makeToken() {
  const exp = String(Date.now() + SESSION_MS);
  return `${exp}.${sign(exp)}`;
}
function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
function readCookie(req: Request, name: string) {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return "";
}
function isAdmin(req: Request) {
  if (!process.env.ADMIN_PASSWORD) return false;
  const token = readCookie(req, COOKIE);
  const [exp, sig] = token.split(".");
  if (!exp || !sig) return false;
  if (Number(exp) < Date.now()) return false;
  return safeEqual(sig, sign(exp));
}
function cookieHeader(value: string, maxAgeSec: number) {
  return `${COOKIE}=${value}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAgeSec}`;
}

// ---------- data helpers ----------
const DEFAULT_SETTINGS = {
  id: 1,
  exhibitTitle: "إبداعات طالباتنا",
  subtitle: "معرض افتراضي لأعمال الطالبات في مادة الفنون البصرية",
  schoolName: "اسم المدرسة",
  teacherName: "اسم المعلمة",
  logoUrl: "",
  theme: DEFAULT_THEME,
};

async function getSettings() {
  const [row] = await db.select().from(settings).where(eq(settings.id, 1));
  return row ?? DEFAULT_SETTINGS;
}
async function getArtworks() {
  return db.select().from(artworks).orderBy(asc(artworks.sortOrder), asc(artworks.id));
}
const text = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
function validImageUrl(v: unknown) {
  const s = text(v, 300);
  return /^\/(img|api\/images)\/[\w.-]+$/.test(s) ? s : "";
}
async function removeUploaded(url: string) {
  const m = url.match(/^\/api\/images\/([\w.-]+)$/);
  if (m) await images.delete(m[1]).catch(() => {});
}

// ---------- handler ----------
export default async (req: Request) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "");
  const method = req.method;

  try {
    // Public: whole exhibition in one request
    if (path === "/api/exhibit" && method === "GET") {
      const [s, list] = await Promise.all([getSettings(), getArtworks()]);
      return json({ settings: s, artworks: list });
    }

    // Public: uploaded images
    const imgMatch = path.match(/^\/api\/images\/([\w.-]+)$/);
    if (imgMatch && method === "GET") {
      const key = imgMatch[1];
      const data = await images.get(key, { type: "arrayBuffer" });
      if (!data) return new Response("Not found", { status: 404 });
      const ext = key.split(".").pop() ?? "jpg";
      return new Response(data, {
        headers: {
          "Content-Type": EXT_TYPES[ext] ?? "application/octet-stream",
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    // Auth
    if (path === "/api/login" && method === "POST") {
      if (!process.env.ADMIN_PASSWORD) return fail("لم تُضبط كلمة مرور الإدارة بعد.", 503);
      const body = await req.json().catch(() => ({}));
      const pw = text(body?.password, 200);
      if (!pw || !safeEqual(sign("pw:" + pw), sign("pw:" + process.env.ADMIN_PASSWORD))) {
        await new Promise((r) => setTimeout(r, 600));
        return fail("كلمة المرور غير صحيحة.", 401);
      }
      return json({ ok: true }, 200, { "Set-Cookie": cookieHeader(makeToken(), SESSION_MS / 1000) });
    }
    if (path === "/api/logout" && method === "POST") {
      return json({ ok: true }, 200, { "Set-Cookie": cookieHeader("", 0) });
    }
    if (path === "/api/session" && method === "GET") {
      return json({ admin: isAdmin(req) });
    }

    // Everything below requires admin
    if (!path.startsWith("/api/")) return new Response("Not found", { status: 404 });
    if (!isAdmin(req)) return fail("يجب تسجيل الدخول أولًا.", 401);

    if (path === "/api/upload" && method === "POST") {
      const type = (req.headers.get("content-type") ?? "").split(";")[0].trim();
      const ext = TYPES[type];
      if (!ext) return fail("نوع الملف غير مدعوم. استخدمي JPG أو PNG أو WEBP.");
      const buf = await req.arrayBuffer();
      if (buf.byteLength === 0) return fail("الملف فارغ.");
      if (buf.byteLength > MAX_UPLOAD) return fail("حجم الصورة كبير جدًا.");
      const key = `${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
      await images.set(key, buf);
      return json({ url: `/api/images/${key}` }, 201);
    }

    if (path === "/api/theme" && method === "PUT") {
      const body = await req.json();
      if (!body || !THEME_KEYS.every((key) => isHexColor(body[key]))) {
        return fail("أدخلي الألوان الأربعة بصيغة مثل #163D4A.");
      }
      const theme = normalizeTheme(body);
      const [row] = await db
        .insert(settings)
        .values({ ...DEFAULT_SETTINGS, theme })
        .onConflictDoUpdate({ target: settings.id, set: { theme, updatedAt: new Date() } })
        .returning();
      return json(row.theme);
    }

    if (path === "/api/settings" && method === "PUT") {
      const body = await req.json();
      const values = {
        exhibitTitle: text(body.exhibitTitle, 120) || DEFAULT_SETTINGS.exhibitTitle,
        subtitle: text(body.subtitle, 240),
        schoolName: text(body.schoolName, 160),
        teacherName: text(body.teacherName, 160),
        logoUrl: body.logoUrl === "" ? "" : validImageUrl(body.logoUrl),
        updatedAt: new Date(),
      };
      const previous = await getSettings();
      const [row] = await db
        .insert(settings)
        .values({ id: 1, ...values })
        .onConflictDoUpdate({ target: settings.id, set: values })
        .returning();
      if (previous.logoUrl && previous.logoUrl !== row.logoUrl) await removeUploaded(previous.logoUrl);
      return json(row);
    }

    if (path === "/api/artworks" && method === "POST") {
      const body = await req.json();
      const imageUrl = validImageUrl(body.imageUrl);
      const title = text(body.title, 160);
      const studentName = text(body.studentName, 160);
      if (!imageUrl || !title || !studentName) return fail("الصورة والعنوان واسم الطالبة حقول مطلوبة.");
      const list = await getArtworks();
      const maxOrder = list.reduce((m, a) => Math.max(m, a.sortOrder), 0);
      const [row] = await db
        .insert(artworks)
        .values({
          title,
          studentName,
          imageUrl,
          grade: text(body.grade, 80),
          description: text(body.description, 1200),
          sortOrder: maxOrder + 1,
        })
        .returning();
      return json(row, 201);
    }

    if (path === "/api/artworks/order" && method === "PUT") {
      const body = await req.json();
      const ids: number[] = Array.isArray(body.ids) ? body.ids.map(Number).filter(Number.isInteger) : [];
      await Promise.all(ids.map((id, i) => db.update(artworks).set({ sortOrder: i + 1 }).where(eq(artworks.id, id))));
      return json(await getArtworks());
    }

    const artMatch = path.match(/^\/api\/artworks\/(\d+)$/);
    if (artMatch) {
      const id = Number(artMatch[1]);
      const [existing] = await db.select().from(artworks).where(eq(artworks.id, id));
      if (!existing) return fail("العمل غير موجود.", 404);

      if (method === "PUT") {
        const body = await req.json();
        const imageUrl = validImageUrl(body.imageUrl) || existing.imageUrl;
        const title = text(body.title, 160);
        const studentName = text(body.studentName, 160);
        if (!title || !studentName) return fail("العنوان واسم الطالبة حقول مطلوبة.");
        const [row] = await db
          .update(artworks)
          .set({
            title,
            studentName,
            imageUrl,
            grade: text(body.grade, 80),
            description: text(body.description, 1200),
          })
          .where(eq(artworks.id, id))
          .returning();
        if (existing.imageUrl !== imageUrl) await removeUploaded(existing.imageUrl);
        return json(row);
      }
      if (method === "DELETE") {
        await db.delete(artworks).where(eq(artworks.id, id));
        await removeUploaded(existing.imageUrl);
        return json({ ok: true });
      }
    }

    return fail("المسار غير موجود.", 404);
  } catch (err) {
    console.error(err);
    return fail("حدث خطأ غير متوقع في الخادم.", 500);
  }
};

export const config: Config = {
  path: "/api/*",
};
