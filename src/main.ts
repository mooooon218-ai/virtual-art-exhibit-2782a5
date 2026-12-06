import { arNum, escapeHtml, imgSrc, loadExhibit, type Exhibit } from "./api";
import { DEMO_EXHIBIT } from "./demo";
import type { GalleryHandle, MoveKey } from "./gallery";
import { applyTheme } from "./theme";

applyTheme(undefined);

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const LOGO_PLACEHOLDER = `<svg class="logo-placeholder" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 42V22C8 13 24 5 24 5s16 8 16 17v20z"/><path d="M15 42V25c0-5 9-11 9-11s9 6 9 11v17"/><path d="M4 42h40"/></svg>`;

let exhibit: Exhibit = DEMO_EXHIBIT;
let gallery: GalleryHandle | null = null;
let galleryLoading: Promise<void> | null = null;
let current = -1;
let focused: number | null = null;

/* ---------------- welcome ---------------- */

function countLabel(n: number) {
  if (n === 0) return "لا توجد أعمال معروضة بعد";
  if (n === 1) return "عمل فني واحد بانتظارك في القاعة";
  if (n === 2) return "عملان فنيان بانتظارك في القاعة";
  return `${arNum(n)} ${n <= 10 ? "أعمال فنية" : "عملًا فنيًا"} بانتظارك في القاعة`;
}

function renderWelcome() {
  const { settings: s, artworks } = exhibit;
  applyTheme(s.theme);
  document.title = `${s.exhibitTitle} | ${s.schoolName || "معرض الفنون البصرية"}`;
  $("welcome-title").textContent = s.exhibitTitle;
  $("welcome-subtitle").textContent = s.subtitle;
  $("school-name").textContent = s.schoolName || " ";
  $("teacher-name").textContent = s.teacherName || "—";
  const logo = s.logoUrl
    ? `<img src="${escapeHtml(imgSrc(s.logoUrl, 240))}" alt="شعار ${escapeHtml(s.schoolName)}" />`
    : LOGO_PLACEHOLDER;
  $("school-logo").innerHTML = logo;
  $("hud-logo").innerHTML = logo;
  $("hud-title").textContent = s.exhibitTitle;
  $("hud-school").textContent = s.schoolName;
  $("welcome-meta").textContent = countLabel(artworks.length);
  $("welcome-strip").innerHTML = artworks
    .slice(0, 7)
    .map((a, i) => `<img src="${escapeHtml(imgSrc(a.imageUrl, 200))}" alt="" loading="lazy" style="animation-delay:${0.3 + i * 0.08}s" />`)
    .join("");

  $("index-list").innerHTML = artworks
    .map(
      (a, i) => `<li><button type="button" data-index="${i}">
        <span class="num">${arNum(i + 1)}</span>
        <img src="${escapeHtml(imgSrc(a.imageUrl, 160))}" alt="" loading="lazy" />
        <span><strong>${escapeHtml(a.title)}</strong><small>${escapeHtml(a.studentName)}</small></span>
      </button></li>`,
    )
    .join("");
}

/* ---------------- gallery ---------------- */

async function openGallery() {
  document.body.classList.replace("is-welcome", "is-gallery");
  $("welcome").hidden = true;
  $("gallery").hidden = false;
  if (gallery) {
    gallery.setPaused(false);
    $("stage").focus();
    return;
  }
  if (galleryLoading) return galleryLoading;
  galleryLoading = (async () => {
    const bar = $("loader-bar");
    const { createGallery } = await import("./gallery");
    try {
      gallery = await createGallery({
        container: $("stage"),
        artworks: exhibit.artworks,
        settings: exhibit.settings,
        onProgress: (r) => (bar.style.height = `${Math.round(r * 100)}%`),
        onSelect: openViewer,
        onFocusChange: setFocus,
      });
    } catch (err) {
      console.error(err);
      $("loader-text").textContent = "تعذّر تشغيل القاعة ثلاثية الأبعاد على هذا الجهاز. جرّبي متصفحًا آخر.";
      galleryLoading = null;
      return;
    }
    $("loader").classList.add("is-done");
    setTimeout(() => ($("loader").hidden = true), 700);
    if (!localStorage.getItem("gallery-help-seen")) showHelp(true);
    else $("stage").focus();
  })();
  return galleryLoading;
}

function closeGallery() {
  closeViewer();
  closeIndex();
  gallery?.setPaused(true);
  document.body.classList.replace("is-gallery", "is-welcome");
  $("gallery").hidden = true;
  $("welcome").hidden = false;
}

function setFocus(i: number | null) {
  focused = i;
  const chip = $("focus-chip");
  $("gallery").classList.toggle("has-focus", i !== null);
  if (i === null) {
    chip.hidden = true;
    return;
  }
  const a = exhibit.artworks[i];
  $("focus-title").textContent = a.title;
  $("focus-student").textContent = a.studentName;
  chip.hidden = false;
}

/* ---------------- viewer ---------------- */

function openViewer(i: number) {
  const list = exhibit.artworks;
  if (!list[i]) return;
  current = i;
  const a = list[i];
  const img = $<HTMLImageElement>("viewer-img");
  img.src = imgSrc(a.imageUrl, 1600);
  img.alt = `${a.title} — عمل الطالبة ${a.studentName}`;
  $("viewer-title").textContent = a.title;
  $("viewer-student").textContent = a.studentName;
  $("viewer-grade").textContent = a.grade;
  $("viewer-desc").textContent = a.description || "";
  $("viewer-count").textContent = `العمل ${arNum(i + 1)} من ${arNum(list.length)}`;
  $<HTMLButtonElement>("viewer-prev").disabled = i === 0;
  $<HTMLButtonElement>("viewer-next").disabled = i === list.length - 1;
  $("viewer").hidden = false;
  gallery?.setPaused(true);
  $("viewer-close").focus();
}

function closeViewer() {
  if ($("viewer").hidden) return;
  $("viewer").hidden = true;
  if (current >= 0) gallery?.goTo(current);
  gallery?.setPaused(false);
  $("stage").focus();
}

function stepViewer(d: number) {
  const next = current + d;
  if (next >= 0 && next < exhibit.artworks.length) openViewer(next);
}

/* ---------------- index & help ---------------- */

function openIndex() {
  $("index-panel").classList.add("is-open");
  $("index-panel").setAttribute("aria-hidden", "false");
  $("scrim").hidden = false;
  gallery?.setPaused(true);
  ($("index-list").querySelector("button") as HTMLButtonElement | null)?.focus();
}
function closeIndex() {
  if (!$("index-panel").classList.contains("is-open")) return;
  $("index-panel").classList.remove("is-open");
  $("index-panel").setAttribute("aria-hidden", "true");
  $("scrim").hidden = true;
  gallery?.setPaused(false);
}

function showHelp(show: boolean) {
  $("help").hidden = !show;
  gallery?.setPaused(show);
  if (show) $("help-close").focus();
  else {
    localStorage.setItem("gallery-help-seen", "1");
    $("stage").focus();
  }
}

/* ---------------- wiring ---------------- */

function wire() {
  $("enter-btn").addEventListener("click", async () => {
    if (location.hash !== "#gallery") history.pushState(null, "", "#gallery");
    await ready;
    openGallery();
  });
  $("exit-btn").addEventListener("click", () => {
    if (location.hash === "#gallery") history.back();
    else closeGallery();
  });
  window.addEventListener("popstate", () => (location.hash === "#gallery" ? openGallery() : closeGallery()));

  $("index-btn").addEventListener("click", openIndex);
  $("index-close").addEventListener("click", closeIndex);
  $("scrim").addEventListener("click", closeIndex);
  $("index-list").addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-index]");
    if (!btn) return;
    closeIndex();
    current = Number(btn.dataset.index);
    gallery?.goTo(current);
  });

  $("help-btn").addEventListener("click", () => showHelp(true));
  $("help-close").addEventListener("click", () => showHelp(false));

  $("focus-open").addEventListener("click", () => focused !== null && openViewer(focused));
  $("viewer-close").addEventListener("click", closeViewer);
  $("viewer").addEventListener("click", (e) => e.target === e.currentTarget && closeViewer());
  $("viewer-prev").addEventListener("click", () => stepViewer(-1));
  $("viewer-next").addEventListener("click", () => stepViewer(1));

  window.addEventListener("keydown", (e) => {
    if (!$("viewer").hidden) {
      if (e.key === "Escape") closeViewer();
      else if (e.key === "ArrowLeft") stepViewer(1); // RTL: left = next
      else if (e.key === "ArrowRight") stepViewer(-1);
      return;
    }
    if (e.key === "Escape") {
      if (!$("help").hidden) showHelp(false);
      else closeIndex();
    }
    if (e.key === "Enter" && focused !== null && document.activeElement === $("stage")) openViewer(focused);
  });

  // On-screen walk/turn pad (press and hold)
  document.querySelectorAll<HTMLButtonElement>("[data-move]").forEach((btn) => {
    const key = btn.dataset.move as MoveKey;
    const set = (on: boolean) => {
      btn.classList.toggle("is-active", on);
      gallery?.setMove(key, on);
    };
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      set(true);
    });
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) btn.addEventListener(ev, () => set(false));
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
    btn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); set(true); }
    });
    btn.addEventListener("keyup", () => set(false));
  });
}

const ready = loadExhibit()
  .then((data) => {
    exhibit = data;
  })
  .catch((err) => console.warn("Using demo exhibition data:", err))
  .then(renderWelcome);

wire();
ready.then(() => {
  if (location.hash === "#gallery") openGallery();
});
