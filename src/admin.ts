import { api, arNum, escapeHtml, imgSrc, type Artwork, type Settings } from "./api";
import { applyTheme, DEFAULT_THEME, isHexColor, normalizeTheme, THEME_KEYS, type Theme } from "./theme";

applyTheme(undefined);

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const LOGO_PLACEHOLDER = `<svg class="logo-placeholder" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 42V22C8 13 24 5 24 5s16 8 16 17v20z"/><path d="M15 42V25c0-5 9-11 9-11s9 6 9 11v17"/><path d="M4 42h40"/></svg>`;

let settings: Settings;
let artworks: Artwork[] = [];
let logoUrl = "";
let editing: Artwork | null = null;
let pendingFile: Blob | null = null;

/* ---------------- helpers ---------------- */

let toastTimer = 0;
function toast(msg: string, error = false) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.toggle("is-error", error);
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), 3200);
}

async function busy<T>(btn: HTMLElement, fn: () => Promise<T>): Promise<T | undefined> {
  btn.classList.add("is-busy");
  try {
    return await fn();
  } catch (err) {
    toast((err as Error).message, true);
  } finally {
    btn.classList.remove("is-busy");
  }
}

/** Downscale an image in the browser before upload so the gallery stays fast. */
async function resizeImage(file: File, maxSide: number, keepAlpha: boolean): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("تعذّر قراءة الصورة. جرّبي ملفًا آخر.");
  });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  if (!keepAlpha) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  const type = keepAlpha ? "image/png" : "image/jpeg";
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("تعذّر تجهيز الصورة."))), type, 0.86),
  );
}

async function upload(blob: Blob): Promise<string> {
  const { url } = await api<{ url: string }>("/api/upload", {
    method: "POST",
    headers: { "Content-Type": blob.type },
    body: blob,
  });
  return url;
}

/* ---------------- auth ---------------- */

async function boot() {
  const { admin } = await api<{ admin: boolean }>("/api/session").catch(() => ({ admin: false }));
  if (admin) await showDashboard();
  else showLogin();
}

function showLogin() {
  $("dash-view").hidden = true;
  $("login-view").hidden = false;
  $("login-password").focus();
}

$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $<HTMLInputElement>("login-password");
  $("login-error").textContent = "";
  await busy($("login-submit"), async () => {
    try {
      await api("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: input.value }),
      });
    } catch (err) {
      $("login-error").textContent = (err as Error).message;
      input.select();
      return;
    }
    input.value = "";
    await showDashboard();
  });
});

$("logout-btn").addEventListener("click", async () => {
  await api("/api/logout", { method: "POST" }).catch(() => {});
  showLogin();
});

/* ---------------- dashboard ---------------- */

async function showDashboard() {
  const data = await api<{ settings: Settings; artworks: Artwork[] }>("/api/exhibit");
  settings = data.settings;
  artworks = data.artworks;
  $("login-view").hidden = true;
  $("dash-view").hidden = false;
  fillSettings();
  fillTheme();
  renderList();
}

/* ---------------- appearance ---------------- */

const THEME_LABELS = {
  background: "الخلفية",
  primary: "الأزرار والعناوين",
  accent: "الإطارات والزخارف",
  text: "النصوص",
};

function fillTheme() {
  const theme = normalizeTheme(settings.theme);
  $("theme-fields").innerHTML = THEME_KEYS.map((key) => `
    <div class="theme-field">
      <label for="theme-${key}">${THEME_LABELS[key]}</label>
      <div class="theme-field__inputs">
        <input type="color" data-theme-color="${key}" value="${theme[key]}" aria-label="اختيار لون ${THEME_LABELS[key]}" />
        <input id="theme-${key}" name="${key}" data-theme-code="${key}" value="${theme[key]}" dir="ltr"
          required pattern="#[0-9A-Fa-f]{6}" maxlength="7" spellcheck="false" autocomplete="off"
          title="رمز من ست خانات مثل #163D4A" />
      </div>
    </div>`).join("");
  $("theme-status").textContent = "";
  applyTheme(theme);
}

function readTheme(): Theme {
  return Object.fromEntries(new FormData($<HTMLFormElement>("theme-form"))) as unknown as Theme;
}

$("theme-fields").addEventListener("input", (event) => {
  const input = event.target as HTMLInputElement;
  const key = input.dataset.themeColor ?? input.dataset.themeCode;
  if (!key || !isHexColor(input.value)) return;
  const selector = input.dataset.themeColor ? `[data-theme-code="${key}"]` : `[data-theme-color="${key}"]`;
  $<HTMLFormElement>("theme-form").querySelector<HTMLInputElement>(selector)!.value = input.value;
  applyTheme(readTheme());
  $("theme-status").textContent = "معاينة غير محفوظة. اضغطي «حفظ الألوان» لاعتمادها.";
});

$("theme-reset").addEventListener("click", () => {
  for (const key of THEME_KEYS) {
    $<HTMLInputElement>(`theme-${key}`).value = DEFAULT_THEME[key];
    $("theme-fields").querySelector<HTMLInputElement>(`[data-theme-color="${key}"]`)!.value = DEFAULT_THEME[key];
  }
  applyTheme(DEFAULT_THEME);
  $("theme-status").textContent = "تمت معاينة الألوان المقترحة. اضغطي «حفظ الألوان» لاعتمادها.";
});

$("theme-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  const theme = normalizeTheme(readTheme());
  const button = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
  button.disabled = true;
  try {
    const saved = await api<Theme>("/api/theme", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(theme),
    });
    settings.theme = saved;
    // Preserve any edits made while the save request was running.
    const current = readTheme();
    const unchanged = THEME_KEYS.every((key) => current[key].toUpperCase() === theme[key]);
    $("theme-status").textContent = unchanged
      ? "تم حفظ الألوان. افتحي المعرض أو أعيدي تحميله لمشاهدتها."
      : "تم حفظ الألوان المرسلة. لديكِ تعديلات أحدث تحتاج إلى الحفظ.";
    toast("تم حفظ الألوان بنجاح ✓");
  } catch (error) {
    $("theme-status").textContent = "تعذّر حفظ الألوان. المعاينة الحالية غير محفوظة.";
    toast((error as Error).message, true);
  } finally {
    button.disabled = false;
  }
});

function fillSettings() {
  const form = $<HTMLFormElement>("settings-form");
  for (const key of ["exhibitTitle", "subtitle", "schoolName", "teacherName"] as const) {
    (form.elements.namedItem(key) as HTMLInputElement).value = settings[key] ?? "";
  }
  logoUrl = settings.logoUrl;
  renderLogo();
  $("top-title").textContent = `${settings.exhibitTitle} — ${settings.schoolName}`;
}

function renderLogo() {
  $("logo-preview").innerHTML = logoUrl ? `<img src="${escapeHtml(imgSrc(logoUrl, 240))}" alt="شعار المدرسة" />` : LOGO_PLACEHOLDER;
  $<HTMLButtonElement>("logo-remove").hidden = !logoUrl;
}

$("logo-input").addEventListener("change", async (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  await busy($("logo-preview"), async () => {
    const blob = await resizeImage(file, 512, true);
    logoUrl = await upload(blob);
    renderLogo();
    toast("تم رفع الشعار. اضغطي «حفظ البيانات» لاعتماده.");
  });
});
$("logo-remove").addEventListener("click", () => {
  logoUrl = "";
  renderLogo();
  toast("ستُزال صورة الشعار عند الحفظ.");
});

$("settings-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget as HTMLFormElement;
  const fd = new FormData(form);
  await busy(form.querySelector("button[type=submit]")!, async () => {
    settings = await api<Settings>("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...Object.fromEntries(fd), logoUrl }),
    });
    fillSettings();
    toast("تم حفظ بيانات المعرض بنجاح ✓");
  });
});

/* ---------------- artworks list ---------------- */

const ICONS = {
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/></svg>',
  del: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
};

function renderList() {
  $("art-count").textContent = arNum(artworks.length);
  $("art-empty").hidden = artworks.length > 0;
  $("art-list").innerHTML = artworks
    .map(
      (a, i) => `<li class="art-item" data-id="${a.id}">
        <span class="num">${arNum(i + 1)}</span>
        <img src="${escapeHtml(imgSrc(a.imageUrl, 240))}" alt="" loading="lazy" />
        <div>
          <h3>${escapeHtml(a.title)}</h3>
          <p>${escapeHtml(a.studentName)}${a.grade ? " · " + escapeHtml(a.grade) : ""}</p>
          ${a.description ? `<p class="desc">${escapeHtml(a.description)}</p>` : ""}
        </div>
        <div class="art-actions">
          <button class="icon-btn" data-act="up" type="button" aria-label="تقديم العمل" title="تقديم" ${i === 0 ? "disabled" : ""}>${ICONS.up}</button>
          <button class="icon-btn" data-act="down" type="button" aria-label="تأخير العمل" title="تأخير" ${i === artworks.length - 1 ? "disabled" : ""}>${ICONS.down}</button>
          <button class="btn btn--ghost btn--sm" data-act="edit" type="button">${ICONS.edit} تعديل</button>
          <button class="btn btn--danger btn--sm" data-act="del" type="button">${ICONS.del} حذف</button>
        </div>
      </li>`,
    )
    .join("");
}

$("art-list").addEventListener("click", async (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-act]");
  if (!btn) return;
  const id = Number(btn.closest<HTMLElement>(".art-item")!.dataset.id);
  const idx = artworks.findIndex((a) => a.id === id);
  const art = artworks[idx];
  switch (btn.dataset.act) {
    case "edit":
      openEditor(art);
      break;
    case "del":
      if (!confirm(`هل تريدين حذف «${art.title}» نهائيًا من المعرض؟`)) return;
      await busy(btn, async () => {
        await api(`/api/artworks/${id}`, { method: "DELETE" });
        artworks.splice(idx, 1);
        renderList();
        toast("تم حذف العمل.");
      });
      break;
    case "up":
    case "down": {
      const to = btn.dataset.act === "up" ? idx - 1 : idx + 1;
      if (to < 0 || to >= artworks.length) return;
      const order = artworks.slice();
      [order[idx], order[to]] = [order[to], order[idx]];
      artworks = order;
      renderList();
      await busy($("art-list"), async () => {
        artworks = await api<Artwork[]>("/api/artworks/order", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: order.map((a) => a.id) }),
        });
        renderList();
        toast("تم حفظ الترتيب الجديد.");
      });
      break;
    }
  }
});

/* ---------------- editor ---------------- */

const editor = $<HTMLDialogElement>("editor");
const editorForm = $<HTMLFormElement>("editor-form");
const preview = $<HTMLImageElement>("editor-preview");

function setPreview(src: string) {
  preview.hidden = !src;
  if (src) preview.src = src;
  $("drop").classList.toggle("has-image", !!src);
  $("drop-text").textContent = src ? "تغيير الصورة" : "اضغطي لاختيار صورة العمل أو اسحبيها هنا";
}

function openEditor(art: Artwork | null) {
  editing = art;
  pendingFile = null;
  editorForm.reset();
  $("editor-error").textContent = "";
  $("editor-title").textContent = art ? "تعديل العمل" : "إضافة عمل جديد";
  if (art) {
    for (const key of ["title", "studentName", "grade", "description"] as const) {
      (editorForm.elements.namedItem(key) as HTMLInputElement).value = art[key] ?? "";
    }
  }
  setPreview(art ? imgSrc(art.imageUrl, 800) : "");
  editor.showModal();
}

async function pickFile(file: File | undefined) {
  if (!file) return;
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
    $("editor-error").textContent = "نوع الملف غير مدعوم. استخدمي JPG أو PNG أو WEBP.";
    return;
  }
  $("editor-error").textContent = "";
  try {
    pendingFile = await resizeImage(file, 1800, false);
    setPreview(URL.createObjectURL(pendingFile));
  } catch (err) {
    $("editor-error").textContent = (err as Error).message;
  }
}

$("add-btn").addEventListener("click", () => openEditor(null));
$("editor-cancel").addEventListener("click", () => editor.close());
$("editor-cancel-x").addEventListener("click", () => editor.close());
$<HTMLInputElement>("editor-file").addEventListener("change", (e) => {
  const input = e.target as HTMLInputElement;
  pickFile(input.files?.[0]);
  input.value = "";
});
const drop = $("drop");
drop.addEventListener("dragover", (e) => {
  e.preventDefault();
  drop.classList.add("is-over");
});
drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
drop.addEventListener("drop", (e) => {
  e.preventDefault();
  drop.classList.remove("is-over");
  pickFile(e.dataTransfer?.files[0]);
});

editorForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = Object.fromEntries(new FormData(editorForm)) as Record<string, string>;
  if (!editing && !pendingFile) {
    $("editor-error").textContent = "يرجى اختيار صورة العمل.";
    return;
  }
  await busy($("editor-save"), async () => {
    try {
      const imageUrl = pendingFile ? await upload(pendingFile) : editing!.imageUrl;
      const body = JSON.stringify({ ...fd, imageUrl });
      const headers = { "Content-Type": "application/json" };
      if (editing) {
        const updated = await api<Artwork>(`/api/artworks/${editing.id}`, { method: "PUT", headers, body });
        artworks = artworks.map((a) => (a.id === updated.id ? updated : a));
        toast("تم حفظ التعديلات ✓");
      } else {
        const created = await api<Artwork>("/api/artworks", { method: "POST", headers, body });
        artworks.push(created);
        toast("تمت إضافة العمل إلى المعرض ✓");
      }
      renderList();
      editor.close();
    } catch (err) {
      $("editor-error").textContent = (err as Error).message;
    }
  });
});

boot();
