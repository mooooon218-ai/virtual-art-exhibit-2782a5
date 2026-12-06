import * as THREE from "three";
import { normalizeTheme, mixColor, foregroundColor, type Theme } from "./theme";
import { imgSrc, type Artwork, type Settings } from "./api";

export type MoveKey = "forward" | "back" | "turnLeft" | "turnRight";

export interface GalleryOptions {
  container: HTMLElement;
  artworks: Artwork[];
  settings: Settings;
  onProgress?: (ratio: number) => void;
  onSelect?: (index: number) => void;
  onFocusChange?: (index: number | null) => void;
}

export interface GalleryHandle {
  setMove(key: MoveKey, active: boolean): void;
  goTo(index: number): void;
  setPaused(paused: boolean): void;
  dispose(): void;
}

// ---------- hall dimensions (metres) ----------
const WIDTH = 11;
const HEIGHT = 6.6;
const BAY = 6.4;
const END_SPACE = 3.2;
const EYE = 1.62;
const ART_CENTER_Y = 2.15;
const ART_MAX_W = 2.7;
const ART_MAX_H = 1.95;
const VIEW_DIST = 3.3;



/* ---------------- procedural textures ---------------- */

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function noise(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number, count: number) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * amount;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(90,60,30,${a})`;
    const r = Math.random() * 3 + 0.5;
    ctx.fillRect(Math.random() * w, Math.random() * h, r, r);
  }
}

const plasterTexture = () =>
  canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) {
      const g = ctx.createRadialGradient(Math.random() * 512, Math.random() * 512, 0, Math.random() * 512, Math.random() * 512, 120);
      g.addColorStop(0, `rgba(${Math.random() > 0.5 ? "255,250,240" : "200,178,140"},0.06)`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
    }
    noise(ctx, 512, 512, 0.05, 9000);
  });

const floorTexture = (theme: Theme) =>
  canvasTexture(1024, 1024, (ctx) => {
    const n = 4;
    const s = 1024 / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        ctx.fillStyle = mixColor(theme.background, theme.text, 0.06 + Math.random() * 0.07);
        ctx.fillRect(x * s, y * s, s, s);
        for (let v = 0; v < 6; v++) {
          ctx.strokeStyle = `rgba(150,120,80,${0.05 + Math.random() * 0.06})`;
          ctx.lineWidth = 1 + Math.random() * 2;
          ctx.beginPath();
          ctx.moveTo(x * s + Math.random() * s, y * s);
          ctx.bezierCurveTo(x * s + Math.random() * s, y * s + s * 0.3, x * s + Math.random() * s, y * s + s * 0.7, x * s + Math.random() * s, y * s + s);
          ctx.stroke();
        }
      }
    noise(ctx, 1024, 1024, 0.05, 12000);
    ctx.strokeStyle = "rgba(110,84,52,0.55)";
    ctx.lineWidth = 4;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, 1024); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(1024, i * s); ctx.stroke();
    }
  });

// Omani-style carpet runner: deep red field, geometric diamonds and border bands.
const rugTexture = (theme: Theme) =>
  canvasTexture(256, 1024, (ctx) => {
    ctx.fillStyle = theme.primary;
    ctx.fillRect(0, 0, 256, 1024);
    const band = (x: number, w: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x, 0, w, 1024); };
    band(0, 22, theme.text); band(234, 22, theme.text);
    band(22, 8, theme.accent); band(226, 8, theme.accent);
    band(38, 6, mixColor(theme.primary, "#000000", 0.2)); band(212, 6, mixColor(theme.primary, "#000000", 0.2));
    for (let y = 0; y < 1024; y += 128) {
      ctx.save();
      ctx.translate(128, y + 64);
      for (const [size, col] of [[52, theme.accent], [38, mixColor(theme.primary, "#000000", 0.2)], [24, theme.background], [10, theme.primary]] as const) {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.8, 0); ctx.lineTo(0, size); ctx.lineTo(-size * 0.8, 0); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = theme.background;
      for (let x = 56; x < 200; x += 16) ctx.fillRect(x, y + 2, 6, 6);
    }
    for (let x = 22; x < 234; x += 12) for (const y of [0, 1018]) { ctx.fillStyle = theme.accent; ctx.fillRect(x, y, 6, 6); }
    noise(ctx, 256, 1024, 0.08, 5000);
  });

// Carved frieze with stepped crenellation motif (common on Omani forts and houses).
const friezeTexture = (theme: Theme) =>
  canvasTexture(512, 128, (ctx) => {
    ctx.fillStyle = mixColor(theme.background, theme.accent, 0.15);
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, 0, 512, 10);
    ctx.fillRect(0, 118, 512, 10);
    const step = 64;
    for (let x = 0; x < 512; x += step) {
      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.moveTo(x + 8, 104); ctx.lineTo(x + 8, 78); ctx.lineTo(x + 18, 78); ctx.lineTo(x + 18, 58); ctx.lineTo(x + 28, 58);
      ctx.lineTo(x + 28, 36); ctx.lineTo(x + 36, 36); ctx.lineTo(x + 36, 58); ctx.lineTo(x + 46, 58); ctx.lineTo(x + 46, 78);
      ctx.lineTo(x + 56, 78); ctx.lineTo(x + 56, 104); ctx.closePath(); ctx.fill();
      ctx.fillStyle = theme.background;
      ctx.beginPath(); ctx.arc(x + 32, 82, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = theme.primary;
      ctx.save(); ctx.translate(x + 32 + step / 2, 30); ctx.rotate(Math.PI / 4); ctx.fillRect(-6, -6, 12, 12); ctx.restore();
    }
    noise(ctx, 512, 128, 0.05, 1500);
  });

// Palm-frond mat (da'n) laid over the ceiling beams.
const matTexture = () =>
  canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = "#a8875a";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8)
      for (let x = 0; x < 256; x += 16) {
        const off = (y / 8) % 2 ? 8 : 0;
        ctx.fillStyle = `rgba(${Math.random() > 0.5 ? "70,45,20" : "220,190,140"},0.25)`;
        ctx.fillRect(x + off, y, 12, 6);
      }
    noise(ctx, 256, 256, 0.08, 2000);
  });

const coneTexture = () =>
  canvasTexture(4, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.6, "rgba(255,255,255,0.6)");
    g.addColorStop(1, "rgba(255,255,255,1)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 128);
  }, false);

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] += "…";
  }
  return lines;
}

function labelTexture(art: Artwork, n: number, theme: Theme) {
  return canvasTexture(640, 220, (ctx) => {
    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, 640, 220);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 620, 200);
    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = theme.accent;
    ctx.font = "700 30px 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillText(String(n), 600, 62);
    ctx.fillStyle = theme.primary;
    ctx.font = "700 50px Amiri, serif";
    const title = wrapLines(ctx, art.title, 520, 1)[0] ?? "";
    ctx.fillText(title, 560, 66);
    ctx.fillStyle = theme.text;
    ctx.font = "500 34px 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillText(wrapLines(ctx, art.studentName, 560, 1)[0] ?? "", 600, 128);
    if (art.grade) {
      ctx.fillStyle = mixColor(theme.text, theme.background, 0.2);
      ctx.font = "400 28px 'IBM Plex Sans Arabic', sans-serif";
      ctx.fillText(art.grade, 600, 176);
    }
  });
}

function plaqueTexture(settings: Settings) {
  const theme = normalizeTheme(settings.theme);
  const foreground = foregroundColor(theme.primary);
  return canvasTexture(1024, 640, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 640);
    g.addColorStop(0, theme.primary);
    g.addColorStop(1, mixColor(theme.primary, "#000000", 0.16));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 640);
    ctx.strokeStyle = foreground;
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 976, 592);
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 40, 944, 560);
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.fillStyle = foreground;
    ctx.font = "500 40px 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillText(settings.schoolName, 512, 140);
    ctx.fillStyle = foreground;
    ctx.font = "700 128px Amiri, serif";
    ctx.fillText(settings.exhibitTitle, 512, 310);
    ctx.fillStyle = foreground;
    ctx.font = "400 36px 'IBM Plex Sans Arabic', sans-serif";
    wrapLines(ctx, settings.subtitle, 820, 2).forEach((l, i) => ctx.fillText(l, 512, 400 + i * 52));
    if (settings.teacherName) {
      ctx.font = "600 36px 'IBM Plex Sans Arabic', sans-serif";
      ctx.fillStyle = foreground;
      ctx.fillText("إشراف المعلمة: " + settings.teacherName, 512, 540);
    }
  });
}

function placeholderTexture(theme: Theme) {
  return canvasTexture(400, 300, (ctx) => {
    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, 400, 300);
    ctx.fillStyle = theme.primary;
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.font = "700 34px Amiri, serif";
    ctx.fillText("تعذّر تحميل الصورة", 200, 160);
  });
}

/* ---------------- geometry helpers ---------------- */

/** Pointed (Omani) arch outline, base centred at origin. */
function archShape(w: number, spring: number, apex: number, shape = new THREE.Shape()) {
  const hw = w / 2;
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, spring);
  shape.bezierCurveTo(-hw, spring + (apex - spring) * 0.55, -hw * 0.35, apex - (apex - spring) * 0.12, 0, apex);
  shape.bezierCurveTo(hw * 0.35, apex - (apex - spring) * 0.12, hw, spring + (apex - spring) * 0.55, hw, spring);
  shape.lineTo(hw, 0);
  shape.closePath();
  return shape;
}

function archFrameGeometry(w: number, spring: number, apex: number, border: number, depth: number) {
  const outer = archShape(w + border * 2, spring, apex + border * 1.3);
  const inner = archShape(w, spring, apex);
  const hole = new THREE.Path(inner.getPoints(40).reverse());
  outer.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 32 });
  return geo;
}

function loadTexture(loader: THREE.TextureLoader, url: string): Promise<THREE.Texture | null> {
  return new Promise((resolve) => {
    loader.load(url, (t) => resolve(t), undefined, () => resolve(null));
  });
}

/* ---------------- gallery ---------------- */

export async function createGallery(opts: GalleryOptions): Promise<GalleryHandle> {
  const { container, artworks, settings } = opts;
  const theme = normalizeTheme(settings.theme);
  const COLORS = {
    plaster: theme.background,
    niche: mixColor(theme.background, theme.primary, 0.035),
    trim: mixColor(theme.background, theme.accent, 0.28),
    stone: mixColor(theme.background, theme.text, 0.18),
    wood: theme.primary,
    frame: theme.primary,
    brass: theme.accent,
  };
  const count = artworks.length;
  const bays = Math.max(3, Math.ceil(count / 2));
  const LENGTH = bays * BAY + END_SPACE * 2;
  const zStart = LENGTH / 2;
  const isMobile = matchMedia("(pointer: coarse)").matches;

  await Promise.all([
    document.fonts.load("700 50px Amiri"),
    document.fonts.load("500 34px 'IBM Plex Sans Arabic'"),
  ]).catch(() => {});

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(theme.primary);
  scene.fog = new THREE.Fog(mixColor(theme.primary, theme.background, 0.15), 18, 60);

  const camera = new THREE.PerspectiveCamera(isMobile ? 72 : 66, container.clientWidth / container.clientHeight, 0.05, 120);
  camera.rotation.order = "YXZ";

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8e9396, 1.25));
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));

  // ---------- materials ----------
  const plasterTex = plasterTexture();
  const wallMat = new THREE.MeshStandardMaterial({ color: COLORS.plaster, map: plasterTex, roughness: 0.95 });
  const nicheMat = new THREE.MeshStandardMaterial({ color: COLORS.niche, map: plasterTex, roughness: 0.95 });
  const trimMat = new THREE.MeshStandardMaterial({ color: COLORS.trim, map: plasterTex, roughness: 0.9 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: COLORS.stone, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: COLORS.wood, roughness: 0.75 });
  const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.frame, roughness: 0.55, metalness: 0.1 });
  const brassMat = new THREE.MeshStandardMaterial({ color: COLORS.brass, roughness: 0.35, metalness: 0.8 });

  // ---------- floor, rug, ceiling ----------
  const floorTex = floorTexture(theme);
  floorTex.repeat.set(WIDTH / 2.4, LENGTH / 2.4);
  floorTex.anisotropy = maxAniso;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, LENGTH), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.45, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const rugTex = rugTexture(theme);
  rugTex.repeat.set(1, (LENGTH - 4) / 3.2);
  rugTex.anisotropy = maxAniso;
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, LENGTH - 4), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.01;
  scene.add(rug);

  const matTex = matTexture();
  matTex.repeat.set(WIDTH / 2, LENGTH / 2);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, LENGTH), new THREE.MeshStandardMaterial({ map: matTex, roughness: 1 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = HEIGHT;
  scene.add(ceiling);

  // Danchal (mangrove pole) beams across the ceiling.
  const beamSpacing = 0.55;
  const beamCount = Math.floor(LENGTH / beamSpacing);
  const beams = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.085, WIDTH, 8), woodMat, beamCount);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
  for (let i = 0; i < beamCount; i++) {
    m4.compose(new THREE.Vector3(0, HEIGHT - 0.09, zStart - beamSpacing / 2 - i * beamSpacing), q, new THREE.Vector3(1, 1, 1));
    beams.setMatrixAt(i, m4);
  }
  scene.add(beams);
  for (const x of [-WIDTH / 2 + 0.25, WIDTH / 2 - 0.25]) {
    const main = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, LENGTH), woodMat);
    main.position.set(x, HEIGHT - 0.35, 0);
    scene.add(main);
  }

  // ---------- walls ----------
  const sideWallGeo = new THREE.PlaneGeometry(LENGTH, HEIGHT);
  plasterTex.repeat.set(2, 1);
  for (const side of [1, -1]) {
    const wall = new THREE.Mesh(sideWallGeo, wallMat);
    wall.position.set(side * WIDTH / 2, HEIGHT / 2, 0);
    wall.rotation.y = -side * Math.PI / 2;
    scene.add(wall);

    // skirting & frieze
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, LENGTH), stoneMat);
    skirt.position.set(side * (WIDTH / 2 - 0.09), 0.21, 0);
    scene.add(skirt);
    const fTex = friezeTexture(theme);
    fTex.repeat.set(LENGTH / 2.2, 1);
    fTex.anisotropy = maxAniso;
    const frieze = new THREE.Mesh(new THREE.PlaneGeometry(LENGTH, 0.55), new THREE.MeshStandardMaterial({ map: fTex, roughness: 0.9 }));
    frieze.position.set(side * (WIDTH / 2 - 0.02), HEIGHT - 0.95, 0);
    frieze.rotation.y = -side * Math.PI / 2;
    scene.add(frieze);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, LENGTH), trimMat);
    cornice.position.set(side * (WIDTH / 2 - 0.11), HEIGHT - 0.62, 0);
    scene.add(cornice);
  }

  // Arched niches and pilasters per bay
  const nicheW = BAY - 1.6;
  const nicheSpring = 3.2;
  const nicheApex = 4.5;
  const frameGeo = archFrameGeometry(nicheW, nicheSpring, nicheApex, 0.28, 0.16);
  const nicheBackGeo = new THREE.ShapeGeometry(archShape(nicheW, nicheSpring, nicheApex), 32);
  const pilasterGeo = new THREE.BoxGeometry(0.3, HEIGHT - 1.25, 0.55);
  const capGeo = new THREE.BoxGeometry(0.42, 0.18, 0.75);
  const bayZ = (k: number) => zStart - END_SPACE - BAY * (k + 0.5);

  for (let k = 0; k < bays; k++) {
    for (const side of [1, -1]) {
      const g = new THREE.Group();
      g.position.set(side * (WIDTH / 2 - 0.005), 0.42, bayZ(k));
      g.rotation.y = -side * Math.PI / 2;
      const back = new THREE.Mesh(nicheBackGeo, nicheMat);
      back.position.z = 0.002;
      g.add(back);
      const frame = new THREE.Mesh(frameGeo, trimMat);
      g.add(frame);
      scene.add(g);
    }
  }
  for (let k = 0; k <= bays; k++) {
    for (const side of [1, -1]) {
      const z = zStart - END_SPACE - BAY * k;
      const p = new THREE.Mesh(pilasterGeo, trimMat);
      p.position.set(side * (WIDTH / 2 - 0.15), (HEIGHT - 1.25) / 2, z);
      scene.add(p);
      const cap = new THREE.Mesh(capGeo, stoneMat);
      cap.position.set(side * (WIDTH / 2 - 0.2), HEIGHT - 1.3, z);
      scene.add(cap);
    }
  }

  // ---------- end walls ----------
  const endWallGeo = new THREE.PlaneGeometry(WIDTH, HEIGHT);
  const farWall = new THREE.Mesh(endWallGeo, wallMat);
  farWall.position.set(0, HEIGHT / 2, -zStart);
  scene.add(farWall);
  const nearWall = new THREE.Mesh(endWallGeo, wallMat);
  nearWall.position.set(0, HEIGHT / 2, zStart);
  nearWall.rotation.y = Math.PI;
  scene.add(nearWall);

  // Far wall: grand arch with exhibition plaque
  {
    const g = new THREE.Group();
    g.position.set(0, 0.0, -zStart + 0.005);
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(archShape(6.2, 3.6, 5.6), 32), nicheMat));
    g.add(new THREE.Mesh(archFrameGeometry(6.2, 3.6, 5.6, 0.35, 0.2), trimMat));
    const pTex = plaqueTexture(settings);
    pTex.anisotropy = maxAniso;
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.62, 0.08), [frameMat, frameMat, frameMat, frameMat, new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: pTex, emissiveIntensity: 0.15 }), frameMat]);
    plaque.position.set(0, 2.45, 0.12);
    g.add(plaque);
    scene.add(g);
    const sl = new THREE.SpotLight(0xffe2b8, 70, 0, 0.55, 0.6, 2);
    sl.position.set(0, HEIGHT - 0.4, -zStart + 3.6);
    sl.target.position.set(0, 2.4, -zStart);
    scene.add(sl, sl.target);
  }
  // Near wall: carved wooden Omani door with brass studs inside an arch
  {
    const g = new THREE.Group();
    g.position.set(0, 0, zStart - 0.005);
    g.rotation.y = Math.PI;
    g.add(new THREE.Mesh(archFrameGeometry(2.6, 2.9, 4.0, 0.3, 0.18), trimMat));
    const door = new THREE.Mesh(new THREE.ShapeGeometry(archShape(2.6, 2.9, 4.0), 24), new THREE.MeshStandardMaterial({ color: theme.primary, roughness: 0.7 }));
    door.position.z = 0.01;
    g.add(door);
    const studGeo = new THREE.SphereGeometry(0.035, 8, 6);
    const studs = new THREE.InstancedMesh(studGeo, brassMat, 7 * 9);
    let n = 0;
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 9; j++) {
        m4.makeTranslation(-1.05 + i * 0.35, 0.3 + j * 0.3, 0.03);
        studs.setMatrixAt(n++, m4);
      }
    g.add(studs);
    const split = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.9, 0.05), woodMat);
    split.position.set(0, 1.95, 0.03);
    g.add(split);
    scene.add(g);
  }

  // ---------- artworks ----------
  const loader = new THREE.TextureLoader();
  let loaded = 0;
  const textures = await Promise.all(
    artworks.map((a) =>
      loadTexture(loader, imgSrc(a.imageUrl, isMobile ? 1024 : 1600)).then((t) => {
        loaded++;
        opts.onProgress?.(loaded / Math.max(1, count));
        return t;
      }),
    ),
  );
  if (count === 0) opts.onProgress?.(1);

  const clickables: THREE.Object3D[] = [];
  const spots: { pos: THREE.Vector3; yaw: number; center: THREE.Vector3 }[] = [];
  const coneTex = coneTexture();
  const fixtureGeo = new THREE.CylinderGeometry(0.09, 0.14, 0.22, 16);

  artworks.forEach((art, i) => {
    const side = i % 2 === 0 ? 1 : -1; // first painting on the right wall
    const z = bayZ(Math.floor(i / 2));
    const tex = textures[i] ?? placeholderTexture(theme);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    const img = tex.image as { width: number; height: number } | undefined;
    const aspect = img && img.height ? img.width / img.height : 4 / 3;
    let w = ART_MAX_W;
    let h = w / aspect;
    if (h > ART_MAX_H) {
      h = ART_MAX_H;
      w = h * aspect;
    }

    const g = new THREE.Group();
    g.position.set(side * (WIDTH / 2 - 0.02), 0, z);
    g.rotation.y = -side * Math.PI / 2;

    const border = 0.1;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + border * 2, h + border * 2, 0.08), frameMat);
    frame.position.set(0, ART_CENTER_Y, 0.04);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.09), brassMat);
    inner.position.set(0, ART_CENTER_Y, 0.04);
    const canvas = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18 }),
    );
    canvas.position.set(0, ART_CENTER_Y, 0.087);
    for (const m of [frame, inner, canvas]) {
      m.userData.index = i;
      clickables.push(m);
    }
    g.add(frame, inner, canvas);

    const lTex = labelTexture(art, i + 1, theme);
    lTex.anisotropy = maxAniso;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.2475), new THREE.MeshStandardMaterial({ map: lTex, roughness: 0.8, emissive: 0xffffff, emissiveMap: lTex, emissiveIntensity: 0.2 }));
    const labelX = w / 2 + border + 0.5; // local +x is the viewer's right when facing the wall
    label.position.set(labelX, 1.45, 0.02);
    label.userData.index = i;
    clickables.push(label);
    g.add(label);

    // Brass fixture + directed spotlight + soft light cone
    const fixture = new THREE.Mesh(fixtureGeo, brassMat);
    fixture.position.set(0, HEIGHT - 0.2, 1.5);
    fixture.rotation.x = 0.35;
    g.add(fixture);
    scene.add(g);

    const worldFixture = new THREE.Vector3(side * (WIDTH / 2 - 1.5), HEIGHT - 0.32, z);
    const target = new THREE.Vector3(side * (WIDTH / 2), ART_CENTER_Y, z);
    const spot = new THREE.SpotLight(0xffe6c2, 55, 0, 0.42, 0.55, 2);
    spot.position.copy(worldFixture);
    spot.target.position.copy(target);
    scene.add(spot, spot.target);

    const dir = new THREE.Vector3().subVectors(target, worldFixture);
    const len = dir.length();
    const coneGeo = new THREE.ConeGeometry(Math.tan(0.36) * len, len, 24, 1, true);
    coneGeo.translate(0, -len / 2, 0);
    const cone = new THREE.Mesh(
      coneGeo,
      new THREE.MeshBasicMaterial({ color: 0xffe2b0, alphaMap: coneTex, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    cone.position.copy(worldFixture);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
    cone.raycast = () => {};
    scene.add(cone);

    const center = new THREE.Vector3(side * (WIDTH / 2), ART_CENTER_Y, z);
    spots.push({
      pos: new THREE.Vector3(side * (WIDTH / 2 - VIEW_DIST), EYE, z),
      yaw: side === 1 ? -Math.PI / 2 : Math.PI / 2,
      center,
    });
  });

  // ---------- movement state ----------
  const pos = new THREE.Vector3(0, EYE, zStart - 1.6);
  let yaw = 0;
  let pitch = 0.02;
  const moves: Record<MoveKey, boolean> = { forward: false, back: false, turnLeft: false, turnRight: false };
  let speed = 0;
  let turnSpeed = 0;
  let paused = false;
  let tween: { from: THREE.Vector3; to: THREE.Vector3; yaw0: number; yaw1: number; p0: number; p1: number; t: number; dur: number } | null = null;

  const bounds = { x: WIDTH / 2 - 1.0, zMin: -zStart + 1.1, zMax: zStart - 1.0 };

  const keyMap: Record<string, MoveKey> = {
    ArrowUp: "forward", KeyW: "forward",
    ArrowDown: "back", KeyS: "back",
    ArrowLeft: "turnLeft", KeyA: "turnLeft",
    ArrowRight: "turnRight", KeyD: "turnRight",
  };
  const onKey = (e: KeyboardEvent) => {
    const k = keyMap[e.code];
    if (!k || paused) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    e.preventDefault();
    moves[k] = e.type === "keydown";
    if (moves[k]) tween = null;
  };
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  const clearMoves = () => { (Object.keys(moves) as MoveKey[]).forEach((k) => (moves[k] = false)); };
  window.addEventListener("blur", clearMoves);

  // Drag to look, click/tap to select
  const el = renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let drag: { id: number; x: number; y: number; sx: number; sy: number; moved: boolean } | null = null;
  const onDown = (e: PointerEvent) => {
    if (drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
    el.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
    if (drag.moved) {
      tween = null;
      const k = isMobile ? 0.005 : 0.0035;
      yaw += dx * k;
      pitch = THREE.MathUtils.clamp(pitch + dy * k, -0.6, 0.6);
    }
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasClick = !drag.moved;
    drag = null;
    if (!wasClick || paused) return;
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(clickables, false)[0];
    if (hit && hit.distance < 14) opts.onSelect?.(hit.object.userData.index as number);
  };
  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("pointercancel", () => (drag = null));

  const onResize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / h;
    camera.fov = w < h ? 78 : isMobile ? 70 : 66;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener("resize", onResize);
  onResize();

  // ---------- loop ----------
  const clock = new THREE.Clock();
  let focused: number | null = null;
  let focusTimer = 0;
  const fwd = new THREE.Vector3();
  const toArt = new THREE.Vector3();
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function updateFocus() {
    camera.getWorldDirection(fwd);
    let best: number | null = null;
    let bestScore = Infinity;
    spots.forEach((s, i) => {
      toArt.subVectors(s.center, camera.position);
      const d = toArt.length();
      if (d > 6.5) return;
      const angle = fwd.angleTo(toArt.normalize());
      if (angle > 0.42) return;
      const score = angle * 4 + d * 0.2;
      if (score < bestScore) { bestScore = score; best = i; }
    });
    if (best !== focused) {
      focused = best;
      opts.onFocusChange?.(focused);
    }
  }

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (paused) return;

    if (tween) {
      tween.t = Math.min(1, tween.t + dt / tween.dur);
      const e = ease(tween.t);
      pos.lerpVectors(tween.from, tween.to, e);
      yaw = tween.yaw0 + (tween.yaw1 - tween.yaw0) * e;
      pitch = tween.p0 + (tween.p1 - tween.p0) * e;
      if (tween.t >= 1) tween = null;
    } else {
      const targetSpeed = (moves.forward ? 1 : 0) - (moves.back ? 1 : 0);
      const targetTurn = (moves.turnLeft ? 1 : 0) - (moves.turnRight ? 1 : 0);
      speed += (targetSpeed * 3.0 - speed) * Math.min(1, dt * 8);
      turnSpeed += (targetTurn * 1.7 - turnSpeed) * Math.min(1, dt * 10);
      yaw += turnSpeed * dt;
      pos.x -= Math.sin(yaw) * speed * dt;
      pos.z -= Math.cos(yaw) * speed * dt;
      if (Math.abs(targetSpeed) > 0) pitch += (0.04 - pitch) * Math.min(1, dt * 2);
    }
    pos.x = THREE.MathUtils.clamp(pos.x, -bounds.x, bounds.x);
    pos.z = THREE.MathUtils.clamp(pos.z, bounds.zMin, bounds.zMax);

    const bob = Math.abs(speed) > 0.2 ? Math.sin(performance.now() / 160) * 0.015 * Math.min(1, Math.abs(speed)) : 0;
    camera.position.set(pos.x, EYE + bob, pos.z);
    camera.rotation.set(pitch, yaw, 0);

    focusTimer += dt;
    if (focusTimer > 0.15) {
      focusTimer = 0;
      updateFocus();
    }
    renderer.render(scene, camera);
  });

  return {
    setMove(key, active) {
      moves[key] = active;
      if (active) tween = null;
    },
    goTo(index) {
      const s = spots[index];
      if (!s) return;
      let target = s.yaw;
      // shortest rotation
      while (target - yaw > Math.PI) target -= Math.PI * 2;
      while (target - yaw < -Math.PI) target += Math.PI * 2;
      const dist = pos.distanceTo(s.pos);
      tween = {
        from: pos.clone(),
        to: s.pos.clone(),
        yaw0: yaw,
        yaw1: target,
        p0: pitch,
        p1: Math.atan2(ART_CENTER_Y - EYE, VIEW_DIST) * 0.6,
        t: 0,
        dur: THREE.MathUtils.clamp(0.7 + dist * 0.09, 0.8, 2.6),
      };
    },
    setPaused(p) {
      paused = p;
      if (p) clearMoves();
      clock.getDelta();
    },
    dispose() {
      renderer.setAnimationLoop(null);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", clearMoves);
      window.removeEventListener("resize", onResize);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach((mat) => {
          (mat as THREE.MeshStandardMaterial).map?.dispose();
          mat.dispose();
        });
      });
      renderer.dispose();
      el.remove();
    },
  };
}
