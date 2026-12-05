import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getZhezheNewsItem } from './comedy.ts';
import type { InteractId, NpcId, NpcState, SceneId } from './comedy.ts';
import type { MarketRows } from './market-board.ts';
import { displaySymbol } from './tw-universe.ts';

export interface InteractSpot {
  id: InteractId;
  label: string;
  scene: SceneId;
  x: number;
  y: number;
  z: number;
  radius: number;
  anchor?: THREE.Object3D;
  yOffset?: number;
}

export interface RoomBuildKit {
  keep: <T extends { dispose: () => void }>(resource: T) => T;
  material: (color: number, roughness?: number, metalness?: number) => THREE.MeshStandardMaterial;
  unlit: (color: number) => THREE.MeshBasicMaterial;
  texture: (canvas: HTMLCanvasElement) => THREE.CanvasTexture;
  mesh: (
    geometry: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent?: THREE.Object3D,
  ) => THREE.Mesh;
  box: (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    ry?: number,
    rx?: number,
    rz?: number,
    parent?: THREE.Object3D,
  ) => THREE.Mesh;
  rod: (
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    radius: number,
    mat: THREE.Material,
    parent?: THREE.Object3D,
  ) => THREE.Mesh;
  canvasOf: (width: number, height: number) => HTMLCanvasElement;
  skyWallMat: THREE.MeshBasicMaterial;
}

export interface NpcRig {
  id: NpcId;
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  bubbleMesh: THREE.Mesh;
  bubbleCanvas: HTMLCanvasElement;
  bubbleMap: THREE.CanvasTexture;
  props: Partial<Record<NpcState['prop'], THREE.Object3D>>;
  lastKey: string;
}

export type WeaponId = 'none' | 'pistol' | 'knife';

export interface RaiderRig {
  rig: NpcRig;
  name: string;
  cry: string;
  hp: number;
  maxHp: number;
  speed: number;
  state: 'inactive' | 'charging' | 'subdued';
  subduedUntil: number;
  nextHitAt: number;
  hitFlashUntil: number;
}

export type PitTraderStyle = 'typing' | 'phone' | 'cheer' | 'headache' | 'point-up' | 'clipboard';

export interface PitTraderRig {
  rig: NpcRig;
  name: string;
  role: string;
  normalLine: string;
  raidLine: string;
  style: PitTraderStyle;
  phase: number;
  baseY: number;
}

export interface ScreenSurface {
  canvas: HTMLCanvasElement;
  map: THREE.CanvasTexture;
}

export interface NightMarketTouristRig {
  rig: NpcRig;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  mode: 'walk' | 'browse';
  laneX: number;
  zMin: number;
  zMax: number;
  speed: number;
  dir: 1 | -1;
  phase: number;
  name: string;
  line: string;
  reactUntil: number;
  reactLine: string;
  lastBubbleText: string;
}

export interface StallVendorRig {
  rig: NpcRig;
  phase: number;
  style: 'cook' | 'wave' | 'shake';
}

export interface DynamicWorldHandles {
  groups: Record<SceneId, THREE.Group>;
  spots: InteractSpot[];
  npcs: Partial<Record<NpcId, NpcRig>>;
  floorKevin: NpcRig;
  yachtKevin: NpcRig;
  floorAuntie: NpcRig;
  parkAuntie: NpcRig;
  taipeiAuntie: NpcRig;
  ahzhe: NpcRig;
  taipeiAhzhe: NpcRig;
  kai: NpcRig;
  banini: NpcRig;
  qingliu: NpcRig;
  buffett: NpcRig;
  erDoctor: NpcRig;
  zhezhe: NpcRig;
  boss: NpcRig;
  butler: NpcRig;
  supercarTurntable: THREE.Group;
  baniniDisplays: ScreenSurface[];
  qingliuDisplay: ScreenSurface;
  buffettDisplays: ScreenSurface[];
  qingliuSignCanvas: HTMLCanvasElement;
  qingliuSignMap: THREE.CanvasTexture;
  buffettSignCanvas: HTMLCanvasElement;
  buffettSignMap: THREE.CanvasTexture;
  baniniSignCanvas: HTMLCanvasElement;
  baniniSignMap: THREE.CanvasTexture;
  raiders: RaiderRig[];
  pitTraders: PitTraderRig[];
  skyRingSpinner: THREE.Group;
  skyRingCrownSpinner: THREE.Group;
  skyRingAccentMat: THREE.MeshBasicMaterial;
  senpai: NpcRig;
  silentSenpai: NpcRig;
  woodfishMallet: THREE.Group;
  luckyCoin: THREE.Mesh;
  panicCover: THREE.Group;
  panicDomeMat: THREE.MeshStandardMaterial;
  panicLight: THREE.PointLight;
  marqueeCanvas: HTMLCanvasElement;
  marqueeMap: THREE.CanvasTexture;
  rooftopSignCanvas: HTMLCanvasElement;
  rooftopSignMap: THREE.CanvasTexture;
  elevatorSignCanvas: HTMLCanvasElement;
  elevatorSignMap: THREE.CanvasTexture;
  hrDeskBox: THREE.Group;
  rooftopFan: THREE.Group;
  champagneGroup: THREE.Group;
  clawHead: THREE.Group;
  taipeiChiikawa: THREE.Group;
  nightMarketTourists: NightMarketTouristRig[];
  nightMarketVendors: StallVendorRig[];
  nightMarketSteam: THREE.Mesh[];
  parkedPlayerBike: THREE.Group;
  dockedBikes: THREE.Group[];
  updateMarquee: (text: string, alarm: boolean) => void;
  updateSkyRing: (rows: MarketRows, market: 'us' | 'tw', alarm: boolean) => void;
  updatePitTraders: (raidActive: boolean) => void;
  updateRivalDeskSigns: (market: 'us' | 'tw', baniniSub: string, buffettSub: string) => void;
  updateRooftopSign: (unlocked: boolean) => void;
  updateElevatorSign: (holidayOpen: boolean) => void;
  updateNewsBroadcast: (slot: number) => boolean;
  updateNpcBubble: (rig: NpcRig, state: NpcState) => void;
}

function wrapText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): void {
  const chars = Array.from(text);
  let line = '';
  let row = 0;
  for (let i = 0; i < chars.length; i++) {
    const test = line + chars[i];
    if (g.measureText(test).width > maxWidth && line.length > 0) {
      if (row >= maxLines - 1) {
        g.fillText(line.slice(0, Math.max(1, line.length - 1)) + '…', x, y + row * lineHeight);
        return;
      }
      g.fillText(line, x, y + row * lineHeight);
      line = chars[i]!;
      row += 1;
    } else {
      line = test;
    }
  }
  if (line) g.fillText(line, x, y + row * lineHeight);
}

export function paintSignCanvas(
  canvas: HTMLCanvasElement,
  title: string,
  subtitle: string,
  accent = '#ffa069',
  bg = '#11161c',
): void {
  const g = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = accent;
  g.lineWidth = Math.max(4, Math.round(h * 0.04));
  g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = accent;
  g.fillRect(4, 4, 14, h - 8);
  g.fillStyle = '#f1f0eb';
  g.font = `bold ${Math.round(h * 0.3)}px "Microsoft JhengHei", "Segoe UI", sans-serif`;
  g.fillText(title, 28, Math.round(h * 0.45));
  if (subtitle) {
    g.fillStyle = '#d3d7d5';
    g.font = `${Math.round(h * 0.21)}px "Microsoft JhengHei", "Segoe UI", sans-serif`;
    wrapText(g, subtitle, 28, Math.round(h * 0.78), w - 44, Math.round(h * 0.25), 1);
  }
}

function paintNpcBubbleCanvas(canvas: HTMLCanvasElement, state: NpcState): void {
  const g = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  const palette: Record<NpcState['mood'], string> = {
    happy: '#73d6aa',
    neutral: '#80becf',
    nagging: '#ffa069',
    box: '#fc948a',
    panic: '#ff6d66',
  };
  const accent = palette[state.mood];
  g.fillStyle = '#11161b';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = accent;
  g.lineWidth = 6;
  g.strokeRect(3, 3, w - 6, h - 6);
  g.fillStyle = '#19222a';
  g.fillRect(6, 6, w - 12, 46);
  g.fillStyle = accent;
  g.font = 'bold 24px "Microsoft JhengHei", "Segoe UI", sans-serif';
  g.fillText(`${state.name} · ${state.role}`, 18, 37);
  g.fillStyle = '#f1f0eb';
  g.font = '23px "Microsoft JhengHei", "Segoe UI", sans-serif';
  wrapText(g, state.line, 18, 86, w - 36, 32, 3);
}

export function paintTouristBubble(
  tourist: NightMarketTouristRig,
  text: string,
  accent = '#ffd56b',
): void {
  if (tourist.lastBubbleText === text) return;
  tourist.lastBubbleText = text;
  const g = tourist.rig.bubbleCanvas.getContext('2d')!;
  const { width: w, height: h } = tourist.rig.bubbleCanvas;
  g.fillStyle = '#13171e';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = accent;
  g.lineWidth = 6;
  g.strokeRect(3, 3, w - 6, h - 6);
  g.fillStyle = '#1e2430';
  g.fillRect(6, 6, w - 12, 44);
  g.fillStyle = accent;
  g.font = 'bold 23px "Microsoft JhengHei", "Segoe UI", sans-serif';
  g.fillText(`🏮 ${tourist.name}`, 18, 36);
  g.fillStyle = '#f5f4ef';
  g.font = '23px "Microsoft JhengHei", "Segoe UI", sans-serif';
  wrapText(g, text, 18, 84, w - 36, 32, 3);
  tourist.rig.bubbleMap.needsUpdate = true;
}

export function paintRaiderBubble(raider: RaiderRig, subdued = false): void {
  const { rig, name, cry, hp, maxHp } = raider;
  const g = rig.bubbleCanvas.getContext('2d')!;
  const { width: w, height: h } = rig.bubbleCanvas;
  const accent = subdued ? '#73d6aa' : '#ff4d45';

  g.fillStyle = subdued ? '#111d18' : '#220b0c';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = accent;
  g.lineWidth = 6;
  g.strokeRect(3, 3, w - 6, h - 6);

  g.fillStyle = subdued ? '#172b22' : '#3d1112';
  g.fillRect(6, 6, w - 12, 44);
  g.fillStyle = subdued ? '#8ff0c3' : '#ff9a92';
  g.font = 'bold 23px "Microsoft JhengHei", "Segoe UI", sans-serif';
  g.fillText(subdued ? `${name} · 已投降制服` : `💢 ${name}`, 18, 36);

  // HP bar inside header right
  const barW = 148;
  const barX = w - barW - 18;
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  g.fillStyle = '#0e0708';
  g.fillRect(barX, 15, barW, 24);
  g.fillStyle = ratio > 0.45 ? '#e8483c' : ratio > 0 ? '#ffa069' : '#73d6aa';
  g.fillRect(barX + 2, 17, Math.round((barW - 4) * ratio), 20);
  g.fillStyle = '#ffffff';
  g.font = 'bold 14px Consolas, monospace';
  g.fillText(`HP ${Math.max(0, Math.round(hp))}/${maxHp}`, barX + 10, 32);

  g.fillStyle = '#f5f2ed';
  g.font = '22px "Microsoft JhengHei", "Segoe UI", sans-serif';
  wrapText(
    g,
    subdued ? '「別打了別打了！我以後乖乖買大盤、絕不再融資歐印了嗚嗚…」' : cry,
    18,
    84,
    w - 36,
    31,
    3,
  );
  rig.bubbleMap.needsUpdate = true;
}

function drawImageCoverOrContain(
  g: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const srcRatio = sw / Math.max(1, sh);
  const dstRatio = dw / Math.max(1, dh);
  let rw = dw;
  let rh = dh;
  if (srcRatio > dstRatio) {
    rh = dw / srcRatio;
  } else {
    rw = dh * srcRatio;
  }
  const rx = dx + (dw - rw) * 0.5;
  const ry = dy + (dh - rh) * 0.5;
  g.drawImage(img, sx, sy, sw, sh, rx, ry, rw, rh);
}

function paintFramedMemeCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement | null | undefined,
  title: string,
  fallbackLines: readonly string[],
): void {
  const g = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  g.fillStyle = '#15120e';
  g.fillRect(0, 0, w, h);

  // Ornate gold gallery border
  g.strokeStyle = '#d8b15a';
  g.lineWidth = 8;
  g.strokeRect(4, 4, w - 8, h - 8);
  g.strokeStyle = '#7c5d25';
  g.lineWidth = 2;
  g.strokeRect(14, 14, w - 28, h - 28);

  // Title banner
  g.fillStyle = '#241b12';
  g.fillRect(16, 16, w - 32, 42);
  g.fillStyle = '#ffd56b';
  g.font = 'bold 18px "Microsoft JhengHei", "Segoe UI", sans-serif';
  g.fillText(title, 24, 44);

  const imgX = 20;
  const imgY = 64;
  const imgW = w - 40;
  const imgH = h - 84;
  g.fillStyle = '#0d1724';
  g.fillRect(imgX, imgY, imgW, imgH);

  if (img && img.complete && img.naturalWidth > 0) {
    drawImageCoverOrContain(g, img, 0, 0, img.naturalWidth, img.naturalHeight, imgX, imgY, imgW, imgH);
  } else {
    const count = Math.max(1, fallbackLines.length);
    const boxH = Math.floor((imgH - (count - 1) * 12) / count);
    fallbackLines.forEach((line, idx) => {
      const py = imgY + idx * (boxH + 12);
      g.fillStyle = '#132842';
      g.fillRect(imgX, py, imgW, boxH);
      g.strokeStyle = '#4e79a8';
      g.lineWidth = 2;
      g.strokeRect(imgX, py, imgW, boxH);
      g.fillStyle = '#f5f6f8';
      g.font = 'bold 24px "Microsoft JhengHei", "Segoe UI", sans-serif';
      wrapText(g, line, imgX + 20, py + Math.max(36, Math.floor(boxH * 0.56)), imgW - 40, 30, 2);
    });
  }
}

function paintNewsBroadcastCanvas(
  canvas: HTMLCanvasElement,
  memeImages: Record<string, HTMLImageElement>,
  slot: number,
): void {
  const g = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  const item = getZhezheNewsItem(slot);
  const img = memeImages[item.imageSrc];

  g.fillStyle = '#0c131d';
  g.fillRect(0, 0, w, h);

  // Top studio header bar
  const topGrad = g.createLinearGradient(0, 0, w, 0);
  topGrad.addColorStop(0, '#18263a');
  topGrad.addColorStop(0.6, '#141c28');
  topGrad.addColorStop(1, '#7a171c');
  g.fillStyle = topGrad;
  g.fillRect(0, 0, w, 64);

  g.fillStyle = '#ffd56b';
  g.font = 'bold 24px "Microsoft JhengHei", "Segoe UI", sans-serif';
  g.fillText('📺 華西街財經新聞台 HUAXI FINANCIAL NEWS', 24, 41);

  g.fillStyle = '#d82924';
  g.fillRect(w - 228, 12, 204, 40);
  g.fillStyle = '#ffffff';
  g.font = 'bold 20px "Microsoft JhengHei", "Segoe UI", sans-serif';
  g.fillText('● LIVE 現場直播', w - 210, 39);

  // Left anchor feed featuring the Zhe-Zhe meme panels
  const feedX = 26;
  const feedY = 80;
  const feedW = 516;
  const feedH = 368;
  g.fillStyle = '#0a1626';
  g.fillRect(feedX, feedY, feedW, feedH);
  g.strokeStyle = '#38587a';
  g.lineWidth = 3;
  g.strokeRect(feedX, feedY, feedW, feedH);

  if (img && img.complete && img.naturalWidth > 0) {
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (item.cropMode === 'top') {
      drawImageCoverOrContain(g, img, 0, 0, nw, nh * 0.5, feedX + 4, feedY + 4, feedW - 8, feedH - 8);
    } else if (item.cropMode === 'bottom') {
      drawImageCoverOrContain(g, img, 0, nh * 0.5, nw, nh * 0.5, feedX + 4, feedY + 4, feedW - 8, feedH - 8);
    } else {
      drawImageCoverOrContain(g, img, 0, 0, nw, nh, feedX + 4, feedY + 4, feedW - 8, feedH - 8);
    }
  } else {
    g.fillStyle = '#18375c';
    g.fillRect(feedX + 10, feedY + 10, feedW - 20, feedH - 20);
    g.fillStyle = '#f5f6f8';
    g.font = 'bold 28px "Microsoft JhengHei", "Segoe UI", sans-serif';
    wrapText(g, item.headline, feedX + 34, feedY + 165, feedW - 68, 38, 3);
  }

  // Right breaking news headline & quote box
  const rx = 562;
  const ry = 80;
  const rw = 436;
  const rh = 368;
  g.fillStyle = '#131b24';
  g.fillRect(rx, ry, rw, rh);
  g.strokeStyle = '#d6362e';
  g.lineWidth = 3;
  g.strokeRect(rx, ry, rw, rh);

  g.fillStyle = '#d6362e';
  g.fillRect(rx + 16, ry + 16, rw - 32, 34);
  g.fillStyle = '#ffffff';
  g.font = 'bold 18px "Microsoft JhengHei", "Segoe UI", sans-serif';
  g.fillText(item.tag, rx + 26, ry + 39);

  g.fillStyle = '#ffd56b';
  g.font = 'bold 28px "Microsoft JhengHei", "Segoe UI", sans-serif';
  wrapText(g, item.headline, rx + 18, ry + 88, rw - 36, 36, 2);

  // Subhead banner card
  g.fillStyle = '#1b2733';
  g.fillRect(rx + 16, ry + 148, rw - 32, 68);
  g.strokeStyle = '#3f5973';
  g.lineWidth = 2;
  g.strokeRect(rx + 16, ry + 148, rw - 32, 68);
  g.fillStyle = '#73d6aa';
  g.font = 'bold 18px "Microsoft JhengHei", "Segoe UI", sans-serif';
  wrapText(g, item.subhead, rx + 26, ry + 178, rw - 52, 24, 2);

  g.fillStyle = '#e8ecef';
  g.font = '20px "Microsoft JhengHei", "Segoe UI", sans-serif';
  wrapText(g, item.quote, rx + 18, ry + 248, rw - 36, 28, 4);

  // Bottom breaking chyron bar
  g.fillStyle = '#18212b';
  g.fillRect(0, 468, w, h - 468);
  g.fillStyle = '#f2cf7e';
  g.fillRect(0, 464, w, 4);
  g.fillStyle = '#c82320';
  g.fillRect(0, 468, 178, h - 468);
  g.fillStyle = '#ffffff';
  g.font = 'bold 26px "Microsoft JhengHei", "Segoe UI", sans-serif';
  g.fillText('突發快訊', 34, 514);
  g.font = 'bold 16px "Microsoft JhengHei", "Segoe UI", sans-serif';
  g.fillText('BREAKING NEWS', 22, 544);

  g.fillStyle = '#ffd56b';
  g.font = 'bold 24px "Microsoft JhengHei", "Segoe UI", sans-serif';
  wrapText(g, item.chyron, 198, 510, w - 216, 32, 2);
}

function createNpcRig(
  kit: RoomBuildKit,
  parent: THREE.Object3D,
  id: NpcId,
  options: {
    shirt: number;
    pants: number;
    skin: number;
    hair: number;
    glasses?: boolean;
    apron?: boolean;
    tie?: number;
  },
): NpcRig {
  const root = new THREE.Group();
  parent.add(root);

  const shirtMat = kit.material(options.shirt, 0.8);
  const pantsMat = kit.material(options.pants, 0.85);
  const skinMat = kit.material(options.skin, 0.65);
  const hairMat = kit.material(options.hair, 0.75);
  const shoeMat = kit.material(0x1b2025, 0.7);
  const eyeMat = kit.unlit(0x121619);

  // Legs + shoes
  kit.box(-0.1, 0.36, 0, 0.14, 0.68, 0.15, pantsMat, 0, 0, 0, root);
  kit.box(0.1, 0.36, 0, 0.14, 0.68, 0.15, pantsMat, 0, 0, 0, root);
  kit.box(-0.1, 0.04, 0.04, 0.14, 0.08, 0.22, shoeMat, 0, 0, 0, root);
  kit.box(0.1, 0.04, 0.04, 0.14, 0.08, 0.22, shoeMat, 0, 0, 0, root);

  // Torso
  kit.box(0, 0.99, 0, 0.38, 0.58, 0.22, shirtMat, 0, 0, 0, root);
  if (options.tie !== undefined) {
    kit.box(0, 1.03, 0.118, 0.055, 0.34, 0.02, kit.material(options.tie, 0.6), 0, 0, 0, root);
  }
  if (options.apron) {
    kit.box(0, 0.92, 0.116, 0.34, 0.5, 0.02, kit.material(0x3a647a, 0.8), 0, 0, 0, root);
  }

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.44, 0);
  root.add(head);
  kit.box(0, 0, 0, 0.26, 0.28, 0.26, skinMat, 0, 0, 0, head);
  kit.box(0, 0.12, -0.01, 0.28, 0.11, 0.28, hairMat, 0, 0, 0, head);
  if (id === 'banini') {
    // Layer the back and side locks on the head so they follow her gaze.
    kit.box(0, -0.16, -0.14, 0.31, 0.60, 0.12, hairMat, 0, 0.08, 0, head);
    for (const side of [-1, 1]) {
      kit.box(side * 0.14, -0.12, -0.015, 0.074, 0.52, 0.22, hairMat, 0, 0, side * 0.055, head);
      kit.box(side * 0.16, -0.18, 0.092, 0.055, 0.42, 0.065, hairMat, 0, -0.12, side * 0.09, head);
    }
  }
  kit.box(-0.06, 0.01, 0.135, 0.032, 0.032, 0.01, eyeMat, 0, 0, 0, head);
  kit.box(0.06, 0.01, 0.135, 0.032, 0.032, 0.01, eyeMat, 0, 0, 0, head);
  if (options.glasses) {
    const rim = kit.material(0x1e242a, 0.4, 0.3);
    kit.box(-0.06, 0.01, 0.14, 0.075, 0.048, 0.012, rim, 0, 0, 0, head);
    kit.box(0.06, 0.01, 0.14, 0.075, 0.048, 0.012, rim, 0, 0, 0, head);
  }

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.24, 1.24, 0);
  root.add(leftArm);
  kit.box(0, -0.22, 0, 0.11, 0.46, 0.11, shirtMat, 0, 0, 0, leftArm);
  kit.box(0, -0.47, 0, 0.09, 0.09, 0.09, skinMat, 0, 0, 0, leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.24, 1.24, 0);
  root.add(rightArm);
  kit.box(0, -0.22, 0, 0.11, 0.46, 0.11, shirtMat, 0, 0, 0, rightArm);
  kit.box(0, -0.47, 0, 0.09, 0.09, 0.09, skinMat, 0, 0, 0, rightArm);

  // Hand props attached to rightArm / root
  const props: NpcRig['props'] = {};

  const clipboard = new THREE.Group();
  kit.box(0, -0.47, 0.14, 0.22, 0.025, 0.28, kit.material(0x6d503a, 0.7), 0, -0.35, 0, clipboard);
  kit.box(0, -0.455, 0.14, 0.18, 0.015, 0.23, kit.material(0xebe7dd, 0.9), 0, -0.35, 0, clipboard);
  rightArm.add(clipboard);
  props.clipboard = clipboard;

  const champagne = new THREE.Group();
  const glassMat = kit.material(0xf0d88b, 0.2, 0.4);
  kit.mesh(new THREE.CylinderGeometry(0.04, 0.012, 0.11, 10), glassMat, 0, -0.4, 0.1, champagne);
  kit.mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.09, 8), glassMat, 0, -0.48, 0.1, champagne);
  rightArm.add(champagne);
  props.champagne = champagne;

  const boxProp = new THREE.Group();
  kit.box(0, 0.94, 0.28, 0.4, 0.28, 0.3, kit.material(0x9b744d, 0.88), 0, 0, 0, boxProp);
  kit.box(0, 1.08, 0.28, 0.41, 0.03, 0.31, kit.material(0xb38a5e, 0.88), 0, 0, 0, boxProp);
  root.add(boxProp);
  props.box = boxProp;

  const phone = new THREE.Group();
  kit.box(0, -0.46, 0.1, 0.09, 0.02, 0.16, kit.unlit(0x65d5ad), 0, -0.5, 0, phone);
  rightArm.add(phone);
  props.phone = phone;

  const mop = new THREE.Group();
  kit.rod(0.04, -0.47, 0.12, 0.04, 0.55, 0.12, 0.014, kit.material(0x888e92, 0.5), mop);
  kit.box(0.04, -0.98, 0.12, 0.32, 0.06, 0.14, kit.material(0xd9d4c7, 0.95), 0, 0, 0, mop);
  rightArm.add(mop);
  props.mop = mop;

  const can = new THREE.Group();
  kit.mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.12, 10), kit.material(0x3ad195, 0.35, 0.5), 0, -0.44, 0.09, can);
  rightArm.add(can);
  props.can = can;

  const bento = new THREE.Group();
  kit.box(0, -0.47, 0.12, 0.22, 0.07, 0.16, kit.material(0xc7894c, 0.8), 0, 0, 0, bento);
  kit.box(0, -0.43, 0.12, 0.2, 0.015, 0.14, kit.material(0xf0eadb, 0.9), 0, 0, 0, bento);
  rightArm.add(bento);
  props.bento = bento;

  for (const obj of Object.values(props)) {
    if (obj) obj.visible = false;
  }

  // Overhead opaque speech card (works identically in WebGL2 & software canvasProjector)
  const bubbleCanvas = kit.canvasOf(512, 184);
  const bubbleMap = kit.texture(bubbleCanvas);
  const bubbleMat = kit.keep(new THREE.MeshBasicMaterial({ map: bubbleMap, side: THREE.DoubleSide }));
  const bubbleMesh = kit.mesh(new THREE.PlaneGeometry(1.42, 0.51), bubbleMat, 0, 2.02, 0, root);

  return {
    id,
    root,
    leftArm,
    rightArm,
    head,
    bubbleMesh,
    bubbleCanvas,
    bubbleMap,
    props,
    lastKey: '',
  };
}

function createTouristRig(
  kit: RoomBuildKit,
  parent: THREE.Object3D,
  options: {
    shirt: number;
    pants: number;
    skin: number;
    hair: number;
    cap?: number;
    backpack?: number;
    longHair?: boolean;
    handProp?: 'boba' | 'phone' | 'skewer' | 'none';
  },
): { rig: NpcRig; leftLeg: THREE.Group; rightLeg: THREE.Group } {
  const root = new THREE.Group();
  parent.add(root);

  const shirtMat = kit.material(options.shirt, 0.78);
  const pantsMat = kit.material(options.pants, 0.84);
  const skinMat = kit.material(options.skin, 0.65);
  const hairMat = kit.material(options.hair, 0.75);
  const shoeMat = kit.material(0x1f242b, 0.72);
  const eyeMat = kit.unlit(0x121619);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.095, 0.68, 0);
  root.add(leftLeg);
  kit.box(0, -0.32, 0, 0.13, 0.64, 0.14, pantsMat, 0, 0, 0, leftLeg);
  kit.box(0, -0.64, 0.035, 0.135, 0.08, 0.21, shoeMat, 0, 0, 0, leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.095, 0.68, 0);
  root.add(rightLeg);
  kit.box(0, -0.32, 0, 0.13, 0.64, 0.14, pantsMat, 0, 0, 0, rightLeg);
  kit.box(0, -0.64, 0.035, 0.135, 0.08, 0.21, shoeMat, 0, 0, 0, rightLeg);

  // Torso
  kit.box(0, 0.98, 0, 0.36, 0.56, 0.21, shirtMat, 0, 0, 0, root);
  if (options.backpack !== undefined) {
    kit.box(0, 0.99, -0.17, 0.26, 0.36, 0.14, kit.material(options.backpack, 0.78), 0, 0, 0, root);
  }

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.42, 0);
  root.add(head);
  kit.box(0, 0, 0, 0.25, 0.26, 0.25, skinMat, 0, 0, 0, head);
  kit.box(0, 0.11, -0.01, 0.27, 0.10, 0.27, hairMat, 0, 0, 0, head);
  if (options.longHair) {
    kit.box(0, -0.10, -0.13, 0.28, 0.40, 0.10, hairMat, 0, 0, 0, head);
  }
  if (options.cap !== undefined) {
    const capMat = kit.material(options.cap, 0.7);
    kit.box(0, 0.15, 0.01, 0.28, 0.07, 0.28, capMat, 0, 0, 0, head);
    kit.box(0, 0.12, 0.17, 0.24, 0.025, 0.14, capMat, 0, 0, 0, head);
  }
  kit.box(-0.055, 0.01, 0.128, 0.03, 0.03, 0.01, eyeMat, 0, 0, 0, head);
  kit.box(0.055, 0.01, 0.128, 0.03, 0.03, 0.01, eyeMat, 0, 0, 0, head);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.23, 1.22, 0);
  root.add(leftArm);
  kit.box(0, -0.21, 0, 0.10, 0.44, 0.10, shirtMat, 0, 0, 0, leftArm);
  kit.box(0, -0.45, 0, 0.085, 0.085, 0.085, skinMat, 0, 0, 0, leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.23, 1.22, 0);
  root.add(rightArm);
  kit.box(0, -0.21, 0, 0.10, 0.44, 0.10, shirtMat, 0, 0, 0, rightArm);
  kit.box(0, -0.45, 0, 0.085, 0.085, 0.085, skinMat, 0, 0, 0, rightArm);

  if (options.handProp === 'boba') {
    kit.mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.14, 10), kit.material(0xf2d194, 0.45), 0, -0.44, 0.09, rightArm);
    kit.rod(0, -0.37, 0.09, 0, -0.29, 0.09, 0.006, kit.unlit(0x282828), rightArm);
  } else if (options.handProp === 'phone') {
    kit.box(0, -0.45, 0.10, 0.08, 0.02, 0.14, kit.unlit(0x6bd4ff), 0, -0.45, 0, rightArm);
  } else if (options.handProp === 'skewer') {
    kit.rod(0, -0.45, 0.05, 0, -0.45, 0.25, 0.008, kit.material(0xd2a86e, 0.7), rightArm);
    kit.box(0, -0.45, 0.19, 0.06, 0.05, 0.10, kit.material(0xd96b27, 0.65), 0, 0, 0, rightArm);
  }

  const bubbleCanvas = kit.canvasOf(512, 184);
  const bubbleMap = kit.texture(bubbleCanvas);
  const bubbleMat = kit.keep(new THREE.MeshBasicMaterial({ map: bubbleMap, side: THREE.DoubleSide }));
  const bubbleMesh = kit.mesh(new THREE.PlaneGeometry(1.36, 0.49), bubbleMat, 0, 1.96, 0, root);
  bubbleMesh.visible = false;

  return {
    rig: {
      id: 'ahzhe',
      root,
      leftArm,
      rightArm,
      head,
      bubbleMesh,
      bubbleCanvas,
      bubbleMap,
      props: {},
      lastKey: '',
    },
    leftLeg,
    rightLeg,
  };
}

function buildYouBikeMesh(kit: RoomBuildKit, parent: THREE.Object3D): THREE.Group {
  const bike = new THREE.Group();
  parent.add(bike);

  const ybYellow = kit.material(0xf6c91c, 0.35, 0.25);
  const ybWhite = kit.material(0xf3f5f1, 0.38, 0.15);
  const tireMat = kit.material(0x202428, 0.85, 0.05);
  const rimMat = kit.material(0x9ca5ad, 0.35, 0.65);
  const darkSeatMat = kit.material(0x1b1e22, 0.72, 0.1);

  for (const wz of [-0.52, 0.52]) {
    const tire = kit.mesh(new THREE.TorusGeometry(0.28, 0.042, 8, 18), tireMat, 0, 0.32, wz, bike);
    tire.rotation.y = Math.PI / 2;
    const rim = kit.mesh(new THREE.TorusGeometry(0.22, 0.016, 6, 16), rimMat, 0, 0.32, wz, bike);
    rim.rotation.y = Math.PI / 2;
    const hub = kit.mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10), rimMat, 0, 0.32, wz, bike);
    hub.rotation.z = Math.PI / 2;
    kit.rod(0, 0.10, wz, 0, 0.54, wz, 0.008, rimMat, bike);
    kit.rod(0, 0.32, wz - 0.22, 0, 0.32, wz + 0.22, 0.008, rimMat, bike);
  }

  // Signature YouBike 2.0 white step-through frame + bright yellow front fork & rear stays
  kit.rod(0, 0.32, -0.52, 0, 0.78, -0.36, 0.024, ybYellow, bike); // Front fork
  kit.rod(0, 0.78, -0.36, 0, 1.04, -0.30, 0.022, ybWhite, bike);  // Stem column
  kit.rod(0, 0.68, -0.38, 0, 0.34, 0.06, 0.030, ybWhite, bike);   // Main step-through tube
  kit.rod(0, 0.34, 0.06, 0, 0.80, 0.22, 0.026, ybWhite, bike);    // Seat tube
  kit.rod(0, 0.34, 0.06, 0, 0.32, 0.52, 0.020, ybYellow, bike);   // Chainstay
  kit.rod(0, 0.66, 0.18, 0, 0.32, 0.52, 0.018, ybYellow, bike);   // Seatstay
  kit.box(0, 0.65, 0.44, 0.16, 0.03, 0.32, ybYellow, 0, 0, 0, bike); // Rear carrier

  // Seat + pedals
  kit.rod(0, 0.80, 0.22, 0, 0.92, 0.24, 0.016, rimMat, bike);
  kit.box(0, 0.94, 0.25, 0.14, 0.055, 0.24, darkSeatMat, 0, 0, 0, bike);
  kit.box(0, 0.34, 0.06, 0.24, 0.03, 0.04, rimMat, 0, 0, 0, bike);
  kit.box(-0.14, 0.24, 0.06, 0.09, 0.024, 0.07, darkSeatMat, 0, 0, 0, bike);
  kit.box(0.14, 0.44, 0.06, 0.09, 0.024, 0.07, darkSeatMat, 0, 0, 0, bike);

  // Handlebar, grips, bell, front headlight & signature basket
  kit.rod(-0.24, 1.05, -0.28, 0.24, 1.05, -0.28, 0.015, rimMat, bike);
  kit.box(-0.22, 1.05, -0.28, 0.11, 0.034, 0.034, darkSeatMat, 0, 0, 0, bike);
  kit.box(0.22, 1.05, -0.28, 0.11, 0.034, 0.034, darkSeatMat, 0, 0, 0, bike);
  kit.mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.025, 10), rimMat, 0.13, 1.08, -0.28, bike);
  kit.box(0, 0.83, -0.49, 0.29, 0.21, 0.23, rimMat, 0, 0, 0, bike);
  kit.box(0, 0.84, -0.49, 0.25, 0.18, 0.19, kit.material(0x2d3338, 0.7), 0, 0, 0, bike);
  kit.box(0, 0.82, -0.61, 0.24, 0.10, 0.02, kit.unlit(0xf6c91c), 0, 0, 0, bike);
  kit.box(0, 0.64, -0.45, 0.06, 0.05, 0.06, kit.unlit(0xfff4c2), 0, 0, 0, bike);
  kit.box(0, 0.64, 0.62, 0.06, 0.05, 0.03, kit.unlit(0xff4238), 0, 0, 0, bike);

  return bike;
}

export function buildComedyWorlds(scene: THREE.Scene, kit: RoomBuildKit): DynamicWorldHandles {
  const spots: InteractSpot[] = [];

  const groups: Record<SceneId, THREE.Group> = {
    floor: new THREE.Group(),
    rooftop: new THREE.Group(),
    taipei: new THREE.Group(),
    yacht: new THREE.Group(),
    park: new THREE.Group(),
    er: new THREE.Group(),
    mansion: new THREE.Group(),
  };
  groups.floor.name = 'scene-floor';
  for (const id of ['floor', 'rooftop', 'taipei', 'yacht', 'park', 'er', 'mansion'] as const) {
    groups[id].visible = id === 'floor';
    scene.add(groups[id]);
  }

  // Shared materials
  const walnut = kit.material(0x715341, 0.69);
  const darkWall = kit.material(0x424c55);
  const iron = kit.material(0x334047, 0.43, 0.45);
  const paleIron = kit.material(0x7a8180, 0.38, 0.44);
  const black = kit.material(0x18252e, 0.48, 0.29);
  const matte = kit.material(0x263135, 0.95);
  const shell = kit.material(0x20282c, 0.72);
  const brass = kit.material(0xcda655, 0.34, 0.65);
  const teal = kit.unlit(0x8dd4bb);
  const warmWhite = kit.unlit(0xf5d9af);
  const windowSeal = kit.material(0x303b42, 0.45, 0.27);
  const crimsonScreen = kit.unlit(0xd95f59);

  // =========================================================================
  // 1. FLOOR EXPANSION (Pantry + Altar + News TV Lounge + Boss Office + Kai)
  // =========================================================================
  const floor = groups.floor;

  const floorColors = [0x565652, 0x5e5c56, 0x545450, 0x605d56].map(v => kit.material(v, 0.83));
  kit.box(0, -0.12, -0.9, 22.8, 0.21, 26.0, matte, 0, 0, 0, floor);
  for (let i = 0; i < 82; i++) {
    const x = -11.05 + i * 0.273;
    for (let j = -4; j <= 7; j++) {
      const z = -4.67 + j * 2.42 + (i % 3) * 0.78;
      if (z > 11.85 || z < -14.1) continue;
      kit.box(x, -0.006, z, 0.269, 0.019, 2.413, floorColors[(i + j + 5) % 4], 0, 0, 0, floor);
    }
  }
  // Ceiling, Back Wall (z = 11.9), East Wall (x = 11.2), West Window Sill & Mullions (x = -11.2)
  kit.box(0, 3.7, -0.9, 22.8, 0.18, 25.8, darkWall, 0, 0, 0, floor);
  kit.box(0, 1.82, 11.9, 22.6, 3.64, 0.18, darkWall, 0, 0, 0, floor);
  kit.box(11.2, 1.82, -0.9, 0.16, 3.64, 25.8, darkWall, 0, 0, 0, floor);
  kit.box(-11.2, 0.22, -0.9, 0.17, 0.44, 25.7, darkWall, 0, 0, 0, floor);
  kit.box(-11.19, 0.445, -0.9, 0.24, 0.055, 25.7, iron, 0, 0, 0, floor);
  kit.box(0, 0.22, -13.72, 22.4, 0.44, 0.17, darkWall, 0, 0, 0, floor);
  kit.box(0, 0.445, -13.69, 22.4, 0.055, 0.26, iron, 0, 0, 0, floor);
  kit.box(0, 3.42, -13.7, 22.4, 0.046, 0.1, windowSeal, 0, 0, 0, floor);
  for (let i = -7; i <= 7; i++) {
    const x = i * 1.55;
    if (Math.abs(x) > 11.15) continue;
    kit.box(x, 2.02, -13.72, 0.075, 3.2, 0.13, windowSeal, 0, 0, 0, floor);
    kit.box(x - 0.026, 2.02, -13.648, 0.012, 3.2, 0.012, paleIron, 0, 0, 0, floor);
  }
  for (let z = -13.72; z < 11.95; z += 1.66) {
    kit.box(-11.2, 2.02, z, 0.14, 3.2, 0.075, windowSeal, 0, 0, 0, floor);
  }
  for (const x of [-8.4, -4.2, 0, 4.2, 8.4]) {
    kit.box(x, 3.47, -1.0, 0.16, 0.07, 24.0, black, 0, 0, 0, floor);
    kit.box(x, 3.426, -1.0, 0.075, 0.016, 23.85, warmWhite, 0, 0, 0, floor);
  }

  spots.push(
    { id: 'market-board', label: '放大行情巨幕', scene: 'floor', x: 0, y: 1.8, z: -13.43, radius: 4.8 },
    { id: 'market-board', label: '放大行情巨幕（左側板塊）', scene: 'floor', x: -6.8, y: 1.8, z: -13.43, radius: 4.5 },
    { id: 'market-board', label: '放大行情巨幕（右側板塊）', scene: 'floor', x: 6.8, y: 1.8, z: -13.43, radius: 4.5 },
  );
  for (const x of [-2.2, 2.2]) {
    kit.box(x, 3.38, -4.57, 0.04, 0.64, 0.04, iron, 0, 0, 0, floor);
  }

  // Main terminal interactable (original workstation center)
  spots.push({
    id: 'terminal',
    label: '使用交易終端',
    scene: 'floor',
    x: -0.19,
    y: 1.32,
    z: -1.35,
    radius: 2.7,
  });

  // 3D Wall LED Marquee tucked high near ceiling beam so 360° Sky Ring behind it has clear sightlines
  const marqueeCanvas = kit.canvasOf(1024, 96);
  const marqueeMap = kit.texture(marqueeCanvas);
  kit.box(0, 3.38, -4.57, 4.9, 0.42, 0.08, black, 0, 0, 0, floor);
  kit.mesh(
    new THREE.PlaneGeometry(4.74, 0.34),
    kit.keep(new THREE.MeshBasicMaterial({ map: marqueeMap })),
    0,
    3.38,
    -4.52,
    floor,
  );

  // =========================================================================
  // 🛸 360° OVERHEAD SUSPENDED DUAL-TIER RING TICKER (空中 360 度環狀即時報價塔)
  // =========================================================================
  const ringCenterX = 0;
  const ringCenterY = 2.66;
  const ringCenterZ = -7.55;
  const skyRingRoot = new THREE.Group();
  skyRingRoot.position.set(ringCenterX, ringCenterY, ringCenterZ);
  floor.add(skyRingRoot);

  const skyRingAccentMat = kit.unlit(0x46deb8);
  const ringFrameMat = kit.material(0x131c24, 0.42, 0.58);

  // Ceiling mount collar + 4 angled steel suspension struts from ceiling (y = 3.64 -> local +0.98)
  kit.mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.12, 16), iron, 0, 0.94, 0, skyRingRoot);
  kit.mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.56, 16), ringFrameMat, 0, 0.32, 0, skyRingRoot);
  for (let s = 0; s < 4; s++) {
    const ang = (s * Math.PI) / 2 + Math.PI / 4;
    const tx = Math.cos(ang) * 1.65;
    const tz = Math.sin(ang) * 1.65;
    kit.rod(Math.cos(ang) * 0.34, 0.92, Math.sin(ang) * 0.34, tx, 0.24, tz, 0.022, paleIron, skyRingRoot);
  }
  // Radial truss spokes connecting central hub to the 2.62m outer ticker ring
  for (let s = 0; s < 6; s++) {
    const ang = (s * Math.PI) / 3;
    kit.rod(0, 0.0, 0, Math.cos(ang) * 2.56, 0.0, Math.sin(ang) * 2.56, 0.018, iron, skyRingRoot);
  }

  // Main 12-Facet Rotating 360° Ticker Ring (readable from BOTH outside 360° and inside 360°!)
  const skyRingSpinner = new THREE.Group();
  skyRingRoot.add(skyRingSpinner);

  const RING_FACETS = 12;
  const RING_PANEL_PAIRS = 6; // 6 unique canvases mirrored across opposite sides for instant 360° readability
  const outerRadius = 2.70;
  const innerRadius = 2.52;
  const chassisRadius = 2.61;
  const segWidth = 1.40;
  const segHeight = 0.50;

  const skyRingCanvases: HTMLCanvasElement[] = [];
  const skyRingMaps: THREE.CanvasTexture[] = [];
  const skyRingMats: THREE.MeshBasicMaterial[] = [];
  for (let p = 0; p < RING_PANEL_PAIRS; p++) {
    const c = kit.canvasOf(512, 184);
    const m = kit.texture(c);
    skyRingCanvases.push(c);
    skyRingMaps.push(m);
    skyRingMats.push(kit.keep(new THREE.MeshBasicMaterial({ map: m })));
  }

  for (let i = 0; i < RING_FACETS; i++) {
    const theta = (i / RING_FACETS) * Math.PI * 2;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const segMat = skyRingMats[i % RING_PANEL_PAIRS]!;

    // Structural dark bevel segment + upper & lower glowing neon halo trim bars
    kit.box(
      sinT * chassisRadius,
      0,
      cosT * chassisRadius,
      segWidth + 0.05,
      segHeight + 0.08,
      0.16,
      ringFrameMat,
      theta,
      0,
      0,
      skyRingSpinner,
    );
    kit.box(
      sinT * (outerRadius + 0.01),
      segHeight * 0.5 + 0.028,
      cosT * (outerRadius + 0.01),
      segWidth + 0.06,
      0.026,
      0.20,
      skyRingAccentMat,
      theta,
      0,
      0,
      skyRingSpinner,
    );
    kit.box(
      sinT * (outerRadius + 0.01),
      -(segHeight * 0.5 + 0.028),
      cosT * (outerRadius + 0.01),
      segWidth + 0.06,
      0.026,
      0.20,
      skyRingAccentMat,
      theta,
      0,
      0,
      skyRingSpinner,
    );

    // Outward-facing LED ticker screen (visible from all 360° around the room)
    const outerScreen = kit.mesh(
      new THREE.PlaneGeometry(segWidth - 0.02, segHeight - 0.02),
      segMat,
      sinT * outerRadius,
      0,
      cosT * outerRadius,
      skyRingSpinner,
    );
    outerScreen.rotation.y = theta;

    // Inward-facing LED ticker screen (visible when standing underneath looking up 360°)
    const innerScreen = kit.mesh(
      new THREE.PlaneGeometry(segWidth - 0.10, segHeight - 0.04),
      segMat,
      sinT * innerRadius,
      0,
      cosT * innerRadius,
      skyRingSpinner,
    );
    innerScreen.rotation.y = theta + Math.PI;
  }

  // Upper 8-Facet Counter-Rotating Crown Ring (y = +0.44, radius = 1.72m)
  const skyRingCrownSpinner = new THREE.Group();
  skyRingCrownSpinner.position.set(0, 0.45, 0);
  skyRingRoot.add(skyRingCrownSpinner);

  const skyCrownCanvas = kit.canvasOf(512, 112);
  const skyCrownMap = kit.texture(skyCrownCanvas);
  const skyCrownMat = kit.keep(new THREE.MeshBasicMaterial({ map: skyCrownMap }));
  const CROWN_FACETS = 8;
  const crownRadius = 1.72;
  const crownWidth = 1.34;
  for (let i = 0; i < CROWN_FACETS; i++) {
    const theta = (i / CROWN_FACETS) * Math.PI * 2;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    kit.box(sinT * (crownRadius - 0.05), 0, cosT * (crownRadius - 0.05), crownWidth + 0.04, 0.30, 0.10, ringFrameMat, theta, 0, 0, skyRingCrownSpinner);
    const crownOuter = kit.mesh(
      new THREE.PlaneGeometry(crownWidth, 0.25),
      skyCrownMat,
      sinT * crownRadius,
      0,
      cosT * crownRadius,
      skyRingCrownSpinner,
    );
    crownOuter.rotation.y = theta;
  }

  spots.push({
    id: 'market-board',
    label: '🛸 抬頭放大 360° 懸吊環狀報價塔',
    scene: 'floor',
    x: ringCenterX,
    y: 2.1,
    z: ringCenterZ,
    radius: 3.6,
  });

  // Desk Gag 1: Electronic Wooden Fish (-0.88, 0.85, -0.63)
  const woodfishGroup = new THREE.Group();
  woodfishGroup.position.set(-0.88, 0.85, -0.63);
  floor.add(woodfishGroup);
  const woodMat = kit.material(0x9a6237, 0.52);
  kit.mesh(new THREE.SphereGeometry(0.088, 16, 12), woodMat, 0, 0.03, 0, woodfishGroup).scale.set(1.15, 0.82, 0.95);
  kit.box(0, 0.025, 0.075, 0.11, 0.016, 0.04, black, 0, 0, 0, woodfishGroup);
  kit.box(0, -0.025, 0, 0.18, 0.016, 0.16, kit.material(0x883732, 0.85), 0, 0, 0, woodfishGroup);
  const woodfishMallet = new THREE.Group();
  woodfishMallet.position.set(0.11, 0.07, 0.04);
  woodfishGroup.add(woodfishMallet);
  kit.rod(0, 0, 0, -0.08, 0.05, -0.03, 0.008, brass, woodfishMallet);
  kit.mesh(new THREE.SphereGeometry(0.022, 10, 8), kit.material(0xe3c08d, 0.6), -0.085, 0.055, -0.032, woodfishMallet);
  spots.push({
    id: 'woodfish',
    label: '敲電子木魚積功德',
    scene: 'floor',
    x: -0.88,
    y: 0.88,
    z: -0.63,
    radius: 2.2,
  });

  // Desk Gag 2: Lucky Destiny Coin (-1.26, 0.835, -0.61)
  const luckyCoin = kit.mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.012, 18), brass, -1.26, 0.835, -0.61, floor);
  spots.push({
    id: 'coin',
    label: '擲命運硬幣決定買賣',
    scene: 'floor',
    x: -1.26,
    y: 0.85,
    z: -0.61,
    radius: 2.2,
  });

  // Desk Gag 3: Espresso Mug (0.70, 0.88, -0.74)
  spots.push({
    id: 'coffee',
    label: '狂乾桌上的濃縮咖啡',
    scene: 'floor',
    x: 0.7,
    y: 0.9,
    z: -0.74,
    radius: 2.2,
  });

  // Desk Gag 4: PANIC Red Button (1.40, 0.84, -0.64)
  const panicBase = new THREE.Group();
  panicBase.position.set(1.4, 0.835, -0.64);
  floor.add(panicBase);
  kit.box(0, 0.02, 0, 0.21, 0.038, 0.21, kit.material(0xdcb438, 0.5), 0, 0, 0, panicBase);
  const panicDomeMat = kit.material(0xd8322c, 0.35, 0.15);
  kit.mesh(new THREE.CylinderGeometry(0.068, 0.076, 0.048, 18), panicDomeMat, 0, 0.056, 0, panicBase);
  const panicCover = new THREE.Group();
  panicCover.position.set(0, 0.088, -0.092);
  panicBase.add(panicCover);
  kit.box(0, 0.01, 0.092, 0.17, 0.015, 0.18, kit.material(0x2d353c, 0.4, 0.4), 0, 0, 0, panicCover);
  const panicSignCanvas = kit.canvasOf(256, 64);
  paintSignCanvas(panicSignCanvas, 'PANIC', '一鍵清倉', '#ff7066', '#211314');
  kit.mesh(
    new THREE.PlaneGeometry(0.18, 0.045),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(panicSignCanvas) })),
    0,
    0.042,
    0.107,
    panicBase,
  );
  const panicLight = new THREE.PointLight(0xff2b2b, 0, 9);
  panicLight.position.set(0, 3.1, 0.4);
  floor.add(panicLight);
  spots.push({
    id: 'panic',
    label: '掀蓋 / 拍下 PANIC 一鍵清倉',
    scene: 'floor',
    x: 1.4,
    y: 0.88,
    z: -0.64,
    radius: 2.3,
  });

  // HR Spare Cardboard Box next to player desk (only shown when Kevin brings it on heavy losses!)
  const hrDeskBox = new THREE.Group();
  hrDeskBox.position.set(1.92, 0, -0.62);
  hrDeskBox.visible = false;
  floor.add(hrDeskBox);
  kit.box(0, 0.21, 0, 0.54, 0.42, 0.44, kit.material(0x9a754f, 0.9), 0.18, 0, 0, hrDeskBox);
  const hrLabel = kit.canvasOf(256, 96);
  paintSignCanvas(hrLabel, 'HR 離職專箱', '請自行打包', '#fc948a', '#35261a');
  kit.mesh(
    new THREE.PlaneGeometry(0.42, 0.16),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(hrLabel) })),
    0.04,
    0.24,
    0.228,
    hrDeskBox,
  ).rotation.y = 0.18;

  // Quant Engineer Kai's Desk (-5.6, 0, -0.85)
  kit.box(-5.6, 0.77, -0.85, 2.1, 0.07, 1.0, walnut, 0, 0, 0, floor);
  kit.box(-6.45, 0.37, -0.85, 0.08, 0.72, 0.85, iron, 0, 0, 0, floor);
  kit.box(-4.75, 0.37, -0.85, 0.08, 0.72, 0.85, iron, 0, 0, 0, floor);
  for (const mx of [-6.0, -5.2]) {
    kit.box(mx, 1.15, -1.16, 0.7, 0.44, 0.05, shell, 0, 0, 0, floor);
    kit.mesh(new THREE.PlaneGeometry(0.64, 0.38), crimsonScreen, mx, 1.15, -1.13, floor);
  }
  const kaiSign = kit.canvasOf(512, 128);
  paintSignCanvas(kaiSign, '量化模型：失控中', '已買入冷凍豬腩肉期貨 400 口', '#ff7b72');
  kit.mesh(
    new THREE.PlaneGeometry(1.15, 0.28),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(kaiSign) })),
    -5.6,
    1.56,
    -1.15,
    floor,
  );
  // Stacked energy drink cans
  for (let i = 0; i < 6; i++) {
    const cx = -4.93 + (i % 3) * 0.095;
    const cy = i >= 3 ? 0.99 : 0.87;
    kit.mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.12, 10), kit.material(0x41cf95, 0.3, 0.5), cx, cy, -0.58, floor);
  }

  // Pantry & Golden Bull Altar (West Zone: x around -10.1, z = 2.6 & 5.8)
  // Broken Espresso Counter
  kit.box(-10.15, 0.42, 2.6, 1.25, 0.84, 0.92, kit.material(0x3a4147, 0.75), 0, 0, 0, floor);
  kit.box(-10.15, 0.86, 2.6, 1.32, 0.05, 0.98, walnut, 0, 0, 0, floor);
  kit.box(-10.2, 1.15, 2.6, 0.52, 0.52, 0.45, kit.material(0x7c868a, 0.3, 0.7), 0, 0, 0, floor);
  kit.box(-9.89, 1.14, 2.6, 0.09, 0.16, 0.18, black, 0, 0, 0, floor);
  const espressoSign = kit.canvasOf(384, 120);
  paintSignCanvas(espressoSign, '義式咖啡機（故障報修中）', '用力拍兩下還能擠出濃縮', '#ffa069');
  const esSignMesh = kit.mesh(
    new THREE.PlaneGeometry(0.92, 0.29),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(espressoSign) })),
    -9.5,
    1.62,
    2.6,
    floor,
  );
  esSignMesh.rotation.y = Math.PI / 2;
  spots.push({
    id: 'espresso',
    label: '硬拍故障咖啡機沖雙倍濃縮',
    scene: 'floor',
    x: -9.8,
    y: 1.15,
    z: 2.6,
    radius: 2.5,
  });

  // Golden Bull Faith Altar
  const altarRed = kit.material(0x7e2524, 0.85);
  kit.box(-10.1, 0.41, 5.8, 1.32, 0.82, 1.15, walnut, 0, 0, 0, floor);
  kit.box(-10.1, 0.84, 5.8, 1.38, 0.05, 1.22, altarRed, 0, 0, 0, floor);
  // Bull statue facing east (+x)
  kit.box(-10.15, 1.05, 5.8, 0.48, 0.28, 0.24, brass, 0, 0, 0, floor);
  kit.box(-9.85, 1.16, 5.8, 0.2, 0.22, 0.22, brass, 0, 0, -0.18, floor);
  kit.rod(-9.8, 1.25, 5.71, -9.69, 1.38, 5.63, 0.022, brass, floor);
  kit.rod(-9.8, 1.25, 5.89, -9.69, 1.38, 5.97, 0.022, brass, floor);
  for (const lz of [5.71, 5.89]) {
    for (const lx of [-10.31, -9.97]) {
      kit.box(lx, 0.9, lz, 0.055, 0.14, 0.055, brass, 0, 0, 0, floor);
    }
  }
  // Incense burner + 3 sticks
  kit.mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.1, 14), brass, -9.63, 0.91, 5.8, floor);
  for (const dz of [-0.028, 0, 0.028]) {
    kit.rod(-9.63, 0.95, 5.8 + dz, -9.61, 1.21, 5.8 + dz, 0.005, kit.material(0xa04839, 0.8), floor);
    kit.box(-9.61, 1.22, 5.8 + dz, 0.015, 0.018, 0.015, kit.unlit(0xff6b3d), 0, 0, 0, floor);
  }
  // Two packs of Green Kuai-Kuai ("乖乖" keeps stocks green!)
  const kuaiCanvas = kit.canvasOf(160, 200);
  paintSignCanvas(kuaiCanvas, '乖乖', '美股全綠', '#73d6aa', '#1f5e39');
  const kuaiMat = kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(kuaiCanvas) }));
  for (const kz of [5.4, 6.19]) {
    kit.box(-9.67, 0.97, kz, 0.14, 0.22, 0.18, kit.material(0x2f874f, 0.6), 0, 0, 0, floor);
    const front = kit.mesh(new THREE.PlaneGeometry(0.16, 0.2), kuaiMat, -9.595, 0.97, kz, floor);
    front.rotation.y = Math.PI / 2;
  }
  const altarSign = kit.canvasOf(440, 128);
  paintSignCanvas(altarSign, '華爾街金牛祭壇', '拜完乖乖抽運勢靈籤', '#f2cf7e', '#281617');
  const altarSignMesh = kit.mesh(
    new THREE.PlaneGeometry(1.18, 0.34),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(altarSign) })),
    -10.75,
    1.72,
    5.8,
    floor,
  );
  altarSignMesh.rotation.y = Math.PI / 2;
  spots.push({
    id: 'altar',
    label: '參拜金牛祭壇抽今日運勢籤',
    scene: 'floor',
    x: -9.7,
    y: 1.05,
    z: 5.8,
    radius: 2.5,
  });

  // East-North Financial News Broadcast Lounge & Zhe-Zhe Classic Meme Gallery
  const mediaConsoleMat = kit.material(0x2d353b, 0.75);
  const loungeLeatherMat = kit.material(0x293138, 0.82);
  kit.box(11.08, 1.82, 0.65, 0.14, 3.3, 6.8, shell, 0, 0, 0, floor);
  for (const tz of [-2.72, 1.56, 4.02]) {
    kit.box(11.0, 1.82, tz, 0.04, 3.3, 0.05, brass, 0, 0, 0, floor);
  }
  kit.box(10.66, 0.34, 0.65, 0.76, 0.68, 6.2, mediaConsoleMat, 0, 0, 0, floor);
  kit.box(10.66, 0.7, 0.65, 0.82, 0.05, 6.28, walnut, 0, 0, 0, floor);
  for (const sz of [-2.82, 1.52]) {
    kit.box(10.66, 1.15, sz, 0.34, 0.86, 0.34, black, 0, 0, 0, floor);
    kit.box(10.48, 1.32, sz, 0.02, 0.22, 0.22, brass, 0, 0, 0, floor);
    kit.box(10.48, 0.98, sz, 0.02, 0.26, 0.26, iron, 0, 0, 0, floor);
  }

  // Channel header banner above Giant News TV
  const newsHeaderCanvas = kit.canvasOf(512, 96);
  paintSignCanvas(newsHeaderCanvas, '🔴 ON AIR · 華西街財經新聞台', '24H 實況快訊：哲哲又買入一億 0050', '#ff6b63', '#150d10');
  kit.box(11.02, 3.32, -0.65, 0.06, 0.48, 2.58, black, 0, 0, 0, floor);
  const newsHeaderMesh = kit.mesh(
    new THREE.PlaneGeometry(2.45, 0.42),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(newsHeaderCanvas) })),
    10.96,
    3.32,
    -0.65,
    floor,
  );
  newsHeaderMesh.rotation.y = -Math.PI / 2;

  // Giant 190" News Broadcast TV (opaque CanvasTexture so both WebGL2 and canvasProjector render it)
  kit.box(11.02, 1.96, -0.65, 0.09, 2.38, 4.22, shell, 0, 0, 0, floor);
  kit.box(10.99, 1.96, -0.65, 0.03, 2.3, 4.14, black, 0, 0, 0, floor);
  const tvScreenCanvas = kit.canvasOf(1024, 576);
  const tvScreenMap = kit.texture(tvScreenCanvas);
  const tvScreenMesh = kit.mesh(
    new THREE.PlaneGeometry(4.08, 2.26),
    kit.keep(new THREE.MeshBasicMaterial({ map: tvScreenMap })),
    10.96,
    1.96,
    -0.65,
    floor,
  );
  tvScreenMesh.rotation.y = -Math.PI / 2;

  // Gold-Framed Classic Zhe-Zhe Meme Gallery Poster right beside the News TV
  kit.box(11.02, 1.98, 2.78, 0.08, 2.36, 1.82, brass, 0, 0, 0, floor);
  kit.box(10.99, 1.98, 2.78, 0.03, 2.24, 1.7, black, 0, 0, 0, floor);
  const memePosterCanvas = kit.canvasOf(512, 680);
  const memePosterMap = kit.texture(memePosterCanvas);
  const memePosterMesh = kit.mesh(
    new THREE.PlaneGeometry(1.64, 2.18),
    kit.keep(new THREE.MeshBasicMaterial({ map: memePosterMap })),
    10.96,
    1.98,
    2.78,
    floor,
  );
  memePosterMesh.rotation.y = -Math.PI / 2;

  const memePlaqueCanvas = kit.canvasOf(420, 100);
  paintSignCanvas(memePlaqueCanvas, '🖼️ 鎮廳梗圖：哲哲名言錄', '按 E 放大瞻仰：是不能套是不是！', '#ffd56b', '#1b150e');
  const memePlaqueMesh = kit.mesh(
    new THREE.PlaneGeometry(1.5, 0.34),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(memePlaqueCanvas) })),
    10.96,
    3.34,
    2.78,
    floor,
  );
  memePlaqueMesh.rotation.y = -Math.PI / 2;

  // Lounge Sofa & Coffee Table facing the News TV
  kit.box(7.42, 0.32, -0.65, 0.82, 0.28, 2.3, loungeLeatherMat, 0, 0, 0, floor);
  kit.box(7.06, 0.58, -0.65, 0.16, 0.52, 2.3, loungeLeatherMat, 0, 0, 0, floor);
  kit.box(7.42, 0.48, -1.75, 0.82, 0.34, 0.16, loungeLeatherMat, 0, 0, 0, floor);
  kit.box(7.42, 0.48, 0.45, 0.82, 0.34, 0.16, loungeLeatherMat, 0, 0, 0, floor);
  kit.box(8.45, 0.36, -0.65, 0.56, 0.05, 1.4, walnut, 0, 0, 0, floor);
  kit.box(8.45, 0.18, -1.2, 0.48, 0.34, 0.05, iron, 0, 0, 0, floor);
  kit.box(8.45, 0.18, -0.1, 0.48, 0.34, 0.05, iron, 0, 0, 0, floor);

  // Additional Gold-Framed Zhe-Zhe Meme Gallery Wall (North of Giant TV on East Wall)
  const memeGambleCanvas = kit.canvasOf(640, 440);
  const memeGambleMap = kit.texture(memeGambleCanvas);
  kit.box(11.02, 2.02, -4.15, 0.08, 1.42, 1.96, brass, 0, 0, 0, floor);
  kit.box(10.99, 2.02, -4.15, 0.03, 1.32, 1.86, black, 0, 0, 0, floor);
  kit.mesh(
    new THREE.PlaneGeometry(1.8, 1.26),
    kit.keep(new THREE.MeshBasicMaterial({ map: memeGambleMap })),
    10.96,
    2.02,
    -4.15,
    floor,
  ).rotation.y = -Math.PI / 2;

  const memeLossCanvas = kit.canvasOf(640, 400);
  const memeLossMap = kit.texture(memeLossCanvas);
  kit.box(11.02, 2.02, -6.32, 0.08, 1.36, 1.96, brass, 0, 0, 0, floor);
  kit.box(10.99, 2.02, -6.32, 0.03, 1.26, 1.86, black, 0, 0, 0, floor);
  kit.mesh(
    new THREE.PlaneGeometry(1.8, 1.2),
    kit.keep(new THREE.MeshBasicMaterial({ map: memeLossMap })),
    10.96,
    2.02,
    -6.32,
    floor,
  ).rotation.y = -Math.PI / 2;

  const memeMoneyCanvas = kit.canvasOf(560, 560);
  const memeMoneyMap = kit.texture(memeMoneyCanvas);
  kit.box(11.02, 2.02, -8.35, 0.08, 1.66, 1.66, brass, 0, 0, 0, floor);
  kit.box(10.99, 2.02, -8.35, 0.03, 1.56, 1.56, black, 0, 0, 0, floor);
  kit.mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    kit.keep(new THREE.MeshBasicMaterial({ map: memeMoneyMap })),
    10.96,
    2.02,
    -8.35,
    floor,
  ).rotation.y = -Math.PI / 2;

  const galleryHeaderCanvas = kit.canvasOf(640, 108);
  paintSignCanvas(
    galleryHeaderCanvas,
    '🏛️ 華西街鎮廳藝廊 · 哲哲靈魂金句特展',
    '按 E 放大鑑賞：「不要騙自己在投資」「一點點賠就受不了」「我知道你還有錢」',
    '#ffd56b',
    '#1b150e',
  );
  kit.mesh(
    new THREE.PlaneGeometry(3.4, 0.44),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(galleryHeaderCanvas) })),
    10.96,
    3.12,
    -6.25,
    floor,
  ).rotation.y = -Math.PI / 2;

  // 3D Pink-Suit Analyst Zhezhe NPC in front of 190" Zhezhe News TV
  const zhezhe = createNpcRig(kit, floor, 'zhezhe', {
    shirt: 0xe86fa5,
    pants: 0xd95692,
    skin: 0xf1c2a0,
    hair: 0x1e2024,
    tie: 0xffe066,
  });
  zhezhe.root.position.set(9.45, 0, 2.25);
  zhezhe.root.rotation.y = -Math.PI / 2;

  spots.push(
    {
      id: 'npc-zhezhe',
      label: '跟哲哲對話（領取0050信仰加持／催加碼）',
      scene: 'floor',
      anchor: zhezhe.root,
      yOffset: 1.2,
      x: 9.45,
      y: 1.2,
      z: 2.25,
      radius: 2.9,
    },
    {
      id: 'tv-news',
      label: '📺 收看財經快訊：哲哲經典梗圖輪播',
      scene: 'floor',
      x: 10.85,
      y: 1.85,
      z: -0.65,
      radius: 5.2,
    },
    {
      id: 'tv-news',
      label: '🖼️ 瞻仰哲哲梗圖：是不能套是不是',
      scene: 'floor',
      x: 10.85,
      y: 1.85,
      z: 2.78,
      radius: 4.0,
    },
    {
      id: 'meme-gamble',
      label: '🖼️ 瞻仰哲哲梗圖：不要騙自己在投資嘛',
      scene: 'floor',
      x: 10.85,
      y: 1.85,
      z: -4.15,
      radius: 3.4,
    },
    {
      id: 'meme-loss',
      label: '🖼️ 瞻仰哲哲梗圖：一點點賠就受不了',
      scene: 'floor',
      x: 10.85,
      y: 1.85,
      z: -6.32,
      radius: 3.4,
    },
    {
      id: 'meme-money',
      label: '🖼️ 瞻仰哲哲梗圖：我知道你還有錢',
      scene: 'floor',
      x: 10.85,
      y: 1.85,
      z: -8.35,
      radius: 3.4,
    },
  );

  // Boss's Fishbowl Office (East Back Zone: x >= 6.2, z >= 5.0)
  // Front partition z = 5.0
  kit.box(8.7, 0.45, 5.0, 5.0, 0.9, 0.12, darkWall, 0, 0, 0, floor);
  kit.box(8.7, 3.25, 5.0, 5.0, 0.78, 0.12, darkWall, 0, 0, 0, floor);
  for (const mx of [6.2, 7.45, 8.7, 9.95, 11.15]) {
    kit.box(mx, 1.9, 5.0, 0.08, 2.3, 0.12, windowSeal, 0, 0, 0, floor);
  }
  // West partition x = 6.2 (doorway open between z = 5.55 and z = 7.35)
  kit.box(6.2, 1.82, 5.28, 0.12, 3.64, 0.56, darkWall, 0, 0, 0, floor);
  kit.box(6.2, 3.25, 6.45, 0.12, 0.78, 1.8, darkWall, 0, 0, 0, floor);
  kit.box(6.2, 0.45, 9.6, 0.12, 0.9, 4.5, darkWall, 0, 0, 0, floor);
  kit.box(6.2, 3.25, 9.6, 0.12, 0.78, 4.5, darkWall, 0, 0, 0, floor);
  for (const mz of [7.35, 8.85, 10.35]) {
    kit.box(6.2, 1.9, mz, 0.12, 2.3, 0.08, windowSeal, 0, 0, 0, floor);
  }
  const bossPlaque = kit.canvasOf(384, 96);
  paintSignCanvas(bossPlaque, '執行長高爾夫魚缸室', '員工禁入（除非你賠光了）', '#f2cf7e');
  const bossPlaqueMesh = kit.mesh(
    new THREE.PlaneGeometry(0.95, 0.24),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(bossPlaque) })),
    6.12,
    2.62,
    6.45,
    floor,
  );
  bossPlaqueMesh.rotation.y = -Math.PI / 2;

  // Putting Green + Decorative Boss
  kit.box(8.65, 0.018, 7.4, 2.8, 0.02, 0.84, kit.material(0x2f7c4a, 0.92), 0, 0, 0, floor);
  kit.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 14), black, 7.5, 0.022, 7.4, floor);
  kit.rod(7.5, 0.03, 7.4, 7.5, 0.62, 7.4, 0.01, paleIron, floor);
  kit.box(7.56, 0.56, 7.4, 0.12, 0.08, 0.015, kit.material(0xdc4a3e, 0.6), 0, 0, 0, floor);
  kit.mesh(new THREE.SphereGeometry(0.026, 8, 8), kit.material(0xffffff, 0.4), 8.95, 0.04, 7.4, floor);
  // Interactive CEO Boss figure with putter inside Fishbowl Office
  const bossRig = createNpcRig(kit, floor, 'boss', {
    shirt: 0x202938,
    pants: 0x161a20,
    skin: 0xe8bfa0,
    hair: 0xbac2c8,
    tie: 0xd24c44,
  });
  bossRig.root.position.set(9.65, 0, 7.4);
  bossRig.root.rotation.y = -Math.PI / 2;
  kit.rod(0.05, -0.45, 0.05, 0.05, -1.16, 0.38, 0.01, paleIron, bossRig.rightArm);
  spots.push({
    id: 'npc-boss',
    label: '晉見董事長 Jenson（PK #1 領分紅／檢討績效）',
    scene: 'floor',
    anchor: bossRig.root,
    yOffset: 1.2,
    x: 9.65,
    y: 1.2,
    z: 7.4,
    radius: 2.9,
  });

  // Industrial Paper Shredder (7.35, 0, 9.8)
  kit.box(7.35, 0.44, 9.8, 0.66, 0.88, 0.52, shell, 0, 0, 0, floor);
  kit.box(7.35, 0.9, 9.8, 0.62, 0.06, 0.46, iron, 0, 0, 0, floor);
  kit.box(7.35, 0.94, 9.8, 0.42, 0.02, 0.05, black, 0, 0, 0, floor);
  kit.box(7.35, 1.0, 9.8, 0.28, 0.16, 0.015, kit.material(0xf0ece0, 0.9), 0, 0, 0.08, floor);
  const shredSign = kit.canvasOf(384, 112);
  paintSignCanvas(shredSign, '《風險控管守則》回收處', '工業級碎紙機（停損是什麼？）', '#ffa069');
  kit.mesh(
    new THREE.PlaneGeometry(0.86, 0.25),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(shredSign), side: THREE.DoubleSide })),
    7.35,
    1.32,
    9.8,
    floor,
  );
  spots.push({
    id: 'shredder',
    label: '把風險控管手冊塞進碎紙機',
    scene: 'floor',
    x: 7.35,
    y: 0.92,
    z: 9.8,
    radius: 2.5,
  });

  // Back Escape Door to Rooftop (left: x = -1.8, z = 11.8)
  kit.box(-1.8, 1.24, 11.8, 1.32, 2.48, 0.12, iron, 0, 0, 0, floor);
  kit.box(-1.8, 1.2, 11.76, 1.14, 2.34, 0.08, kit.material(0x4f5a61, 0.5, 0.4), 0, 0, 0, floor);
  kit.box(-2.24, 1.16, 11.69, 0.16, 0.04, 0.06, paleIron, 0, 0, 0, floor);
  const rooftopSignCanvas = kit.canvasOf(512, 112);
  const rooftopSignMap = kit.texture(rooftopSignCanvas);
  kit.mesh(
    new THREE.PlaneGeometry(1.48, 0.32),
    kit.keep(new THREE.MeshBasicMaterial({ map: rooftopSignMap, side: THREE.DoubleSide })),
    -1.8,
    2.78,
    11.77,
    floor,
  ).rotation.y = Math.PI;
  spots.push({
    id: 'rooftop-door',
    label: '推開 43F 信義天台逃生門吹風',
    scene: 'floor',
    x: -1.8,
    y: 1.35,
    z: 11.65,
    radius: 2.6,
  });

  // Back Elevator to Taipei Street (right: x = 1.8, z = 11.8)
  kit.box(1.8, 1.26, 11.8, 1.65, 2.52, 0.12, iron, 0, 0, 0, floor);
  kit.box(1.41, 1.2, 11.75, 0.7, 2.36, 0.07, kit.material(0x8c979e, 0.35, 0.65), 0, 0, 0, floor);
  kit.box(2.19, 1.2, 11.75, 0.7, 2.36, 0.07, kit.material(0x8c979e, 0.35, 0.65), 0, 0, 0, floor);
  kit.box(1.8, 1.2, 11.73, 0.03, 2.36, 0.08, black, 0, 0, 0, floor);
  kit.box(2.73, 1.18, 11.74, 0.14, 0.24, 0.05, shell, 0, 0, 0, floor);
  kit.box(2.73, 1.21, 11.71, 0.04, 0.04, 0.02, teal, 0, 0, 0, floor);
  const elevatorSignCanvas = kit.canvasOf(512, 112);
  const elevatorSignMap = kit.texture(elevatorSignCanvas);
  kit.mesh(
    new THREE.PlaneGeometry(1.64, 0.34),
    kit.keep(new THREE.MeshBasicMaterial({ map: elevatorSignMap, side: THREE.DoubleSide })),
    1.8,
    2.78,
    11.77,
    floor,
  ).rotation.y = Math.PI;
  spots.push({
    id: 'taipei-door',
    label: '搭電梯下樓逛台北街頭（休市放假專用）',
    scene: 'floor',
    x: 1.8,
    y: 1.35,
    z: 11.65,
    radius: 2.7,
  });

  // Floor NPCs
  const floorKevin = createNpcRig(kit, floor, 'kevin', {
    shirt: 0x3b4d63,
    pants: 0x1e252c,
    skin: 0xe6be9e,
    hair: 0x2a231e,
    glasses: true,
    tie: 0xd96b43,
  });
  floorKevin.root.position.set(1.35, 0, 1.45);
  spots.push({
    id: 'npc-kevin',
    label: '跟風控主管 Kevin 對話',
    scene: 'floor',
    x: 1.35,
    y: 1.5,
    z: 1.45,
    radius: 2.6,
    anchor: floorKevin.root,
    yOffset: 1.45,
  });

  const ahzhe = createNpcRig(kit, floor, 'ahzhe', {
    shirt: 0x5c7260,
    pants: 0x2c3438,
    skin: 0xebc6a8,
    hair: 0x222024,
  });
  ahzhe.root.position.set(0, 0, 3.35);
  spots.push({
    id: 'npc-ahzhe',
    label: '偷聽實習生冥燈阿哲喊單',
    scene: 'floor',
    x: 0,
    y: 1.5,
    z: 3.35,
    radius: 2.6,
    anchor: ahzhe.root,
    yOffset: 1.45,
  });

  const floorAuntie = createNpcRig(kit, floor, 'auntie', {
    shirt: 0xb97a82,
    pants: 0x2c343d,
    skin: 0xe3b897,
    hair: 0x453e3d,
    apron: true,
  });
  floorAuntie.root.position.set(-1.2, 0, 6.95);
  // Rolling mop bucket attached beside Auntie
  kit.box(0.45, 0.24, 0.15, 0.36, 0.36, 0.34, kit.material(0xe1bd44, 0.55), 0, 0, 0, floorAuntie.root);
  spots.push({
    id: 'npc-auntie',
    label: '請教掃地阿姨林姐明牌',
    scene: 'floor',
    x: -1.2,
    y: 1.5,
    z: 6.95,
    radius: 2.6,
    anchor: floorAuntie.root,
    yOffset: 1.45,
  });

  const kai = createNpcRig(kit, floor, 'kai', {
    shirt: 0x4b425c,
    pants: 0x24282e,
    skin: 0xebd1ba,
    hair: 0x1a1a1d,
    glasses: true,
  });
  kai.root.position.set(-5.6, 0, -0.05);
  kai.root.rotation.y = Math.PI;
  spots.push({
    id: 'npc-kai',
    label: '關心隔壁崩潰的量化工程師阿凱',
    scene: 'floor',
    x: -5.6,
    y: 1.35,
    z: -0.05,
    radius: 2.6,
    anchor: kai.root,
    yOffset: 1.35,
  });

  // Security Weapon Rack (2.95, 0, -2.85) — Pistol & Knife
  kit.box(2.95, 0.56, -2.85, 1.18, 1.12, 0.38, iron, 0, 0, 0, floor);
  kit.box(2.95, 1.14, -2.85, 1.24, 0.05, 0.42, brass, 0, 0, 0, floor);
  kit.box(2.95, 0.94, -2.65, 1.06, 0.56, 0.03, shell, 0, 0, 0, floor);
  // Display Pistol on rack left
  kit.box(2.68, 0.96, -2.60, 0.24, 0.055, 0.045, black, 0, 0, 0, floor);
  kit.box(2.60, 0.89, -2.60, 0.055, 0.11, 0.04, walnut, 0, 0, 0.2, floor);
  // Display Knife on rack right
  kit.box(3.18, 0.88, -2.60, 0.11, 0.035, 0.035, kit.material(0xb82e2a, 0.6), 0, 0, 0, floor);
  kit.box(3.33, 0.95, -2.60, 0.26, 0.06, 0.015, paleIron, 0, 0, 0, floor);
  const rackSign = kit.canvasOf(440, 120);
  paintSignCanvas(rackSign, '🛡️ 交易室防暴武器架', '按 1 拿手槍 · 按 2 拿西瓜刀（按 E 切換）', '#ff8078', '#1b1113');
  kit.mesh(
    new THREE.PlaneGeometry(1.16, 0.31),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(rackSign), side: THREE.DoubleSide })),
    2.95,
    1.46,
    -2.75,
    floor,
  );
  spots.push({
    id: 'weapon-rack',
    label: '🛡️ 領取／切換防暴武器（手槍／西瓜刀）',
    scene: 'floor',
    x: 2.95,
    y: 1.1,
    z: -2.75,
    radius: 2.6,
  });

  // Helper to build a 5x2 curved 10-monitor battle station (just like the player's pro rig!)
  function buildTenMonitorRig(deskX: number, baseZ: number, ledColor: THREE.Material): ScreenSurface[] {
    const surfaces: ScreenSurface[] = [];
    const colOffsets = [
      { dx: -1.04, dz: 0.14, yaw: 0.27 },
      { dx: -0.52, dz: 0.04, yaw: 0.13 },
      { dx: 0.0, dz: 0.0, yaw: 0.0 },
      { dx: 0.52, dz: 0.04, yaw: -0.13 },
      { dx: 1.04, dz: 0.14, yaw: -0.27 },
    ];
    const rowHeights = [
      { y: 1.00, pitch: -0.03 },
      { y: 1.325, pitch: 0.06 },
    ];
    const monW = 0.485;
    const monH = 0.285;

    for (const col of colOffsets) {
      const cx = deskX + col.dx;
      const cz = baseZ + col.dz;
      kit.box(cx, 1.12, cz - 0.038, 0.042, 0.68, 0.042, iron, col.yaw, 0, 0, floor);
      kit.box(cx, 0.815, cz + 0.01, 0.22, 0.02, 0.16, iron, col.yaw, 0, 0, floor);
    }

    for (const row of rowHeights) {
      for (const col of colOffsets) {
        const mount = new THREE.Group();
        mount.position.set(deskX + col.dx, row.y, baseZ + col.dz);
        mount.rotation.set(row.pitch, col.yaw, 0, 'YXZ');
        floor.add(mount);

        kit.box(0, 0, -0.024, 0.09, 0.065, 0.035, iron, 0, 0, 0, mount);
        kit.box(0, -0.002, 0, monW + 0.024, monH + 0.028, 0.036, shell, 0, 0, 0, mount);
        kit.box(0, 0, 0.019, monW + 0.006, monH + 0.006, 0.005, black, 0, 0, 0, mount);

        const canvas = kit.canvasOf(512, 288);
        const map = kit.texture(canvas);
        const screenMat = kit.keep(new THREE.MeshBasicMaterial({ map }));
        kit.mesh(new THREE.PlaneGeometry(monW, monH), screenMat, 0, 0, 0.023, mount);
        kit.box(monW * 0.42, -monH * 0.5 - 0.008, 0.02, 0.016, 0.004, 0.004, ledColor, 0, 0, 0, mount);
        surfaces.push({ canvas, map });
      }
    }
    return surfaces;
  }

  // Rival Workstation 1: 巴逆逆 (x = -5.6, z = 2.55) — 10-Monitor FOMO Meme Rig!
  kit.box(-5.6, 0.77, 2.55, 2.66, 0.07, 1.08, walnut, 0, 0, 0, floor);
  kit.box(-6.75, 0.37, 2.55, 0.08, 0.72, 0.90, iron, 0, 0, 0, floor);
  kit.box(-4.45, 0.37, 2.55, 0.08, 0.72, 0.90, iron, 0, 0, 0, floor);
  kit.box(-5.6, 0.815, 2.86, 0.48, 0.024, 0.16, black, 0, 0, 0, floor);
  const baniniDisplays = buildTenMonitorRig(-5.6, 2.22, kit.unlit(0xff6b95));
  const baniniSignCanvas = kit.canvasOf(512, 128);
  const baniniSignMap = kit.texture(baniniSignCanvas);
  paintSignCanvas(baniniSignCanvas, '⚡ 妖股反指標：巴逆逆（10 螢幕全開）', '5x 融資即時換股 · 當下買什麼播什麼', '#ff87a6', '#211119');
  kit.mesh(
    new THREE.PlaneGeometry(1.36, 0.31),
    kit.keep(new THREE.MeshBasicMaterial({ map: baniniSignMap, side: THREE.DoubleSide })),
    -5.6,
    1.69,
    2.22,
    floor,
  );
  const banini = createNpcRig(kit, floor, 'banini', {
    shirt: 0xc94a72,
    pants: 0x1e242b,
    skin: 0xf0c9b0,
    hair: 0x3b2622,
  });
  banini.root.position.set(-5.6, 0, 3.38);
  banini.root.rotation.y = Math.PI;
  spots.push({
    id: 'npc-banini',
    label: '跟妖股反指標 巴逆逆 對話（PK 對手）',
    scene: 'floor',
    x: -5.6,
    y: 1.4,
    z: 3.38,
    radius: 2.6,
    anchor: banini.root,
    yOffset: 1.4,
  });

  // Rival Workstation 2: 清流君 (x = -5.6, z = 6.05) — Zen 1-Monitor Rig (VT or 0050 ONLY!)
  kit.box(-5.6, 0.77, 6.05, 2.1, 0.07, 1.0, walnut, 0, 0, 0, floor);
  kit.box(-6.45, 0.37, 6.05, 0.08, 0.72, 0.85, iron, 0, 0, 0, floor);
  kit.box(-4.75, 0.37, 6.05, 0.08, 0.72, 0.85, iron, 0, 0, 0, floor);
  kit.box(-5.6, 0.815, 6.32, 0.46, 0.024, 0.16, black, 0, 0, 0, floor);
  // Single clean centerpiece monitor for Qingliu!
  kit.box(-5.6, 0.96, 5.71, 0.056, 0.32, 0.056, iron, 0, 0, 0, floor);
  kit.box(-5.6, 0.815, 5.75, 0.34, 0.024, 0.22, iron, 0, 0, 0, floor);
  kit.box(-5.6, 1.15, 5.75, 0.92, 0.52, 0.046, shell, 0, 0, 0, floor);
  kit.box(-5.6, 1.15, 5.774, 0.895, 0.495, 0.005, black, 0, 0, 0, floor);
  const qingliuCanvas = kit.canvasOf(704, 396);
  const qingliuMap = kit.texture(qingliuCanvas);
  kit.mesh(
    new THREE.PlaneGeometry(0.88, 0.48),
    kit.keep(new THREE.MeshBasicMaterial({ map: qingliuMap })),
    -5.6,
    1.15,
    5.78,
    floor,
  );
  kit.box(-5.22, 0.90, 5.776, 0.02, 0.004, 0.004, teal, 0, 0, 0, floor);
  const qingliuDisplay: ScreenSurface = { canvas: qingliuCanvas, map: qingliuMap };

  const qingliuSignCanvas = kit.canvasOf(512, 128);
  const qingliuSignMap = kit.texture(qingliuSignCanvas);
  paintSignCanvas(qingliuSignCanvas, '📊 指數化投資：清流君（極簡單螢幕）', '美股只盯 VT · 台股只盯 0050 · 多裝螢幕算我輸', '#73d6aa', '#10211c');
  kit.mesh(
    new THREE.PlaneGeometry(1.28, 0.30),
    kit.keep(new THREE.MeshBasicMaterial({ map: qingliuSignMap, side: THREE.DoubleSide })),
    -5.6,
    1.60,
    5.75,
    floor,
  );
  const qingliu = createNpcRig(kit, floor, 'qingliu', {
    shirt: 0x356999,
    pants: 0x1d252e,
    skin: 0xebcab0,
    hair: 0x202226,
    glasses: true,
    tie: 0x4db58e,
  });
  qingliu.root.position.set(-5.6, 0, 6.85);
  qingliu.root.rotation.y = Math.PI;
  spots.push({
    id: 'npc-qingliu',
    label: '聽指數量化教主 清流君 傳教大盤（PK 對手）',
    scene: 'floor',
    x: -5.6,
    y: 1.4,
    z: 6.85,
    radius: 2.6,
    anchor: qingliu.root,
    yOffset: 1.4,
  });

  // Rival Workstation 3: 巴菲特 (x = -5.6, z = 9.35) — 10-Monitor Berkshire Top 10 Rig!
  kit.box(-5.6, 0.77, 9.35, 2.70, 0.08, 1.10, walnut, 0, 0, 0, floor);
  kit.box(-5.6, 0.72, 9.35, 2.74, 0.03, 1.13, brass, 0, 0, 0, floor);
  kit.box(-6.78, 0.37, 9.35, 0.08, 0.72, 0.92, iron, 0, 0, 0, floor);
  kit.box(-4.42, 0.37, 9.35, 0.08, 0.72, 0.92, iron, 0, 0, 0, floor);
  kit.box(-5.6, 0.815, 9.66, 0.48, 0.024, 0.16, black, 0, 0, 0, floor);
  const buffettDisplays = buildTenMonitorRig(-5.6, 9.02, kit.unlit(0xf2cf7e));
  // Coca-Cola Cherry cans neatly on front-right corner of Buffett's desk
  const cokeMat = kit.material(0xd62424, 0.3, 0.55);
  for (const kx of [-4.62, -4.51, -4.40]) {
    kit.mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.115, 10), cokeMat, kx, 0.87, 9.72, floor);
  }
  const buffettSignCanvas = kit.canvasOf(512, 128);
  const buffettSignMap = kit.texture(buffettSignCanvas);
  paintSignCanvas(buffettSignCanvas, '🍒 波克夏專席：巴菲特（前十大 10 螢幕）', '全倉蘋果·運通·可樂·美銀等十大價值護城河', '#f2cf7e', '#1e1611');
  kit.mesh(
    new THREE.PlaneGeometry(1.38, 0.31),
    kit.keep(new THREE.MeshBasicMaterial({ map: buffettSignMap, side: THREE.DoubleSide })),
    -5.6,
    1.69,
    9.02,
    floor,
  );
  const buffett = createNpcRig(kit, floor, 'buffett', {
    shirt: 0x223044,
    pants: 0x171e29,
    skin: 0xebc5a7,
    hair: 0xe6e8eb,
    glasses: true,
    tie: 0xc8372d,
  });
  buffett.root.position.set(-5.6, 0, 10.18);
  buffett.root.rotation.y = Math.PI;
  spots.push({
    id: 'npc-buffett',
    label: '向股神 巴菲特 請益波克夏前十大（PK 對手）',
    scene: 'floor',
    x: -5.6,
    y: 1.4,
    z: 10.18,
    radius: 2.6,
    anchor: buffett.root,
    yOffset: 1.4,
  });

  // =========================================================================
  // 👨‍💻 4 ISLAND TRADING PODS + 10 ANIMATED FLOOR TRADERS (自營部看盤島桌與交易員大軍)
  // =========================================================================
  const podMonitorCanvases = [0, 1, 2, 3].map(variant => {
    const c = kit.canvasOf(320, 192);
    const g = c.getContext('2d')!;
    g.fillStyle = '#071018';
    g.fillRect(0, 0, 320, 192);
    g.strokeStyle = 'rgba(80, 145, 175, 0.18)';
    g.lineWidth = 1;
    for (let gx = 0; gx < 320; gx += 32) {
      g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx, 192); g.stroke();
    }
    for (let gy = 0; gy < 192; gy += 28) {
      g.beginPath(); g.moveTo(0, gy); g.lineTo(320, gy); g.stroke();
    }
    // Top status bar
    g.fillStyle = '#112231';
    g.fillRect(0, 0, 320, 26);
    const titles = ['HFT ORDERBOOK · L2', 'OPTIONS IV SURFACE', 'MOMENTUM K-LINE', 'MACRO FX / YIELDS'];
    g.fillStyle = '#7bdcb5';
    g.font = 'bold 13px "Consolas", monospace';
    g.fillText(titles[variant]!, 10, 18);

    // Candlesticks + moving average line
    let py = 110;
    const pts: [number, number][] = [];
    for (let k = 0; k < 16; k++) {
      const cx = 14 + k * 19;
      const delta = Math.sin(k * 0.85 + variant * 1.7) * 24 + (variant % 2 === 0 ? -2.2 : 1.6);
      const nextY = Math.max(38, Math.min(168, py + delta));
      const up = nextY <= py;
      g.strokeStyle = up ? '#4ef2a1' : '#ff6b6b';
      g.fillStyle = up ? '#4ef2a1' : '#ff6b6b';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx, Math.min(py, nextY) - 8);
      g.lineTo(cx, Math.max(py, nextY) + 8);
      g.stroke();
      g.fillRect(cx - 4, Math.min(py, nextY), 8, Math.max(4, Math.abs(nextY - py)));
      pts.push([cx, nextY]);
      py = nextY;
    }
    g.strokeStyle = '#ffd56b';
    g.lineWidth = 2;
    g.beginPath();
    pts.forEach(([px, qy], idx) => (idx === 0 ? g.moveTo(px, qy) : g.lineTo(px, qy)));
    g.stroke();
    return kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(c) }));
  });

  const podChairMat = kit.material(0x27323a, 0.85);
  const podConfigs = [
    { x: -4.85, z: -9.6, label: '⚡ 高頻量化當沖組（HFT Desk）', variant: 0 },
    { x: -4.85, z: -6.15, label: '📊 台美股期權造市組（Options Desk）', variant: 1 },
    { x: 4.85, z: -9.6, label: '🚀 信義少年股神組（Momentum Desk）', variant: 2 },
    { x: 4.85, z: -6.15, label: '🌐 總經外匯避險組（Macro & FX Desk）', variant: 3 },
  ] as const;

  for (const pod of podConfigs) {
    // Double-sided island tabletop + steel legs + center power/monitor spine
    kit.box(pod.x, 0.76, pod.z, 2.65, 0.065, 1.28, walnut, 0, 0, 0, floor);
    kit.box(pod.x, 0.96, pod.z, 2.55, 0.36, 0.07, shell, 0, 0, 0, floor);
    kit.box(pod.x - 1.18, 0.37, pod.z, 0.08, 0.72, 1.12, iron, 0, 0, 0, floor);
    kit.box(pod.x + 1.18, 0.37, pod.z, 0.08, 0.72, 1.12, iron, 0, 0, 0, floor);

    // 6 Dual-Sided Monitors per island pod (3 facing South +Z, 3 facing North -Z)
    for (const sideDir of [-1, 1] as const) {
      for (let mIdx = -1; mIdx <= 1; mIdx++) {
        const mx = pod.x + mIdx * 0.78;
        const mz = pod.z + sideDir * 0.14;
        kit.box(mx, 1.13, mz, 0.68, 0.40, 0.04, shell, 0, 0, 0, floor);
        const screen = kit.mesh(
          new THREE.PlaneGeometry(0.62, 0.35),
          podMonitorCanvases[(pod.variant + Math.abs(mIdx) + (sideDir > 0 ? 1 : 0)) % podMonitorCanvases.length]!,
          mx,
          1.13,
          mz + sideDir * 0.024,
          floor,
        );
        if (sideDir < 0) screen.rotation.y = Math.PI;
      }
      // Keyboards + energy drink cans + rolling desk chairs on both sides
      for (const seatOffset of [-0.62, 0.62]) {
        kit.box(pod.x + seatOffset, 0.805, pod.z + sideDir * 0.42, 0.38, 0.02, 0.14, black, 0, 0, 0, floor);
      }
      kit.mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.11, 8),
        kit.material(sideDir > 0 ? 0x3ad195 : 0xd9534f, 0.35, 0.5),
        pod.x + sideDir * 0.98,
        0.85,
        pod.z + sideDir * 0.36,
        floor,
      );
      // Low-profile office chair behind trader position
      const chairX = pod.x + (sideDir > 0 ? -0.62 : 0.62);
      const chairZ = pod.z + sideDir * 0.96;
      kit.box(chairX, 0.46, chairZ, 0.46, 0.08, 0.44, podChairMat, 0, 0, 0, floor);
      kit.box(chairX, 0.74, chairZ + sideDir * 0.20, 0.44, 0.48, 0.07, podChairMat, 0, 0, 0, floor);
      kit.rod(chairX, 0.06, chairZ, chairX, 0.44, chairZ, 0.03, iron, floor);
    }

    spots.push({
      id: 'pit-chatter',
      label: `👨‍💻 偷聽${pod.label}盤中喊單`,
      scene: 'floor',
      x: pod.x,
      y: 1.25,
      z: pod.z,
      radius: 2.9,
    });
  }

  // 10 Bustling Floor Traders (8 around the 4 Island Pods + 2 Wall-Street-Vest Floor Brokers under the 360° Ring!)
  const pitSpecs: Array<{
    name: string;
    role: string;
    x: number;
    z: number;
    ry: number;
    shirt: number;
    pants: number;
    hair: number;
    tie?: number;
    glasses?: boolean;
    vestColor?: number;
    prop?: NpcState['prop'];
    style: PitTraderStyle;
    normalLine: string;
    raidLine: string;
  }> = [
    {
      name: '高頻沖仔 阿豪',
      role: '毫秒級閃電當沖',
      x: -5.47, z: -8.82, ry: Math.PI,
      shirt: 0xdbe6f0, pants: 0x1e2630, hair: 0x1c1e22, tie: 0x2b6cb0, glasses: true,
      style: 'typing',
      normalLine: 'NVDA 突破前高！五檔買盤全吃，市價追進 500 股！',
      raidLine: '靠北散戶衝進來了！先把我的雙螢幕保護好！！',
    },
    {
      name: '外資交易員 Jessica',
      role: '倫敦紐約跨市套利',
      x: -4.22, z: -10.38, ry: 0,
      shirt: 0x314e68, pants: 0x1a2028, hair: 0x3b261d, prop: 'phone',
      style: 'phone',
      normalLine: '喂！倫敦盤口剛掃了兩萬張，快把台積電 ADR 價差鎖住！',
      raidLine: 'Security!! 為什麼樓下散戶拿著折疊椅衝進 42 樓？！',
    },
    {
      name: '選擇權周姐',
      role: '末日輪買方殺手',
      x: -5.47, z: -5.38, ry: Math.PI,
      shirt: 0x6b3fa0, pants: 0x1f242b, hair: 0x241c18, glasses: true,
      style: 'typing',
      normalLine: '週選末日 Call 翻五倍啦！隱波噴爆，今晚信義區我請客！',
      raidLine: '別砸我的報價機！我手上的選擇權還沒平倉啊！！',
    },
    {
      name: '期貨爆倉哥 大衛',
      role: '夜盤滿倉反指標',
      x: -4.22, z: -6.92, ry: 0,
      shirt: 0xd8dde2, pants: 0x252c34, hair: 0x2b2927, tie: 0xb8322c,
      style: 'headache',
      normalLine: '完了完了……夜盤瞬間跳空 300 點，誰快幫我把網路線拔掉！',
      raidLine: '大哥別打我！我自己也賠破三成準備去睡大安森林公園了！',
    },
    {
      name: '信義少年股神 小宇',
      role: '五倍槓桿動能派',
      x: 4.22, z: -8.82, ry: Math.PI,
      shirt: 0x226656, pants: 0x1c2228, hair: 0x382a1e, prop: 'can',
      style: 'cheer',
      normalLine: '開盤五分鐘當沖收工！這根紅 K 太香啦，訂大稻埕遊艇囉！',
      raidLine: '救命啊！剛剛在群組曬對帳單被套牢散戶認出來了！！',
    },
    {
      name: '隔日沖凱哥',
      role: '鎖漲停大戶分點',
      x: 5.47, z: -10.38, ry: 0,
      shirt: 0x2b3642, pants: 0x171c22, hair: 0x181a1d, tie: 0xd4a034,
      style: 'typing',
      normalLine: '漲停板還有三千張買單！尾盤全部給它敲進去鎖死，明天開高倒貨！',
      raidLine: '不是我倒貨的啦！去打隔壁凱基台北不要打我！！',
    },
    {
      name: '總經分析師 Allen',
      role: '聯準會與 TACO 觀測員',
      x: 4.22, z: -5.38, ry: Math.PI,
      shirt: 0xe6ecf2, pants: 0x202832, hair: 0x2b2623, tie: 0x38786a, glasses: true, prop: 'clipboard',
      style: 'clipboard',
      normalLine: '川普剛剛又發推了！快看頭頂 360° 環狀看板，美債殖利率在狂跳！',
      raidLine: '這不在總經模型預測範圍內啊！快拿鎮暴手槍支援！',
    },
    {
      name: '避險基金 Chloe',
      role: '亞太半導體對沖',
      x: 5.47, z: -6.92, ry: 0,
      shirt: 0x8c3b52, pants: 0x1d2229, hair: 0x2d1e18, prop: 'phone',
      style: 'phone',
      normalLine: '日圓急升！外資熱錢正在瘋狂湧入費半跟台積電，快加碼多單！',
      raidLine: '喂警察局嗎？！信義區 42 樓交易室發生散戶暴動啦！',
    },
    {
      name: '場內喊單員 強哥',
      role: 'NYSE 藍背心老將',
      x: -2.28, z: -7.55, ry: 0.62,
      shirt: 0xf0f4f8, pants: 0x1d242c, hair: 0x3a3d42, vestColor: 0x1d63b8,
      style: 'point-up',
      normalLine: '全體抬頭看 360° 環狀報價塔！科技權值股成交量正在爆量噴出！',
      raidLine: '防線失守啦！拿西瓜刀守住中央環狀報價塔！！',
    },
    {
      name: '風控巡場員 雅婷',
      role: '交易大廳維持率稽核',
      x: 2.28, z: -7.55, ry: -0.62,
      shirt: 0xf0f4f8, pants: 0x1d242c, hair: 0x281f1b, glasses: true, vestColor: 0xb8332a, prop: 'clipboard',
      style: 'clipboard',
      normalLine: '頭頂 360° 看板即時連線中！請各組嚴格控管 5 倍槓桿維持率！',
      raidLine: '警報！跌破 -30% 暴動線！所有交易員退後保護主機！',
    },
  ];

  const pitTraders: PitTraderRig[] = pitSpecs.map((spec, idx) => {
    const rig = createNpcRig(kit, floor, 'ahzhe', {
      shirt: spec.shirt,
      pants: spec.pants,
      skin: 0xe6be9e,
      hair: spec.hair,
      glasses: spec.glasses,
      tie: spec.tie,
    });
    if (spec.vestColor !== undefined) {
      // Classic Wall Street / NYSE colored floor-trader vest!
      kit.box(0, 1.0, 0, 0.405, 0.54, 0.235, kit.material(spec.vestColor, 0.65), 0, 0, 0, rig.root);
    }
    if (spec.prop && rig.props[spec.prop]) {
      rig.props[spec.prop]!.visible = true;
    }
    // Sleek compact speech card above pit traders (only shown when player walks close!)
    rig.bubbleMesh.scale.set(0.76, 0.76, 1);
    rig.bubbleMesh.position.y = 1.94;
    rig.bubbleMesh.visible = false;
    rig.root.position.set(spec.x, 0, spec.z);
    rig.root.rotation.y = spec.ry;

    return {
      rig,
      name: spec.name,
      role: spec.role,
      normalLine: spec.normalLine,
      raidLine: spec.raidLine,
      style: spec.style,
      phase: idx * 1.17,
      baseY: 0,
    };
  });

  // Pre-allocated Pool of 6 Angry Retail Raiders (spawned on -30% breach inside 'floor')
  const raiderSpecs = [
    { name: '被套牢的槓桿哥', cry: '賠破 -30% 還不吐錢？！還我歐印的血汗錢！！', shirt: 0xa62c2b, speed: 1.82 },
    { name: '開八倍當沖哥', cry: '誰在跟我對做？！把我的保證金交出來！！', shirt: 0x2d7f5e, speed: 1.94 },
    { name: '迷因股韭菜弟', cry: '跟單群組老師呢？！今天誰都別想準時下班！！', shirt: 0xc2492d, speed: 2.02 },
    { name: '信義融資阿姨', cry: '我的買菜錢跌掉三成啦！今天我要拆了這台主機！！', shirt: 0x9b3668, speed: 1.76 },
    { name: '崩潰選擇權伯', cry: '買方全部歸零啦！！讓我進去把交易員拖出來！', shirt: 0x8d4822, speed: 1.88 },
    { name: '借信貸炒股哥', cry: '信貸都還沒還完就跌 -30%！我要找巴逆逆算帳！！', shirt: 0xb63232, speed: 1.98 },
  ];
  const headbandMat = kit.material(0xdc2824, 0.7);
  const clubMat = kit.material(0xc9312b, 0.55);
  const raiders: RaiderRig[] = raiderSpecs.map((spec, idx) => {
    const rig = createNpcRig(kit, floor, 'ahzhe', {
      shirt: spec.shirt,
      pants: 0x1b2026,
      skin: 0xe6be9e,
      hair: 0x222024,
    });
    // Angry red headband + red candlestick club
    kit.box(0, 0.14, 0, 0.29, 0.055, 0.29, headbandMat, 0, 0, 0, rig.head);
    kit.box(0, -0.45, 0.22, 0.06, 0.06, 0.44, clubMat, 0, 0, 0, rig.rightArm);
    rig.root.position.set(-2.5 + idx * 1.0, 0, 10.6);
    rig.root.visible = false;
    const raider: RaiderRig = {
      rig,
      name: spec.name,
      cry: spec.cry,
      hp: 100,
      maxHp: 100,
      speed: spec.speed,
      state: 'inactive',
      subduedUntil: 0,
      nextHitAt: 0,
      hitFlashUntil: 0,
    };
    paintRaiderBubble(raider, false);
    return raider;
  });

  // =========================================================================
  // 2. VIP ROOFTOP SCENE
  // =========================================================================
  const rooftop = groups.rooftop;
  const skyF = kit.mesh(new THREE.PlaneGeometry(89, 24, 18, 3), kit.skyWallMat, 0, 6.2, -33, rooftop);
  skyF.rotation.y = 0;
  const skyL = kit.mesh(new THREE.PlaneGeometry(90, 24, 18, 3), kit.skyWallMat, -34, 6.2, -2, rooftop);
  skyL.rotation.y = Math.PI / 2;
  const skyR = kit.mesh(new THREE.PlaneGeometry(90, 24, 18, 3), kit.skyWallMat, 34, 6.2, -2, rooftop);
  skyR.rotation.y = -Math.PI / 2;

  const concrete = kit.material(0x464d54, 0.94);
  kit.box(0, -0.15, 0.2, 12.2, 0.3, 10.6, concrete, 0, 0, 0, rooftop);
  // Parapet walls & safety railing
  kit.box(0, 0.32, -4.85, 12.2, 0.64, 0.25, concrete, 0, 0, 0, rooftop);
  kit.box(-5.95, 0.4, 0.2, 0.25, 0.8, 10.6, concrete, 0, 0, 0, rooftop);
  kit.box(5.95, 0.4, 0.2, 0.25, 0.8, 10.6, concrete, 0, 0, 0, rooftop);
  kit.box(0, 0.4, 5.35, 12.2, 0.8, 0.25, concrete, 0, 0, 0, rooftop);
  kit.box(0, 1.15, -4.85, 11.9, 0.05, 0.05, paleIron, 0, 0, 0, rooftop);
  for (let rx = -5.5; rx <= 5.5; rx += 1.1) {
    kit.box(rx, 0.9, -4.85, 0.04, 0.55, 0.04, paleIron, 0, 0, 0, rooftop);
  }
  // Neon reminder billboard
  const neonCanvas = kit.canvasOf(768, 220);
  paintSignCanvas(neonCanvas, '想想你的台北房貸 · 深呼吸', '回信義區座位繼續凹單吧（43F 冷靜專用區）', '#88ecc9', '#0e1722');
  kit.box(-2.4, 2.05, -4.92, 3.2, 1.0, 0.14, black, 0, 0, 0, rooftop);
  kit.mesh(
    new THREE.PlaneGeometry(3.0, 0.86),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(neonCanvas) })),
    -2.4,
    2.05,
    -4.84,
    rooftop,
  );
  // Spinning rooftop HVAC unit
  kit.box(3.9, 0.72, 1.8, 1.75, 1.44, 1.75, iron, 0, 0, 0, rooftop);
  const rooftopFan = new THREE.Group();
  rooftopFan.position.set(3.9, 1.46, 1.8);
  rooftop.add(rooftopFan);
  kit.box(0, 0, 0, 1.05, 0.03, 0.14, paleIron, 0, 0, 0, rooftopFan);
  kit.box(0, 0, 0, 0.14, 0.03, 1.05, paleIron, 0, 0, 0, rooftopFan);
  // Megaphone on railing
  kit.mesh(new THREE.CylinderGeometry(0.11, 0.04, 0.28, 14), kit.material(0xff924e, 0.4), 0.3, 1.24, -4.75, rooftop).rotation.x = Math.PI / 2;
  spots.push({
    id: 'shout',
    label: '拿大聲公對夜空大喊「還我本金！」',
    scene: 'rooftop',
    x: 0.3,
    y: 1.24,
    z: -4.75,
    radius: 2.5,
  });
  // Rooftop Senpais
  const senpai = createNpcRig(kit, rooftop, 'senpai', {
    shirt: 0x455360,
    pants: 0x232931,
    skin: 0xe3ba9a,
    hair: 0x26262b,
    glasses: true,
  });
  senpai.root.position.set(2.3, 0, -4.15);
  senpai.root.rotation.y = Math.PI;
  spots.push({
    id: 'npc-senpai',
    label: '跟天台吹風前輩訴苦',
    scene: 'rooftop',
    x: 2.3,
    y: 1.45,
    z: -4.15,
    radius: 2.6,
    anchor: senpai.root,
    yOffset: 1.45,
  });
  const silentSenpai = createNpcRig(kit, rooftop, 'senpai', {
    shirt: 0x3b4844,
    pants: 0x1e2529,
    skin: 0xdcb494,
    hair: 0x3a2e25,
  });
  silentSenpai.root.position.set(-3.8, 0, -4.15);
  silentSenpai.root.rotation.y = Math.PI;
  paintSignCanvas(silentSenpai.bubbleCanvas, '前輩 B（已看淡紅綠）', '「只要不賣就不算賠……」', '#80becf');
  silentSenpai.bubbleMap.needsUpdate = true;

  // Return stairwell door
  kit.box(0, 1.35, 5.2, 1.5, 2.5, 0.25, iron, 0, 0, 0, rooftop);
  const backSign = kit.canvasOf(384, 96);
  paintSignCanvas(backSign, '← 返回 42F 交易大廳', '擦乾眼淚繼續努力', '#ffa069');
  kit.mesh(
    new THREE.PlaneGeometry(1.3, 0.32),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(backSign), side: THREE.DoubleSide })),
    0,
    2.25,
    5.05,
    rooftop,
  ).rotation.y = Math.PI;
  spots.push({
    id: 'floor-door',
    label: '推門返回 42F 交易大廳',
    scene: 'rooftop',
    x: 0,
    y: 1.35,
    z: 5.05,
    radius: 2.5,
  });

  // =========================================================================
  // 2B. TAIPEI XINYI STREET & NIGHT MARKET SCENE (Holiday Outing!)
  // =========================================================================
  const taipei = groups.taipei;
  const taipeiSkyF = kit.mesh(new THREE.PlaneGeometry(128, 36, 20, 4), kit.skyWallMat, 0, 10.0, -72, taipei);
  taipeiSkyF.rotation.y = 0;
  const taipeiSkyL = kit.mesh(new THREE.PlaneGeometry(130, 36, 20, 4), kit.skyWallMat, -48, 10.0, -16, taipei);
  taipeiSkyL.rotation.y = Math.PI / 2;
  const taipeiSkyR = kit.mesh(new THREE.PlaneGeometry(130, 36, 20, 4), kit.skyWallMat, 48, 10.0, -16, taipei);
  taipeiSkyR.rotation.y = -Math.PI / 2;

  // Extended 52m night market street base (Z: -40 .. +12, center Z = -14)
  kit.box(0, -0.14, -14, 38, 0.24, 58, kit.material(0x23282e, 0.96), 0, 0, 0, taipei);
  kit.box(0, 0.01, -14, 7.0, 0.04, 52, kit.material(0x30353c, 0.94), 0, 0, 0, taipei);
  // Subtle emerald YouBike lane carpet down the center + dashed yellow center line
  kit.box(0, 0.032, -14, 2.2, 0.008, 48, kit.material(0x1f493b, 0.9), 0, 0, 0, taipei);
  const yellowLine = kit.unlit(0xe7be5b);
  for (let lz = -36; lz <= 8.5; lz += 2.0) {
    kit.box(0, 0.038, lz, 0.11, 0.008, 0.95, yellowLine, 0, 0, 0, taipei);
  }
  // Crosswalks near south and north archways
  for (const cz of [3.2, -34.5]) {
    for (let cx = -2.7; cx <= 2.7; cx += 0.9) {
      kit.box(cx, 0.039, cz, 0.42, 0.008, 1.35, warmWhite, 0, 0, 0, taipei);
    }
  }
  const sidewalkMat = kit.material(0x5b554e, 0.9);
  const curbMat = kit.material(0x78726a, 0.85);
  kit.box(-5.65, 0.04, -14, 4.3, 0.1, 52, sidewalkMat, 0, 0, 0, taipei);
  kit.box(5.65, 0.04, -14, 4.3, 0.1, 52, sidewalkMat, 0, 0, 0, taipei);
  kit.box(-3.55, 0.055, -14, 0.16, 0.11, 52, curbMat, 0, 0, 0, taipei);
  kit.box(3.55, 0.055, -14, 0.16, 0.11, 52, curbMat, 0, 0, 0, taipei);

  // Taiwanese arcade building facades & cantilevered eaves along both sides
  kit.box(-7.65, 2.4, -14, 0.45, 4.8, 52, darkWall, 0, 0, 0, taipei);
  kit.box(7.65, 2.4, -14, 0.45, 4.8, 52, darkWall, 0, 0, 0, taipei);
  kit.box(-6.05, 3.85, -14, 3.2, 0.18, 52, concrete, 0, 0, 0, taipei);
  kit.box(6.05, 3.85, -14, 3.2, 0.18, 52, concrete, 0, 0, 0, taipei);

  // Iconic 3D Distant Taipei 101 Landmark towering beyond the north plaza (1.8, 0, -58)
  const t101Mat = kit.material(0x385f70, 0.42, 0.38);
  const t101Trim = kit.unlit(0x88e0cb);
  kit.box(1.8, 3.0, -58, 5.2, 6.0, 5.2, t101Mat, 0, 0, 0, taipei);
  for (let tier = 0; tier < 8; tier++) {
    const ty = 7.1 + tier * 2.55;
    const w = 4.4 - tier * 0.08;
    kit.box(1.8, ty, -58, w, 2.3, w, t101Mat, 0, 0, 0, taipei);
    kit.box(1.8, ty + 1.12, -58, w + 0.22, 0.12, w + 0.22, t101Trim, 0, 0, 0, taipei);
  }
  kit.box(1.8, 27.6, -58, 2.2, 1.8, 2.2, t101Mat, 0, 0, 0, taipei);
  kit.rod(1.8, 28.5, -58, 1.8, 34.2, -58, 0.18, paleIron, taipei);
  kit.box(1.8, 34.4, -58, 0.36, 0.36, 0.36, kit.unlit(0xff5b57), 0, 0, 0, taipei);
  kit.box(-14.5, 9.5, -52, 6.4, 19, 5.2, kit.material(0x2a3b4e, 0.55), 0, 0, 0, taipei);
  kit.box(15.2, 8.2, -50, 5.6, 16.4, 4.8, kit.material(0x314054, 0.55), 0, 0, 0, taipei);
  kit.box(-22.5, 6.8, -46, 4.8, 13.6, 4.6, kit.material(0x233242, 0.6), 0, 0, 0, taipei);
  kit.box(22.8, 7.4, -47, 5.0, 14.8, 4.8, kit.material(0x253546, 0.6), 0, 0, 0, taipei);

  // Night Market South & North Ceremonial Archways (牌樓)
  const archRedMat = kit.material(0xa82622, 0.55);
  const archGoldMat = kit.material(0xdcb04c, 0.35, 0.45);
  const archRoofMat = kit.material(0x1f3644, 0.65);
  const buildArchway = (az: number, title: string, sub: string, accent: string) => {
    for (const ax of [-3.72, 3.72]) {
      kit.box(ax, 2.45, az, 0.44, 4.9, 0.44, archRedMat, 0, 0, 0, taipei);
      kit.box(ax, 0.25, az, 0.60, 0.5, 0.60, concrete, 0, 0, 0, taipei);
      kit.box(ax, 4.45, az, 0.56, 0.18, 0.56, archGoldMat, 0, 0, 0, taipei);
    }
    kit.box(0, 4.45, az, 8.3, 0.95, 0.52, archRedMat, 0, 0, 0, taipei);
    kit.box(0, 5.08, az, 9.2, 0.34, 0.95, archRoofMat, 0, 0, 0, taipei);
    kit.box(0, 5.36, az, 7.8, 0.24, 0.72, archGoldMat, 0, 0, 0, taipei);
    const signCanvas = kit.canvasOf(720, 144);
    paintSignCanvas(signCanvas, title, sub, accent, '#2a0e10');
    const signMat = kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(signCanvas), side: THREE.DoubleSide }));
    kit.mesh(new THREE.PlaneGeometry(6.4, 1.1), signMat, 0, 4.46, az + 0.28, taipei);
    const backSign = kit.mesh(new THREE.PlaneGeometry(6.4, 1.1), signMat, 0, 4.46, az - 0.28, taipei);
    backSign.rotation.y = Math.PI;
  };
  buildArchway(1.8, '🏮 華西街・信義觀光夜市', 'HUAXI XINYI NIGHT MARKET · 台灣小吃・夜市遊戲・YouBike', '#ffd56b');
  buildArchway(-33.5, '🏮 信義夜市北口・101 景觀道', '騎乘 YouBike 2.0 迎風賞台北 101 夜景', '#73d6aa');

  // Overhead Canopy of Glowing Red & Gold Lanterns along the entire market
  const lanternRed = kit.unlit(0xff4b3e);
  const lanternGold = kit.unlit(0xffc247);
  const lanternCord = kit.material(0x1e2024, 0.9);
  for (let lz = 0.0; lz >= -32.0; lz -= 4.0) {
    kit.rod(-4.1, 4.55, lz, 4.1, 4.55, lz, 0.015, lanternCord, taipei);
    const xs = [-2.8, -1.4, 0, 1.4, 2.8];
    xs.forEach((lx, idx) => {
      const mat = idx % 2 === 0 ? lanternRed : lanternGold;
      const ly = 4.38 - Math.abs(lx) * 0.02;
      kit.mesh(new THREE.SphereGeometry(0.19, 10, 8), mat, lx, ly, lz, taipei);
      kit.box(lx, ly - 0.22, lz, 0.05, 0.14, 0.05, archGoldMat, 0, 0, 0, taipei);
    });
  }

  // Protruding Taiwanese vertical neon side signs
  const neonSideDefs: Array<{ x: number; z: number; title: string; accent: string; bg: string }> = [
    { x: -4.15, z: -2.2, title: '🧋 手搖珍奶', accent: '#73d6aa', bg: '#102822' },
    { x: -4.15, z: -7.2, title: '🐔 脆皮雞排', accent: '#ffa069', bg: '#2b1413' },
    { x: -4.15, z: -12.6, title: '🧄 深坑臭豆腐', accent: '#ffd56b', bg: '#271e0f' },
    { x: -4.15, z: -18.2, title: '🦪 古早蚵仔煎', accent: '#ff8a6b', bg: '#281313' },
    { x: -4.15, z: -23.8, title: '🔥 窯烤胡椒餅', accent: '#ff7043', bg: '#2d150c' },
    { x: -4.15, z: -29.4, title: '🎈 射氣球神槍', accent: '#ff85d0', bg: '#221029' },
    { x: 4.15, z: -8.6, title: '🕹️ 保夾娃娃屋', accent: '#62d7ff', bg: '#101d2b' },
    { x: 4.15, z: -14.2, title: '🧇 爆漿雞蛋糕', accent: '#ffe169', bg: '#2b220d' },
    { x: 4.15, z: -20.0, title: '🎯 夜市套圈圈', accent: '#9eff8a', bg: '#112615' },
  ];
  for (const ns of neonSideDefs) {
    const c = kit.canvasOf(256, 72);
    paintSignCanvas(c, ns.title, '', ns.accent, ns.bg);
    const m = kit.mesh(
      new THREE.PlaneGeometry(1.15, 0.34),
      kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(c), side: THREE.DoubleSide })),
      ns.x,
      3.35,
      ns.z,
      taipei,
    );
    m.rotation.y = ns.x < 0 ? Math.PI / 2 : -Math.PI / 2;
  }

  // Warm ambient night market street lights
  for (const pz of [4.5, -5.0, -14.5, -23.5, -32.0]) {
    const streetLight = new THREE.PointLight(0xffb86c, 2.6, 13.5, 1.45);
    streetLight.position.set(0, 4.0, pz);
    taipei.add(streetLight);
  }

  // Helper to build standard Taiwanese night market stalls + vendor NPC
  const nightMarketVendors: StallVendorRig[] = [];
  const nightMarketSteam: THREE.Mesh[] = [];
  const steamMat = kit.keep(new THREE.MeshBasicMaterial({ color: 0xf4f6f8, transparent: true, opacity: 0.45 }));

  const addVendor = (
    vx: number,
    vz: number,
    facingRight: boolean,
    style: StallVendorRig['style'],
    shirt: number,
    apron = true,
  ) => {
    const rig = createNpcRig(kit, taipei, 'auntie', {
      shirt,
      pants: 0x252b32,
      skin: 0xe6be9e,
      hair: 0x232024,
      apron,
    });
    rig.root.position.set(vx, 0.09, vz);
    rig.root.rotation.y = facingRight ? Math.PI / 2 : -Math.PI / 2;
    rig.bubbleMesh.visible = false;
    nightMarketVendors.push({ rig, phase: Math.abs(vz) * 0.7, style });
  };

  const buildStallShell = (
    sx: number,
    sz: number,
    facingRight: boolean,
    bodyColor: number,
    canopyColor: number,
    title: string,
    sub: string,
    accent: string,
    bg: string,
  ) => {
    const dir = facingRight ? 1 : -1;
    // Counter base & wooden top
    kit.box(sx, 0.54, sz, 1.25, 0.96, 2.6, kit.material(bodyColor, 0.7), 0, 0, 0, taipei);
    kit.box(sx + dir * 0.05, 1.06, sz, 1.42, 0.09, 2.75, walnut, 0, 0, 0, taipei);
    // Support poles + striped canopy awning
    for (const dz of [-1.22, 1.22]) {
      kit.rod(sx + dir * 0.56, 1.06, sz + dz, sx + dir * 0.56, 2.95, sz + dz, 0.032, paleIron, taipei);
    }
    kit.box(sx + dir * 0.15, 2.98, sz, 1.95, 0.14, 2.9, kit.material(canopyColor, 0.75), 0, 0, dir * -0.14, taipei);
    // Bright backlit stall menu sign
    const signCanvas = kit.canvasOf(480, 128);
    paintSignCanvas(signCanvas, title, sub, accent, bg);
    const signMesh = kit.mesh(
      new THREE.PlaneGeometry(2.15, 0.54),
      kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(signCanvas), side: THREE.DoubleSide })),
      sx + dir * 0.62,
      2.48,
      sz,
      taipei,
    );
    signMesh.rotation.y = facingRight ? Math.PI / 2 : -Math.PI / 2;
  };

  // =========================================================================
  // WEST SIDE STALLS (X ≈ -4.85, facing +X)
  // =========================================================================

  // 1. Boba Tea Stand (Z = -2.2)
  buildStallShell(-4.85, -2.2, true, 0x2f6853, 0x224e3d, '🧋 正宗台灣手搖飲', '全糖珍奶＋大冰奶 NT$60', '#73d6aa', '#132820');
  kit.mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.24, 12), kit.material(0xf0cb92, 0.4), -4.4, 1.22, -2.55, taipei);
  kit.mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.24, 12), kit.material(0xf0cb92, 0.4), -4.4, 1.22, -1.9, taipei);
  kit.box(-4.45, 1.24, -1.45, 0.28, 0.34, 0.28, paleIron, 0, 0, 0, taipei); // Sealing machine
  addVendor(-5.65, -2.2, true, 'shake', 0x3b7a62);
  spots.push({
    id: 'boba',
    label: '🧋 買全糖珍奶大冰奶（NT$60）',
    scene: 'taipei',
    x: -4.0,
    y: 1.25,
    z: -2.2,
    radius: 2.9,
  });

  // 2. Crispy Fried Chicken Stall (Z = -7.2)
  buildStallShell(-4.85, -7.2, true, 0x8f332c, 0xb54434, '🐔 豪大脆皮雞排攤', '比臉大雞排 NT$85 · 要切小辣', '#ffa069', '#2b1413');
  kit.box(-4.45, 1.18, -7.2, 0.48, 0.12, 1.15, kit.material(0x9ea7ad, 0.35, 0.6), 0, 0, 0, taipei); // Frying tray
  kit.box(-4.45, 1.26, -6.9, 0.22, 0.08, 0.30, kit.material(0xd6893a, 0.7), 0, 0, 0, taipei); // Crispy chicken piece
  kit.box(-4.45, 1.26, -7.4, 0.22, 0.08, 0.30, kit.material(0xcf7c30, 0.7), 0, 0, 0, taipei);
  addVendor(-5.65, -7.2, true, 'cook', 0xc96038);
  spots.push({
    id: 'chicken',
    label: '🐔 買比臉大脆皮雞排（NT$85）',
    scene: 'taipei',
    x: -4.0,
    y: 1.25,
    z: -7.2,
    radius: 2.9,
  });

  // 3. Deep-Fried Stinky Tofu (Z = -12.6)
  buildStallShell(-4.85, -12.6, true, 0x705130, 0xa86f28, '🧄 阿伯深坑脆皮臭豆腐', '泡菜加滿蒜泥加爆 NT$70', '#ffd56b', '#271e0f');
  kit.mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.16, 14), kit.material(0x40464d, 0.4, 0.6), -4.45, 1.16, -12.3, taipei); // Oil vat
  for (const tz of [-12.95, -12.7]) {
    kit.box(-4.45, 1.18, tz, 0.18, 0.12, 0.18, kit.material(0xe6b55a, 0.75), 0, 0, 0, taipei);
  }
  for (let i = 0; i < 3; i++) {
    const s = kit.mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), steamMat, -4.45, 1.38 + i * 0.25, -12.3, taipei);
    nightMarketSteam.push(s);
  }
  addVendor(-5.65, -12.6, true, 'cook', 0x627382);
  spots.push({
    id: 'stinky-tofu',
    label: '🧄 買深坑酥脆臭豆腐（NT$70）',
    scene: 'taipei',
    x: -4.0,
    y: 1.25,
    z: -12.6,
    radius: 2.9,
  });

  // 4. Oyster Omelet (Z = -18.2)
  buildStallShell(-4.85, -18.2, true, 0x8a3e38, 0xc7543c, '🦪 艋舺古早味蚵仔煎', '東石鮮蚵＋秘製甜辣醬 NT$80', '#ff9b7d', '#281313');
  kit.mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 18), kit.material(0x282c32, 0.45, 0.55), -4.45, 1.14, -18.2, taipei); // Flat griddle
  kit.mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12), kit.material(0xf0c954, 0.6), -4.45, 1.19, -18.1, taipei);
  for (let i = 0; i < 2; i++) {
    const s = kit.mesh(new THREE.BoxGeometry(0.20, 0.20, 0.20), steamMat, -4.45, 1.38 + i * 0.28, -18.2, taipei);
    nightMarketSteam.push(s);
  }
  addVendor(-5.65, -18.2, true, 'cook', 0xb84740);
  spots.push({
    id: 'oyster-omelet',
    label: '🦪 買古早味蚵仔煎（NT$80）',
    scene: 'taipei',
    x: -4.0,
    y: 1.25,
    z: -18.2,
    radius: 2.9,
  });

  // 5. Raohe Pepper Bun (Z = -23.8)
  buildStallShell(-4.85, -23.8, true, 0x5c4234, 0x993e24, '🔥 饒河窯烤胡椒餅', '三星蔥爆汁炭烤出爐 NT$65', '#ff9352', '#2d150c');
  kit.mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.72, 14), kit.material(0x4b423c, 0.85), -4.45, 1.44, -23.4, taipei); // Clay barrel oven
  kit.mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 12), kit.unlit(0xff5e28), -4.45, 1.80, -23.4, taipei); // Glowing embers
  for (const bz of [-24.1, -24.3]) {
    kit.mesh(new THREE.SphereGeometry(0.11, 10, 8), kit.material(0xd69f54, 0.7), -4.4, 1.18, bz, taipei);
  }
  for (let i = 0; i < 2; i++) {
    const s = kit.mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), steamMat, -4.45, 1.95 + i * 0.26, -23.4, taipei);
    nightMarketSteam.push(s);
  }
  addVendor(-5.65, -23.8, true, 'wave', 0x454f59);
  spots.push({
    id: 'pepper-bun',
    label: '🔥 買現烤饒河胡椒餅（NT$65）',
    scene: 'taipei',
    x: -4.0,
    y: 1.25,
    z: -23.8,
    radius: 2.9,
  });

  // 6. Balloon Darts Game Stall (Z = -29.4)
  buildStallShell(-4.85, -29.4, true, 0x56326b, 0xc9428c, '🎈 夜市射氣球神槍手', '一局 NT$50 · 射中紅心送獎金！', '#ff85d0', '#221029');
  kit.box(-5.35, 1.82, -29.4, 0.12, 1.45, 2.35, kit.material(0x1f192b, 0.8), 0, 0, 0, taipei); // Backboard
  const balloonColors = [0xff5555, 0xffd54f, 0x5ad2ff, 0x7be882, 0xff7ad9];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const bColor = balloonColors[(row + col) % balloonColors.length]!;
      kit.mesh(new THREE.SphereGeometry(0.11, 8, 8), kit.unlit(bColor), -5.24, 1.35 + row * 0.40, -30.2 + col * 0.40, taipei);
    }
  }
  addVendor(-5.65, -28.2, true, 'wave', 0x9b4d8e, false);
  spots.push({
    id: 'balloon-darts',
    label: '🎈 玩夜市射氣球（NT$50 / 局）',
    scene: 'taipei',
    x: -4.0,
    y: 1.25,
    z: -29.4,
    radius: 2.9,
  });

  // =========================================================================
  // EAST SIDE STALLS & CONVENIENCE STORE & YOUBIKE DOCKS (X ≈ +4.85, facing -X)
  // =========================================================================

  // 1. FamilyMart Convenience Store & Crying Prison Chiikawa (Z = -2.8)
  const fmGreen = kit.unlit(0x00a650);
  const fmBlue = kit.unlit(0x0089d0);
  const fmWhite = kit.unlit(0xf4f7f5);
  const fmInterior = kit.unlit(0xeef6f2);
  const fmGlassMat = kit.keep(
    new THREE.MeshBasicMaterial({
      color: 0xbfe7f5,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
    }),
  );

  kit.box(6.48, 1.45, -2.8, 0.14, 2.75, 2.6, fmInterior, 0, 0, 0, taipei);
  kit.box(5.65, 2.75, -2.8, 1.7, 0.12, 2.6, fmInterior, 0, 0, 0, taipei);
  kit.box(5.65, 1.45, -4.08, 1.7, 2.75, 0.12, kit.material(0xe6ece9, 0.7), 0, 0, 0, taipei);
  kit.box(5.65, 1.45, -1.52, 1.7, 2.75, 0.12, kit.material(0xe6ece9, 0.7), 0, 0, 0, taipei);
  kit.box(4.84, 1.32, -1.60, 0.14, 2.48, 0.16, paleIron, 0, 0, 0, taipei);
  kit.box(4.84, 1.32, -4.00, 0.14, 2.48, 0.16, paleIron, 0, 0, 0, taipei);

  kit.box(4.80, 3.22, -2.8, 0.18, 0.18, 2.62, fmGreen, 0, 0, 0, taipei);
  kit.box(4.80, 2.98, -2.8, 0.18, 0.30, 2.62, fmWhite, 0, 0, 0, taipei);
  kit.box(4.80, 2.75, -2.8, 0.18, 0.16, 2.62, fmBlue, 0, 0, 0, taipei);

  const fmSignCanvas = kit.canvasOf(512, 128);
  paintSignCanvas(
    fmSignCanvas,
    '🏪 FamilyMart 全家便利商店',
    '友善食光 7 折 NT$55 · 吉伊卡哇也在搶',
    '#00a650',
    '#0d2336',
  );
  const fmSignMesh = kit.mesh(
    new THREE.PlaneGeometry(2.35, 0.56),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(fmSignCanvas), side: THREE.DoubleSide })),
    4.69,
    2.99,
    -2.8,
    taipei,
  );
  fmSignMesh.rotation.y = -Math.PI / 2;

  kit.mesh(new THREE.PlaneGeometry(2.26, 2.42), fmGlassMat, 4.83, 1.32, -2.8, taipei).rotation.y = -Math.PI / 2;
  kit.box(4.81, 1.32, -2.35, 0.06, 2.42, 0.06, paleIron, 0, 0, 0, taipei);
  kit.box(4.81, 1.32, -3.25, 0.06, 2.42, 0.06, paleIron, 0, 0, 0, taipei);
  kit.box(4.80, 1.04, -2.8, 0.04, 0.05, 2.24, fmGreen, 0, 0, 0, taipei);
  kit.box(4.80, 0.96, -2.8, 0.04, 0.05, 2.24, fmBlue, 0, 0, 0, taipei);

  kit.box(6.24, 1.25, -3.18, 0.34, 2.15, 1.35, kit.material(0xc7dce8, 0.35), 0, 0, 0, taipei);
  kit.box(6.06, 1.72, -3.18, 0.05, 0.24, 1.15, kit.unlit(0xf5d649), 0, 0, 0, taipei);
  kit.box(6.06, 1.50, -3.18, 0.05, 0.18, 1.15, kit.unlit(0x3baee0), 0, 0, 0, taipei);
  kit.box(5.65, 0.56, -2.05, 0.55, 0.92, 0.88, kit.material(0xdce5e2, 0.5), 0, 0, 0, taipei);
  kit.mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 14), kit.material(0xd87a38, 0.35, 0.4), 5.62, 1.14, -1.95, taipei);

  const fmStoreLight = new THREE.PointLight(0xfff4e0, 2.8, 7.5, 1.5);
  fmStoreLight.position.set(3.65, 2.45, -2.8);
  taipei.add(fmStoreLight);

  const taipeiChiikawa = new THREE.Group();
  taipeiChiikawa.position.set(4.15, 0.09, -2.8);
  taipeiChiikawa.rotation.y = -0.85;
  taipei.add(taipeiChiikawa);

  if (typeof window !== 'undefined') {
    const loader = new GLTFLoader();
    loader.load(
      './chiikawa_prison.glb',
      gltf => {
        const model = gltf.scene;
        model.scale.setScalar(0.78);
        model.traverse(node => {
          if ((node as THREE.Mesh).isMesh) {
            const m = node as THREE.Mesh;
            if (m.geometry) kit.keep(m.geometry);
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const mat of mats) {
              if (!mat) continue;
              kit.keep(mat);
              const std = mat as THREE.MeshStandardMaterial;
              if (std.map) {
                std.map.colorSpace = THREE.SRGBColorSpace;
                kit.keep(std.map);
              }
            }
          }
        });
        taipeiChiikawa.add(model);
      },
      undefined,
      err => {
        console.warn('Failed to load ./chiikawa_prison.glb', err);
      },
    );
  }

  spots.push({
    id: 'familymart',
    label: '🏪 跟吉伊卡哇搶「友善食光」7折（NT$55）',
    scene: 'taipei',
    x: 4.0,
    y: 0.95,
    z: -2.8,
    radius: 2.9,
  });

  // 2. Neon Claw Machine Arcade (Z = -8.6)
  for (const cz of [-9.6, -8.6, -7.6]) {
    kit.box(5.15, 0.52, cz, 0.95, 1.04, 0.88, kit.material(0xd2558d, 0.45), 0, 0, 0, taipei);
    kit.box(5.15, 1.98, cz, 0.95, 0.34, 0.88, kit.material(0x49c2df, 0.4), 0, 0, 0, taipei);
    kit.box(5.55, 1.42, cz, 0.14, 0.84, 0.86, shell, 0, 0, 0, taipei);
    kit.box(4.72, 1.42, cz, 0.08, 0.84, 0.08, paleIron, 0, 0, 0, taipei);
  }
  kit.mesh(new THREE.SphereGeometry(0.16, 10, 8), brass, 5.12, 1.18, -9.6, taipei);
  kit.box(5.12, 1.18, -7.6, 0.22, 0.28, 0.22, kit.material(0x2f874f, 0.6), 0, 0, 0, taipei);
  const clawHead = new THREE.Group();
  clawHead.position.set(5.12, 1.72, -8.6);
  taipei.add(clawHead);
  kit.rod(0, 0.15, 0, 0, -0.22, 0, 0.015, paleIron, clawHead);
  kit.box(0, -0.24, 0, 0.16, 0.06, 0.16, brass, 0, 0, 0, clawHead);
  const clawSign = kit.canvasOf(480, 128);
  paintSignCanvas(clawSign, '🕹️ 10元保夾娃娃屋', '投 NT$10 夾金牛或綠乖乖', '#ff85d0', '#1d1024');
  const clawSignMesh = kit.mesh(
    new THREE.PlaneGeometry(2.15, 0.52),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(clawSign), side: THREE.DoubleSide })),
    4.55,
    2.55,
    -8.6,
    taipei,
  );
  clawSignMesh.rotation.y = -Math.PI / 2;
  spots.push({
    id: 'claw',
    label: '🕹️ 投十塊玩霓虹保夾娃娃機（NT$10）',
    scene: 'taipei',
    x: 4.1,
    y: 1.25,
    z: -8.6,
    radius: 2.9,
  });

  // 3. Crispy Egg Waffle / Bubble Waffle Stand (Z = -14.2)
  buildStallShell(4.85, -14.2, false, 0xd49635, 0xebc14b, '🧇 脆皮爆漿雞蛋糕', '現烤起司奶油卡士達 NT$60', '#ffe169', '#2b220d');
  kit.box(4.45, 1.14, -14.2, 0.42, 0.10, 0.86, kit.material(0x2b3035, 0.4, 0.6), 0, 0, 0, taipei);
  for (const wz of [-14.45, -14.2, -13.95]) {
    kit.mesh(new THREE.SphereGeometry(0.08, 8, 6), kit.material(0xf0b84b, 0.7), 4.45, 1.22, wz, taipei);
  }
  addVendor(5.65, -14.2, false, 'wave', 0xe8a848);
  spots.push({
    id: 'bubble-waffle',
    label: '🧇 買現烤爆漿雞蛋糕（NT$60）',
    scene: 'taipei',
    x: 4.0,
    y: 1.25,
    z: -14.2,
    radius: 2.9,
  });

  // 4. Ring Toss Stall (Z = -20.0)
  buildStallShell(4.85, -20.0, false, 0x2f7559, 0x3da873, '🎯 古早味夜市套圈圈', '一桶 NT$50 · 套中金牛賺現金！', '#9eff8a', '#112615');
  for (let tier = 0; tier < 3; tier++) {
    kit.box(5.15 + tier * 0.25, 1.15 + tier * 0.22, -20.0, 0.24, 0.20, 1.9, kit.material(0x4b5c6b, 0.75), 0, 0, 0, taipei);
    for (let j = -2; j <= 2; j++) {
      const prizeMat = j === 0 && tier === 2 ? brass : kit.material(j % 2 === 0 ? 0xff7069 : 0x5ad2ff, 0.5);
      kit.mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.20, 8), prizeMat, 5.15 + tier * 0.25, 1.35 + tier * 0.22, -20.0 + j * 0.36, taipei);
    }
  }
  addVendor(5.65, -18.8, false, 'wave', 0x3b8c64, false);
  spots.push({
    id: 'ring-toss',
    label: '🎯 玩古早味套圈圈（NT$50 / 桶）',
    scene: 'taipei',
    x: 4.0,
    y: 1.25,
    z: -20.0,
    radius: 2.9,
  });

  // 5. Outdoor Plastic Tables & Red Stools Seating Area (Z = -25.8)
  for (const tz of [-24.8, -26.8]) {
    kit.mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 14), kit.material(0xe8ecee, 0.6), 4.75, 0.74, tz, taipei);
    kit.rod(4.75, 0.08, tz, 4.75, 0.72, tz, 0.035, paleIron, taipei);
    for (const szOff of [-0.58, 0.58]) {
      kit.box(4.75, 0.28, tz + szOff, 0.30, 0.38, 0.30, kit.material(0xc9362e, 0.65), 0, 0, 0, taipei);
    }
  }

  // =========================================================================
  // SOUTH & NORTH PLAZA: SCOOTERS, YOUBIKE 2.0 STATIONS & PARKED BIKE
  // =========================================================================

  // West South Plaza: Parked Taiwan Scooters (-4.8, 0, 5.6)
  for (const sz of [5.0, 6.2]) {
    kit.box(-4.8, 0.48, sz, 1.25, 0.42, 0.46, kit.material(sz < 5.6 ? 0x2d69a8 : 0xd85349, 0.45), 0.1, 0, 0, taipei);
    kit.box(-4.35, 0.85, sz, 0.16, 0.5, 0.36, shell, 0.1, 0, 0, taipei);
    kit.box(-4.28, 1.0, sz, 0.1, 0.14, 0.14, warmWhite, 0.1, 0, 0, taipei);
  }
  const scooterSign = kit.canvasOf(440, 112);
  paintSignCanvas(scooterSign, '🛵 台灣機車停靠區', '雙載買宵夜・按喇叭催落！', '#f5cf66', '#211d11');
  const scSignMesh = kit.mesh(
    new THREE.PlaneGeometry(1.65, 0.42),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(scooterSign), side: THREE.DoubleSide })),
    -4.15,
    2.1,
    5.6,
    taipei,
  );
  scSignMesh.rotation.y = Math.PI / 2;
  spots.push({
    id: 'scooter',
    label: '🛵 按台灣機車喇叭（免費催落！）',
    scene: 'taipei',
    x: -4.0,
    y: 1.0,
    z: 5.6,
    radius: 2.9,
  });

  // YouBike 2.0 Station Builder + 3D Bikes
  const dockedBikes: THREE.Group[] = [];
  const buildYouBikeStation = (baseX: number, zs: number[], signZ: number, title: string) => {
    kit.box(baseX + 0.15, 0.08, (zs[0]! + zs[zs.length - 1]!) / 2, 1.6, 0.05, zs.length * 1.15 + 0.6, kit.material(0x283238, 0.85), 0, 0, 0, taipei);
    for (const bz of zs) {
      // White solar YouBike 2.0 dock pillar
      kit.box(baseX + 0.52, 0.62, bz, 0.16, 1.12, 0.16, kit.material(0xf0f2ee, 0.5), 0, 0, 0, taipei);
      kit.box(baseX + 0.52, 1.20, bz, 0.24, 0.05, 0.22, kit.material(0x1f354d, 0.4), 0, 0, 0, taipei);
      kit.box(baseX + 0.43, 0.92, bz, 0.04, 0.14, 0.10, kit.unlit(0xf6c91c), 0, 0, 0, taipei);
      const bike = buildYouBikeMesh(kit, taipei);
      bike.position.set(baseX - 0.12, 0.09, bz);
      bike.rotation.y = Math.PI / 2; // Facing west (-X) toward the street
      dockedBikes.push(bike);
    }
    const ybSign = kit.canvasOf(480, 120);
    paintSignCanvas(ybSign, title, '按 E 租借 / 歸還 YouBike 2.0（NT$10）', '#f6c91c', '#181a14');
    const ybSignMesh = kit.mesh(
      new THREE.PlaneGeometry(1.95, 0.48),
      kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(ybSign), side: THREE.DoubleSide })),
      baseX - 0.35,
      2.15,
      signZ,
      taipei,
    );
    ybSignMesh.rotation.y = -Math.PI / 2;
    spots.push({
      id: 'ubike-dock',
      label: '🚲 租借 / 歸還 YouBike 2.0（NT$10）',
      scene: 'taipei',
      x: baseX - 0.5,
      y: 1.05,
      z: signZ,
      radius: 3.1,
    });
  };
  buildYouBikeStation(4.85, [4.6, 5.75, 6.9], 5.75, '🚲 YouBike 2.0 信義夜市南站');
  buildYouBikeStation(4.85, [-30.6, -31.8], -31.2, '🚲 YouBike 2.0 夜市北口站');

  // Dynamic parked player YouBike (hidden until player dismounts on the street)
  const parkedPlayerBike = buildYouBikeMesh(kit, taipei);
  parkedPlayerBike.position.set(1.6, 0.03, 5.5);
  parkedPlayerBike.visible = false;
  spots.push({
    id: 'ubike-parked',
    label: '🚲 騎上你停在路邊的 YouBike 2.0',
    scene: 'taipei',
    x: 1.6,
    y: 0.9,
    z: 5.5,
    radius: 2.8,
    anchor: parkedPlayerBike,
    yOffset: 0.9,
  });

  // =========================================================================
  // TAIPEI HOLIDAY STREET CORE NPCs (Auntie & Ah-Zhe) + 16 ANIMATED TOURISTS
  // =========================================================================
  const taipeiAuntie = createNpcRig(kit, taipei, 'auntie', {
    shirt: 0xb97a82,
    pants: 0x2c343d,
    skin: 0xe3b897,
    hair: 0x453e3d,
    apron: true,
  });
  taipeiAuntie.root.position.set(3.25, 0.05, -25.8);
  taipeiAuntie.root.rotation.y = -0.9;
  spots.push({
    id: 'npc-auntie',
    label: '跟放假收租逛夜市的掃地阿姨打招呼',
    scene: 'taipei',
    x: 3.25,
    y: 1.45,
    z: -25.8,
    radius: 2.8,
    anchor: taipeiAuntie.root,
    yOffset: 1.45,
  });

  const taipeiAhzhe = createNpcRig(kit, taipei, 'ahzhe', {
    shirt: 0x5c7260,
    pants: 0x2c3438,
    skin: 0xebc6a8,
    hair: 0x222024,
  });
  taipeiAhzhe.root.position.set(3.1, 0.05, -8.6);
  taipeiAhzhe.root.rotation.y = -1.2;
  spots.push({
    id: 'npc-ahzhe',
    label: '看阿哲被保夾娃娃機收割',
    scene: 'taipei',
    x: 3.1,
    y: 1.45,
    z: -8.6,
    radius: 2.8,
    anchor: taipeiAhzhe.root,
    yOffset: 1.45,
  });

  // 16 Night Market Tourists (10 walking pedestrians along side lanes + 6 browsing at stalls)
  const nightMarketTourists: NightMarketTouristRig[] = [];
  const touristSpecs: Array<{
    name: string;
    mode: 'walk' | 'browse';
    x: number;
    z: number;
    zMin: number;
    zMax: number;
    speed: number;
    dir: 1 | -1;
    ry?: number;
    shirt: number;
    pants: number;
    skin: number;
    hair: number;
    cap?: number;
    backpack?: number;
    longHair?: boolean;
    handProp?: 'boba' | 'phone' | 'skewer' | 'none';
    line: string;
    reactLine: string;
    chatSpot?: boolean;
  }> = [
    { name: '大學生小美', mode: 'walk', x: -2.45, z: 0.5, zMin: -31, zMax: 3, speed: 1.15, dir: -1, shirt: 0xe6839b, pants: 0x2a3b52, skin: 0xf0c9ab, hair: 0x2a1d19, longHair: true, handProp: 'boba', line: '珍奶好喝到飛起，待會還要去吃臭豆腐！', reactLine: '哇有 YouBike！小心騎喔～', chatSpot: true },
    { name: '夜市吃貨阿傑', mode: 'walk', x: -2.1, z: -9.5, zMin: -32, zMax: 2, speed: 1.05, dir: 1, shirt: 0x4573a8, pants: 0x24292e, skin: 0xe3b897, hair: 0x1c1c20, cap: 0xd9483b, handProp: 'skewer', line: '比臉大雞排配胡椒餅真的無敵！', reactLine: '借過借過，我雞排差點飛出去！' },
    { name: '觀光客 Yuki', mode: 'walk', x: 2.35, z: -4.2, zMin: -31, zMax: 3, speed: 0.95, dir: -1, shirt: 0xf0ebe1, pants: 0x3b4859, skin: 0xf4d2b8, hair: 0x2e211b, longHair: true, backpack: 0xbd534b, handProp: 'phone', line: '這裡的紅燈籠和台北 101 夜景好美喔！', reactLine: 'YouBike 鈴聲好可愛～叮鈴鈴！', chatSpot: true },
    { name: '工程師阿誠', mode: 'walk', x: 2.05, z: -15.5, zMin: -32, zMax: 2, speed: 1.25, dir: 1, shirt: 0x3e6e58, pants: 0x1f252b, skin: 0xe5bb99, hair: 0x1f1e22, backpack: 0x2d343b, handProp: 'none', line: '週六不用寫扣也不用看美股，爽逛夜市！', reactLine: '騎士借過～信義路風很大嗎？' },
    { name: '情侶檔小安', mode: 'walk', x: -2.55, z: -17.0, zMin: -32, zMax: 1, speed: 0.9, dir: 1, shirt: 0xd9a74a, pants: 0x2c343d, skin: 0xebc5a7, hair: 0x3a2b22, handProp: 'boba', line: '等一下去玩套圈圈跟射氣球好不好？', reactLine: '小心腳踏車過來囉！' },
    { name: '情侶檔雯雯', mode: 'walk', x: -2.15, z: -17.6, zMin: -32, zMax: 1, speed: 0.9, dir: 1, shirt: 0xa46bb8, pants: 0x252b34, skin: 0xf2ccb0, hair: 0x261d19, longHair: true, handProp: 'phone', line: '好啊！我想套那隻金色牛牛公仔！', reactLine: '哇～騎 YouBike 逛夜市好帥！' },
    { name: '攝影愛好者 Leo', mode: 'walk', x: 2.45, z: -22.5, zMin: -32, zMax: 2, speed: 1.0, dir: -1, shirt: 0x5c6670, pants: 0x2b2d30, skin: 0xdeb18d, hair: 0x1a1a1d, cap: 0x2b3642, backpack: 0x454f57, handProp: 'phone', line: '在這個角度拍燈籠跟 101 構圖超完美。', reactLine: '等等我拍一下你騎 YouBike 的帥照！' },
    { name: '高中生阿翔', mode: 'walk', x: -2.3, z: -26.5, zMin: -33, zMax: 0, speed: 1.32, dir: 1, shirt: 0x2e809e, pants: 0x1c2128, skin: 0xe6be9e, hair: 0x201e22, cap: 0xf6c91c, handProp: 'skewer', line: '剛在射氣球差一顆就全破，不甘心啦！', reactLine: '哇讓路讓路！帥哥騎 YouBike 衝好快！', chatSpot: true },
    { name: '美食博主莉莉', mode: 'walk', x: 2.15, z: -28.0, zMin: -33, zMax: 1, speed: 0.98, dir: 1, shirt: 0xe06955, pants: 0x29323d, skin: 0xf1cbb0, hair: 0x42291e, longHair: true, handProp: 'phone', line: '哈囉大家好，今天開箱華西街信義夜市十大美食！', reactLine: '鏡頭帶到一位騎 YouBike 的神秘操盤手！' },
    { name: '散步大叔老陳', mode: 'walk', x: -2.4, z: -5.2, zMin: -31, zMax: 3, speed: 0.82, dir: -1, shirt: 0x70685c, pants: 0x2c3035, skin: 0xddb08c, hair: 0x4f4e4c, handProp: 'none', line: '這條夜市越來越熱鬧了，香味整條街都是。', reactLine: '少年仔車騎慢一點喔哈哈～' },
    // 6 Stationary Stall Browsers
    { name: '排隊買珍奶妹', mode: 'browse', x: -3.28, z: -1.8, zMin: -1.8, zMax: -1.8, speed: 0, dir: 1, ry: -Math.PI / 2, shirt: 0x78c2ad, pants: 0x2f3b4a, skin: 0xf0c9ac, hair: 0x2c1f1a, longHair: true, handProp: 'phone', line: '老闆麻煩微糖微冰珍珠加滿謝謝！', reactLine: '哇背後有車鈴聲！' },
    { name: '雞排忠實粉', mode: 'browse', x: -3.28, z: -7.5, zMin: -7.5, zMax: -7.5, speed: 0, dir: 1, ry: -Math.PI / 2, shirt: 0xd97343, pants: 0x242a30, skin: 0xe2b695, hair: 0x1d1c20, cap: 0x3b4d63, handProp: 'boba', line: '剛起鍋的雞排千萬不要切，鎖住肉汁才內行！', reactLine: '騎車也聞得到雞排香吧！' },
    { name: '臭豆腐老饕', mode: 'browse', x: -3.28, z: -12.9, zMin: -12.9, zMax: -12.9, speed: 0, dir: 1, ry: -Math.PI / 2, shirt: 0x5c7a8c, pants: 0x282d33, skin: 0xdfb390, hair: 0x2a292b, handProp: 'skewer', line: '越臭越香啦！老闆台式泡菜再幫我多夾一點！', reactLine: '嘿～小心別撞到臭豆腐攤！', chatSpot: true },
    { name: '蚵仔煎食客', mode: 'browse', x: -3.28, z: -18.5, zMin: -18.5, zMax: -18.5, speed: 0, dir: 1, ry: -Math.PI / 2, shirt: 0x8f5b4a, pants: 0x2a3138, skin: 0xe8bfa0, hair: 0x232024, handProp: 'none', line: '看老闆煎蚵仔煎滋滋作響超療癒的！', reactLine: '叮鈴鈴～好熱鬧喔！' },
    { name: '套圈圈挑戰者', mode: 'browse', x: 3.28, z: -20.2, zMin: -20.2, zMax: -20.2, speed: 0, dir: 1, ry: Math.PI / 2, shirt: 0x45946b, pants: 0x242c33, skin: 0xeac2a2, hair: 0x211e22, cap: 0xe05545, handProp: 'none', line: '瞄準最上面那尊金牛…看我低拋旋轉！', reactLine: '不要嚇我害我手滑啦哈哈！' },
    { name: '雞蛋糕迷妹', mode: 'browse', x: 3.28, z: -14.0, zMin: -14.0, zMax: -14.0, speed: 0, dir: 1, ry: Math.PI / 2, shirt: 0xf2c94c, pants: 0x303742, skin: 0xf2cdb2, hair: 0x3b261d, longHair: true, handProp: 'boba', line: '熱騰騰的脆皮爆漿雞蛋糕外酥內軟超讚！', reactLine: 'YouBike 停這邊買一份雞蛋糕剛剛好！' },
  ];

  touristSpecs.forEach((spec, idx) => {
    const built = createTouristRig(kit, taipei, {
      shirt: spec.shirt,
      pants: spec.pants,
      skin: spec.skin,
      hair: spec.hair,
      cap: spec.cap,
      backpack: spec.backpack,
      longHair: spec.longHair,
      handProp: spec.handProp,
    });
    built.rig.root.position.set(spec.x, 0.02, spec.z);
    built.rig.root.rotation.y = spec.ry ?? (spec.dir > 0 ? 0 : Math.PI);
    const tourist: NightMarketTouristRig = {
      rig: built.rig,
      leftLeg: built.leftLeg,
      rightLeg: built.rightLeg,
      mode: spec.mode,
      laneX: spec.x,
      zMin: spec.zMin,
      zMax: spec.zMax,
      speed: spec.speed,
      dir: spec.dir,
      phase: idx * 0.85,
      name: spec.name,
      line: spec.line,
      reactUntil: 0,
      reactLine: spec.reactLine,
      lastBubbleText: '',
    };
    paintTouristBubble(tourist, spec.line);
    nightMarketTourists.push(tourist);
    if (spec.chatSpot) {
      spots.push({
        id: 'tourist-chat',
        label: `💬 跟${spec.name}聊逛夜市心得`,
        scene: 'taipei',
        x: spec.x,
        y: 1.4,
        z: spec.z,
        radius: 2.5,
        anchor: built.rig.root,
        yOffset: 1.4,
      });
    }
  });

  // Office Tower Lobby Return Elevator (0, 0, 9.4)
  kit.box(0, 1.5, 9.5, 2.6, 3.0, 0.3, iron, 0, 0, 0, taipei);
  kit.box(-0.5, 1.35, 9.33, 0.86, 2.5, 0.08, kit.material(0x88959d, 0.35, 0.6), 0, 0, 0, taipei);
  kit.box(0.5, 1.35, 9.33, 0.86, 2.5, 0.08, kit.material(0x88959d, 0.35, 0.6), 0, 0, 0, taipei);
  const taipeiBackSign = kit.canvasOf(460, 112);
  paintSignCanvas(taipeiBackSign, '🏢 華西街操盤手 台北總部', '按 E 搭電梯回 42F 交易大廳', '#ffa069');
  kit.mesh(
    new THREE.PlaneGeometry(1.95, 0.44),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(taipeiBackSign), side: THREE.DoubleSide })),
    0,
    2.55,
    9.26,
    taipei,
  ).rotation.y = Math.PI;
  spots.push({
    id: 'floor-door',
    label: '搭電梯回 42F 台北信義交易室',
    scene: 'taipei',
    x: 0,
    y: 1.4,
    z: 9.0,
    radius: 2.8,
  });

  // =========================================================================
  // 3. YACHT DECK SCENE (Profit Ending Celebration)
  // =========================================================================
  const yacht = groups.yacht;
  const oceanMat = kit.unlit(0x1f6b99);
  kit.box(0, -0.45, 0, 140, 0.1, 140, oceanMat, 0, 0, 0, yacht);
  const teak = kit.material(0xa47448, 0.65);
  const hullWhite = kit.material(0xf0f2f4, 0.4);
  kit.box(0, -0.05, -0.3, 7.6, 0.14, 9.2, teak, 0, 0, 0, yacht);
  kit.box(-3.8, 0.35, -0.3, 0.2, 0.8, 9.4, hullWhite, 0, 0, 0, yacht);
  kit.box(3.8, 0.35, -0.3, 0.2, 0.8, 9.4, hullWhite, 0, 0, 0, yacht);
  kit.box(0, 0.35, -4.9, 7.8, 0.8, 0.25, hullWhite, 0, 0, 0, yacht);
  kit.box(0, 1.02, -4.9, 7.6, 0.05, 0.05, paleIron, 0, 0, 0, yacht);
  // Loungers
  for (const lx of [-2.4, 2.4]) {
    kit.box(lx, 0.32, -0.8, 0.9, 0.2, 1.9, hullWhite, 0, 0, 0, yacht);
    kit.box(lx, 0.56, -1.55, 0.9, 0.42, 0.25, hullWhite, 0, -0.4, 0, yacht);
  }
  // Champagne table
  kit.mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 20), hullWhite, 0, 0.82, -1.8, yacht);
  kit.mesh(new THREE.CylinderGeometry(0.08, 0.18, 0.8, 12), paleIron, 0, 0.41, -1.8, yacht);
  kit.mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.22, 16), paleIron, 0, 0.96, -1.8, yacht);
  const champagneGroup = new THREE.Group();
  champagneGroup.position.set(0, 1.08, -1.8);
  yacht.add(champagneGroup);
  kit.mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.28, 12), kit.material(0x285a3a, 0.3), 0, 0.05, 0, champagneGroup);
  kit.mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.08, 10), brass, 0, 0.22, 0, champagneGroup);
  spots.push({
    id: 'champagne',
    label: '開香檳慶祝財富自由！',
    scene: 'yacht',
    x: 0,
    y: 1.02,
    z: -1.8,
    radius: 2.5,
  });

  const yachtKevin = createNpcRig(kit, yacht, 'kevin', {
    shirt: 0xffffff,
    pants: 0x3b4d63,
    skin: 0xe6be9e,
    hair: 0x2a231e,
    glasses: true,
    tie: 0xff924e,
  });
  yachtKevin.root.position.set(1.45, 0, -1.55);
  yachtKevin.root.rotation.y = -0.6;
  spots.push({
    id: 'npc-kevin',
    label: '聽風控主管 Kevin 花式拍馬屁',
    scene: 'yacht',
    x: 1.45,
    y: 1.45,
    z: -1.55,
    radius: 2.6,
    anchor: yachtKevin.root,
    yOffset: 1.45,
  });

  kit.box(0, 1.25, 4.15, 1.7, 2.5, 0.3, hullWhite, 0, 0, 0, yacht);
  const yachtDoorSign = kit.canvasOf(384, 96);
  paintSignCanvas(yachtDoorSign, '返回交易大廳', '休完假再回來繼續賺', '#73d6aa');
  kit.mesh(
    new THREE.PlaneGeometry(1.3, 0.32),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(yachtDoorSign), side: THREE.DoubleSide })),
    0,
    2.1,
    3.98,
    yacht,
  ).rotation.y = Math.PI;
  spots.push({
    id: 'floor-door',
    label: '返回交易大廳',
    scene: 'yacht',
    x: 0,
    y: 1.35,
    z: 3.98,
    radius: 2.5,
  });

  // =========================================================================
  // 4. CENTRAL PARK CARDBOARD BOX SCENE (Loss Ending)
  // =========================================================================
  const park = groups.park;
  kit.box(0, -0.1, 0, 32, 0.2, 32, kit.material(0x283e2b, 0.96), 0, 0, 0, park);
  kit.box(0, 0.01, 0.5, 4.2, 0.04, 10.0, kit.material(0x52565a, 0.94), 0, 0, 0, park);
  // Park streetlamp
  kit.rod(-3.2, 0, -1.8, -3.2, 3.3, -1.8, 0.06, black, park);
  kit.mesh(new THREE.SphereGeometry(0.18, 12, 10), warmWhite, -3.2, 3.4, -1.8, park);
  // Park bench
  kit.box(-1.6, 0.45, -1.4, 1.75, 0.08, 0.54, walnut, 0, 0, 0, park);
  kit.box(-1.6, 0.8, -1.66, 1.75, 0.45, 0.08, walnut, 0, 0, 0, park);
  for (const bx of [-2.3, -0.9]) {
    kit.box(bx, 0.22, -1.4, 0.08, 0.44, 0.52, black, 0, 0, 0, park);
  }
  // Trees
  for (const [tx, tz] of [[-4.1, -3.2], [3.7, -3.1], [4.2, 1.9]]) {
    kit.rod(tx, 0, tz, tx, 2.2, tz, 0.18, kit.material(0x4c3b2f, 0.9), park);
    kit.mesh(new THREE.SphereGeometry(1.1, 10, 8), kit.material(0x243b2a, 0.95), tx, 2.8, tz, park);
  }
  // Deluxe Cardboard Box Mansion (1.1, 0, -1.5)
  const boxMat = kit.material(0xa47c52, 0.92);
  kit.box(1.1, 0.55, -1.5, 1.55, 1.1, 1.28, boxMat, -0.1, 0, 0, park);
  kit.box(1.1, 1.13, -1.5, 1.62, 0.06, 1.34, kit.material(0xb88f64, 0.92), -0.1, 0, 0, park);
  const boxSign = kit.canvasOf(440, 144);
  paintSignCanvas(boxSign, '前信義區操盤手雅房', '大安森林公園第一排・$0/月', '#fc948a', '#352417');
  kit.mesh(
    new THREE.PlaneGeometry(1.22, 0.4),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(boxSign) })),
    1.1,
    0.62,
    -0.83,
    park,
  ).rotation.y = -0.1;
  spots.push({
    id: 'cardboard',
    label: '試躺雙層防風厚紙箱雅房',
    scene: 'park',
    x: 1.1,
    y: 0.75,
    z: -1.4,
    radius: 2.5,
  });

  const parkAuntie = createNpcRig(kit, park, 'auntie', {
    shirt: 0xb97a82,
    pants: 0x2c343d,
    skin: 0xe3b897,
    hair: 0x453e3d,
    apron: true,
  });
  parkAuntie.root.position.set(-0.35, 0, -0.55);
  parkAuntie.root.rotation.y = 0.25;
  spots.push({
    id: 'npc-auntie',
    label: '跟掃地阿姨領備用顯卡大紙箱',
    scene: 'park',
    x: -0.35,
    y: 1.45,
    z: -0.55,
    radius: 2.5,
    anchor: parkAuntie.root,
    yOffset: 1.45,
  });

  const subwaySign = kit.canvasOf(440, 112);
  paintSignCanvas(subwaySign, '↑ 捷運大安森林公園站：回交易室', '重新開始下一輪翻身', '#73d6aa');
  kit.box(0, 1.1, 4.15, 0.12, 2.2, 0.12, paleIron, 0, 0, 0, park);
  kit.mesh(
    new THREE.PlaneGeometry(1.6, 0.42),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(subwaySign), side: THREE.DoubleSide })),
    0,
    1.95,
    4.05,
    park,
  ).rotation.y = Math.PI;
  spots.push({
    id: 'floor-door',
    label: '搭捷運回 42F 交易室東山再起',
    scene: 'park',
    x: 0,
    y: 1.35,
    z: 4.0,
    radius: 2.5,
  });

  // =========================================================================
  // 6. XINYI EMERGENCY ROOM (台北信義區急診室 1F)
  // =========================================================================
  const er = groups.er;
  er.name = 'scene-er';

  const erTileLight = kit.material(0xe7f0ef, 0.55);
  const erTileAlt = kit.material(0xd6e6e4, 0.58);
  const erWallWhite = kit.material(0xf2f6f7, 0.78);
  const erDadoTeal = kit.material(0x5fa9a0, 0.65);
  const erSteel = kit.material(0xb8c4ca, 0.32, 0.65);
  const erRedCross = kit.unlit(0xe54848);
  const erCurtainMat = kit.material(0x88cbbf, 0.85);

  // Clinical lighting
  const erHemi = new THREE.HemisphereLight(0xf4fbff, 0xbfd4d2, 0.95);
  er.add(erHemi);
  const erMainLight = new THREE.PointLight(0xf7fcff, 18, 16, 1.6);
  erMainLight.position.set(0, 3.2, -0.4);
  er.add(erMainLight);

  // Floor base + checkered clinical tiles
  kit.box(0, -0.1, 0, 11.6, 0.2, 9.8, erTileAlt, 0, 0, 0, er);
  for (let ix = -5; ix <= 4; ix++) {
    for (let iz = -4; iz <= 3; iz++) {
      const tileMat = (ix + iz) % 2 === 0 ? erTileLight : erTileAlt;
      kit.box(ix * 1.08 + 0.54, 0.004, iz * 1.08 + 0.54, 1.04, 0.01, 1.04, tileMat, 0, 0, 0, er);
    }
  }

  // Ceiling + LED light panels
  kit.box(0, 3.55, 0, 11.6, 0.16, 9.8, erWallWhite, 0, 0, 0, er);
  for (const lx of [-2.6, 0, 2.6]) {
    for (const lz of [-2.0, 1.4]) {
      kit.box(lx, 3.45, lz, 1.5, 0.04, 0.55, kit.unlit(0xf2fbff), 0, 0, 0, er);
    }
  }

  // Perimeter walls + hospital teal dado rail
  kit.box(0, 1.75, -4.8, 11.6, 3.6, 0.22, erWallWhite, 0, 0, 0, er);
  kit.box(0, 0.62, -4.67, 11.4, 1.24, 0.04, erDadoTeal, 0, 0, 0, er);
  kit.box(0, 1.75, 4.8, 11.6, 3.6, 0.22, erWallWhite, 0, 0, 0, er);
  kit.box(-5.7, 1.75, 0, 0.22, 3.6, 9.8, erWallWhite, 0, 0, 0, er);
  kit.box(-5.57, 0.62, 0, 0.04, 1.24, 9.5, erDadoTeal, 0, 0, 0, er);
  kit.box(5.7, 1.75, 0, 0.22, 3.6, 9.8, erWallWhite, 0, 0, 0, er);
  kit.box(5.57, 0.62, 0, 0.04, 1.24, 9.5, erDadoTeal, 0, 0, 0, er);

  // North Wall Emergency Banner Sign + Red Cross
  const erHeaderSign = kit.canvasOf(768, 180);
  paintSignCanvas(
    erHeaderSign,
    '➕ 台北信義區急診室 · XINYI EMERGENCY',
    '爆倉外傷科 ／ 散戶折疊椅腦震盪特別門診 ／ 24H 全年無休',
    '#ff6b6b',
    '#102428',
  );
  kit.mesh(
    new THREE.PlaneGeometry(3.8, 0.86),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(erHeaderSign) })),
    -1.35,
    2.92,
    -4.65,
    er,
  );
  kit.box(-3.68, 2.92, -4.66, 0.52, 0.16, 0.04, erRedCross, 0, 0, 0, er);
  kit.box(-3.68, 2.92, -4.66, 0.16, 0.52, 0.04, erRedCross, 0, 0, 0, er);

  // Hospital ER Bed / Gurney (x = -1.9, z = -1.6)
  const bedX = -1.9;
  const bedZ = -1.6;
  kit.box(bedX, 0.58, bedZ, 1.16, 0.12, 2.25, erSteel, 0, 0, 0, er);
  kit.box(bedX, 0.72, bedZ, 1.08, 0.18, 2.14, kit.material(0xfafcfd, 0.85), 0, 0, 0, er);
  kit.box(bedX, 0.83, bedZ + 0.28, 1.1, 0.07, 1.45, kit.material(0x7ac5b8, 0.88), 0, 0, 0, er);
  kit.box(bedX, 0.88, bedZ - 0.75, 0.72, 0.14, 0.42, kit.material(0xffffff, 0.9), 0, 0.18, 0, er);
  kit.box(bedX, 1.06, bedZ - 1.08, 1.16, 0.65, 0.08, kit.material(0xdce7ea, 0.6), 0, 0, 0, er);
  for (const lx of [-0.5, 0.5]) {
    for (const lz of [-0.95, 0.95]) {
      kit.rod(bedX + lx, 0.04, bedZ + lz, bedX + lx, 0.56, bedZ + lz, 0.035, erSteel, er);
    }
    kit.rod(bedX + lx * 1.06, 0.65, bedZ - 0.6, bedX + lx * 1.06, 0.96, bedZ - 0.6, 0.02, erSteel, er);
    kit.rod(bedX + lx * 1.06, 0.65, bedZ + 0.6, bedX + lx * 1.06, 0.96, bedZ + 0.6, 0.02, erSteel, er);
    kit.rod(bedX + lx * 1.06, 0.96, bedZ - 0.6, bedX + lx * 1.06, 0.96, bedZ + 0.6, 0.022, erSteel, er);
  }

  // Privacy Curtain beside ER bed
  kit.rod(-3.55, 2.75, -2.8, -0.35, 2.75, -2.8, 0.02, erSteel, er);
  kit.box(-3.45, 1.65, -1.65, 0.05, 2.1, 2.2, erCurtainMat, 0, 0, 0, er);

  // Stainless IV Drip Stand (interactive 'iv-drip')
  const ivX = -0.68;
  const ivZ = -1.65;
  kit.rod(ivX, 0.04, ivZ, ivX, 1.98, ivZ, 0.024, erSteel, er);
  kit.rod(ivX - 0.22, 0.04, ivZ, ivX + 0.22, 0.04, ivZ, 0.02, erSteel, er);
  kit.rod(ivX, 0.04, ivZ - 0.22, ivX, 0.04, ivZ + 0.22, 0.02, erSteel, er);
  kit.rod(ivX - 0.18, 1.96, ivZ, ivX + 0.18, 1.96, ivZ, 0.016, erSteel, er);
  kit.box(ivX - 0.14, 1.74, ivZ, 0.14, 0.28, 0.07, kit.unlit(0x6bd4ff), 0, 0, 0, er);
  kit.box(ivX + 0.14, 1.76, ivZ, 0.12, 0.24, 0.06, kit.unlit(0xffe066), 0, 0, 0, er);
  spots.push({
    id: 'iv-drip',
    label: '施打高單位 B 群營養點滴',
    scene: 'er',
    x: ivX,
    y: 1.5,
    z: ivZ,
    radius: 2.2,
  });

  // Vital-signs ECG Monitor (心電圖監視器跳出 K 線波形)
  const ecgX = -3.02;
  const ecgZ = -1.95;
  kit.rod(ecgX, 0.04, ecgZ, ecgX, 1.28, ecgZ, 0.04, erSteel, er);
  kit.box(ecgX, 0.05, ecgZ, 0.48, 0.06, 0.48, erSteel, 0, 0, 0, er);
  kit.box(ecgX, 1.46, ecgZ, 0.72, 0.52, 0.18, kit.material(0x1d2830, 0.5), 0.32, 0, 0, er);
  const ecgCanvas = kit.canvasOf(512, 340);
  {
    const g = ecgCanvas.getContext('2d')!;
    g.fillStyle = '#071318';
    g.fillRect(0, 0, 512, 340);
    g.strokeStyle = 'rgba(72, 180, 140, 0.18)';
    g.lineWidth = 1;
    for (let x = 0; x < 512; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 340);
      g.stroke();
    }
    for (let y = 0; y < 340; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    g.fillStyle = '#4ef2a1';
    g.font = 'bold 26px "Consolas", monospace';
    g.fillText('HR 138 BPM', 22, 42);
    g.fillStyle = '#62d0ff';
    g.fillText('SpO2 99%', 330, 42);
    // ECG heartbeat + K-line plunge-and-recover waveform
    g.strokeStyle = '#4ef2a1';
    g.lineWidth = 4;
    g.beginPath();
    const pts: [number, number][] = [
      [16, 175], [70, 175], [92, 155], [110, 195], [130, 78], [148, 245], [168, 175],
      [230, 175], [250, 155], [268, 195], [288, 72], [308, 250], [328, 175],
      [390, 175], [412, 92], [430, 232], [452, 175], [496, 175],
    ];
    pts.forEach(([px, py], idx) => (idx === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
    g.stroke();
    g.fillStyle = '#ff857a';
    g.font = 'bold 22px "Microsoft JhengHei", sans-serif';
    g.fillText('診斷：績效 -30% 散戶圍毆腦震盪', 22, 308);
  }
  const ecgScreen = kit.mesh(
    new THREE.PlaneGeometry(0.64, 0.42),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(ecgCanvas) })),
    ecgX + 0.03,
    1.46,
    ecgZ + 0.095,
    er,
  );
  ecgScreen.rotation.y = 0.32;

  // Medical Supply Cabinet (west wall)
  kit.box(-4.85, 1.15, -2.9, 0.65, 2.1, 1.35, kit.material(0xe1ecef, 0.5), 0, 0, 0, er);
  kit.box(-4.51, 1.55, -2.9, 0.03, 0.34, 0.11, erRedCross, 0, 0, 0, er);
  kit.box(-4.51, 1.55, -2.9, 0.03, 0.11, 0.34, erRedCross, 0, 0, 0, er);

  // ER Billing / Nursing Counter (east-north, interactive 'er-bill')
  const deskX = 2.75;
  const deskZ = -2.05;
  kit.box(deskX, 0.56, deskZ, 2.35, 1.12, 0.85, kit.material(0xdce9ec, 0.6), 0, 0, 0, er);
  kit.box(deskX, 1.14, deskZ, 2.45, 0.07, 0.95, erDadoTeal, 0, 0, 0, er);
  kit.box(deskX - 0.45, 1.38, deskZ - 0.1, 0.52, 0.36, 0.06, black, 0, 0, 0, er);
  const billSign = kit.canvasOf(512, 160);
  paintSignCanvas(
    billSign,
    '🧾 急診批價／職災帳單櫃檯',
    '自費急診＋42F 設備維修費 NT$30,000',
    '#ffd166',
    '#13262b',
  );
  kit.mesh(
    new THREE.PlaneGeometry(1.75, 0.52),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(billSign) })),
    deskX,
    2.08,
    deskZ - 0.35,
    er,
  );
  spots.push({
    id: 'er-bill',
    label: '查看急診醫藥與職災維修帳單',
    scene: 'er',
    x: deskX,
    y: 1.28,
    z: deskZ + 0.42,
    radius: 2.5,
  });

  // ER Billing Wall Easter Egg: Zhezhe "我知道你還有錢" Poster on East Wall!
  const erMemeCanvas = kit.canvasOf(512, 540);
  const erMemeMap = kit.texture(erMemeCanvas);
  kit.box(5.54, 2.08, -1.95, 0.05, 1.38, 1.32, brass, 0, 0, 0, er);
  kit.mesh(
    new THREE.PlaneGeometry(1.24, 1.3),
    kit.keep(new THREE.MeshBasicMaterial({ map: erMemeMap })),
    5.5,
    2.08,
    -1.95,
    er,
  ).rotation.y = -Math.PI / 2;
  spots.push({
    id: 'meme-money',
    label: '🖼️ 查看急診催繳海報：「我知道你還有錢」',
    scene: 'er',
    x: 5.2,
    y: 1.85,
    z: -1.95,
    radius: 2.6,
  });

  // ER Attending Doctor NPC (陳醫師)
  const erDoctor = createNpcRig(kit, er, 'doctor', {
    shirt: 0xf5f9fb,
    pants: 0x2b5773,
    skin: 0xe6be9e,
    hair: 0x262c32,
    glasses: true,
    tie: 0x2a8576,
  });
  kit.box(0.11, 1.11, 0.118, 0.07, 0.022, 0.015, erRedCross, 0, 0, 0, erDoctor.root);
  kit.box(0.11, 1.11, 0.118, 0.022, 0.07, 0.015, erRedCross, 0, 0, 0, erDoctor.root);
  erDoctor.root.position.set(0.75, 0, -1.55);
  erDoctor.root.rotation.y = -0.25;
  spots.push({
    id: 'npc-doctor',
    label: '聽急診主治陳醫師訓話',
    scene: 'er',
    x: 0.75,
    y: 1.4,
    z: -1.55,
    radius: 3.0,
    anchor: erDoctor.root,
    yOffset: 1.4,
  });

  // Waiting Chairs along East Wall
  for (const wz of [0.2, 1.0, 1.8]) {
    kit.box(4.65, 0.44, wz, 0.56, 0.08, 0.62, kit.material(0x4a8fd4, 0.65), 0, 0, 0, er);
    kit.box(4.9, 0.76, wz, 0.08, 0.58, 0.62, kit.material(0x4a8fd4, 0.65), 0, 0, 0, er);
    kit.rod(4.65, 0.04, wz, 4.65, 0.42, wz, 0.04, erSteel, er);
  }

  // South Exit Automatic Glass Doors -> Return to 42F Trading Floor
  kit.box(0, 1.25, 4.66, 2.4, 2.45, 0.08, kit.material(0x9ad3dc, 0.25, 0.2), 0, 0, 0, er);
  kit.box(-1.24, 1.25, 4.65, 0.1, 2.5, 0.14, erSteel, 0, 0, 0, er);
  kit.box(1.24, 1.25, 4.65, 0.1, 2.5, 0.14, erSteel, 0, 0, 0, er);
  kit.box(0, 2.52, 4.65, 2.58, 0.12, 0.16, erSteel, 0, 0, 0, er);
  const erExitSign = kit.canvasOf(512, 144);
  paintSignCanvas(
    erExitSign,
    '🚕 辦理出院 · 返回 42F 交易室',
    '按 E 搭計程車回信義區 42F 繼續操盤雪恥！',
    '#73d6aa',
    '#0e2024',
  );
  kit.mesh(
    new THREE.PlaneGeometry(2.1, 0.56),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(erExitSign), side: THREE.DoubleSide })),
    0,
    2.88,
    4.56,
    er,
  ).rotation.y = Math.PI;
  spots.push({
    id: 'floor-door',
    label: '辦理出院搭車回 42F 交易室雪恥',
    scene: 'er',
    x: 0,
    y: 1.35,
    z: 4.15,
    radius: 2.6,
  });

  // =========================================================================
  // Dynamic Texture Updaters
  // =========================================================================
  let lastMarqueeKey = '';
  function updateMarquee(text: string, alarm: boolean): void {
    const key = `${alarm ? 1 : 0}|${text}`;
    if (key === lastMarqueeKey) return;
    lastMarqueeKey = key;
    paintSignCanvas(
      marqueeCanvas,
      alarm ? '🚨 EMERGENCY PANIC ALARM 🚨' : '華西街操盤手 // HUAXI ST. DESK · 42F',
      text,
      alarm ? '#ff5f57' : '#ffa069',
      alarm ? '#290d0e' : '#0b141b',
    );
    marqueeMap.needsUpdate = true;
  }

  let lastSkyRingKey = '';
  function updateSkyRing(rows: MarketRows, market: 'us' | 'tw', alarm: boolean): void {
    // Arrange ring tickers so 標普 500 (^GSPC)、那斯達克 (^IXIC)、費城半導體 (^SOX) sit side-by-side first!
    const bySymbol = new Map(rows.map(r => [r.symbol, r]));
    const preferredOrder = market === 'tw'
      ? ['^TWII', '0050.TW', '00713.TW', '2330.TW', '2317.TW', '2454.TW', '2308.TW', '2382.TW', '2881.TW', '2882.TW', '2412.TW', '3711.TW']
      : ['^GSPC', '^IXIC', '^SOX', 'TSM', 'NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META', 'AVGO', 'TSLA'];
    const ringList: MarketRows = [];
    for (const sym of preferredOrder) {
      const found = bySymbol.get(sym);
      if (found) ringList.push(found);
    }
    for (const r of rows) {
      if (ringList.length >= 12) break;
      if (!ringList.some(x => x.symbol === r.symbol)) ringList.push(r);
    }

    const summarySig = ringList.slice(0, 12).map(r => `${r.symbol}:${r.value}:${r.percent}`).join('|');
    const key = `${market}|${alarm ? 1 : 0}|${summarySig}`;
    if (key === lastSkyRingKey) return;
    lastSkyRingKey = key;

    skyRingAccentMat.color.setHex(alarm ? 0xff3b30 : market === 'tw' ? 0xff9f5a : 0x46deb8);

    // Paint upper 8-facet Crown Ring
    paintSignCanvas(
      skyCrownCanvas,
      alarm
        ? '🚨 EMERGENCY RIOT / PANIC ALERT · 42F 🚨'
        : market === 'tw'
          ? '🇹🇼 HUAXI 42F · 台股 360° 環狀即時報價塔'
          : '🇺🇸 HUAXI 42F · 標普500 · 那斯達克 · 費半 360° 報價塔',
      alarm
        ? '全場交易員進入最高警戒 · 注意散戶衝擊與斷頭維持率'
        : market === 'tw'
          ? 'TWSE / TPEX LIVE STREAM · 紅漲綠跌即時連線中'
          : 'S&P 500 · NASDAQ · SOX 三大指數與權值股即時連線中',
      alarm ? '#ff6b63' : '#ffd56b',
      alarm ? '#2c0b0e' : '#0b1520',
    );
    skyCrownMap.needsUpdate = true;

    // Paint 6 dual-ticker panels (12 live tickers across the 360° ring)
    const upColor = market === 'tw' ? '#ff6b66' : '#4ef2a1';
    const downColor = market === 'tw' ? '#5ce0a0' : '#ff756b';
    const borderStroke = alarm ? '#ff4d45' : market === 'tw' ? '#ff9f5a' : '#46deb8';

    const indexDisplayNames: Record<string, string> = {
      '^GSPC': '★ 標普 500',
      '^IXIC': '★ 那斯達克',
      '^SOX': '★ 費半指數',
      '^TWII': '★ 加權指數',
    };

    for (let p = 0; p < RING_PANEL_PAIRS; p++) {
      const canvas = skyRingCanvases[p]!;
      const g = canvas.getContext('2d')!;
      const w = canvas.width;
      const h = canvas.height;

      g.fillStyle = alarm ? '#1e090c' : '#07111a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = borderStroke;
      g.fillRect(0, 0, w, 5);
      g.fillRect(0, h - 5, w, 5);
      g.strokeStyle = 'rgba(130, 175, 200, 0.25)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(w * 0.5, 14);
      g.lineTo(w * 0.5, h - 14);
      g.stroke();

      for (let slot = 0; slot < 2; slot++) {
        const row = ringList[(p * 2 + slot) % Math.max(1, ringList.length)];
        const x0 = slot * (w * 0.5) + 16;
        if (!row) continue;

        const isIndex = row.symbol.startsWith('^');
        if (isIndex && !alarm) {
          g.fillStyle = 'rgba(255, 205, 96, 0.09)';
          g.fillRect(slot * (w * 0.5) + 4, 6, w * 0.5 - 8, h - 12);
        }

        const label = indexDisplayNames[row.symbol]
          ?? (market === 'tw'
            ? `${displaySymbol(row.symbol)} ${row.name}`.slice(0, 9)
            : row.symbol === 'TSM' ? 'TSM 台積電ADR' : row.symbol);
        const tone = row.up ? upColor : downColor;
        const arrow = row.up ? '▲' : '▼';

        g.fillStyle = isIndex ? '#ffd56b' : '#d9e7f2';
        g.font = 'bold 24px "Microsoft JhengHei", "Segoe UI", sans-serif';
        g.fillText(label, x0, 46);

        g.fillStyle = '#ffffff';
        g.font = 'bold 35px "Consolas", "Segoe UI", monospace';
        g.fillText(row.value.replace(' 點', ''), x0, 102);

        // Colored pill for % change
        g.fillStyle = row.up
          ? (market === 'tw' ? 'rgba(215, 58, 52, 0.28)' : 'rgba(46, 184, 120, 0.26)')
          : (market === 'tw' ? 'rgba(46, 184, 120, 0.26)' : 'rgba(215, 58, 52, 0.28)');
        g.fillRect(x0, 118, 212, 42);
        g.strokeStyle = tone;
        g.lineWidth = 2;
        g.strokeRect(x0, 118, 212, 42);

        g.fillStyle = tone;
        g.font = 'bold 24px "Consolas", monospace';
        g.fillText(`${arrow} ${row.percent}`, x0 + 12, 147);
      }
      skyRingMaps[p]!.needsUpdate = true;
    }
  }

  let lastPitRaidState: boolean | undefined;
  function updatePitTraders(raidActive: boolean): void {
    if (raidActive === lastPitRaidState) return;
    lastPitRaidState = raidActive;
    for (const trader of pitTraders) {
      paintNpcBubbleCanvas(trader.rig.bubbleCanvas, {
        id: 'ahzhe',
        name: trader.name,
        role: trader.role,
        mood: raidActive ? 'panic' : trader.style === 'cheer' ? 'happy' : trader.style === 'headache' ? 'panic' : 'neutral',
        prop: 'clipboard',
        line: raidActive ? trader.raidLine : trader.normalLine,
      });
      trader.rig.bubbleMap.needsUpdate = true;
    }
  }

  let lastRivalSignsKey = '';
  function updateRivalDeskSigns(market: 'us' | 'tw', baniniSub: string, buffettSub: string): void {
    const key = `${market}|${baniniSub}|${buffettSub}`;
    if (key === lastRivalSignsKey) return;
    lastRivalSignsKey = key;

    paintSignCanvas(
      baniniSignCanvas,
      '⚡ 妖股反指標：巴逆逆（10 螢幕全開）',
      baniniSub,
      '#ff87a6',
      '#211119',
    );
    baniniSignMap.needsUpdate = true;

    paintSignCanvas(
      qingliuSignCanvas,
      '📊 指數化投資：清流君（極簡單螢幕）',
      market === 'tw' ? '台股唯一鎖定 0050 · 多裝螢幕算我輸' : '全球市場唯一鎖定 VT · 多裝螢幕算我輸',
      '#73d6aa',
      '#10211c',
    );
    qingliuSignMap.needsUpdate = true;

    paintSignCanvas(
      buffettSignCanvas,
      '🍒 波克夏專席：巴菲特（前十大 10 螢幕）',
      buffettSub,
      '#f2cf7e',
      '#1e1611',
    );
    buffettSignMap.needsUpdate = true;
  }

  let lastRooftopState: boolean | undefined;
  function updateRooftopSign(unlocked: boolean): void {
    if (unlocked === lastRooftopState) return;
    lastRooftopState = unlocked;
    paintSignCanvas(
      rooftopSignCanvas,
      unlocked ? '🟢 43F VIP 冷靜天台已解鎖' : '🌬️ 43F 信義天台逃生門',
      unlocked ? '虧損專用福利：出去看 101 吹風' : '賺錢也想吹風？當心被記薪水小偷',
      unlocked ? '#73d6aa' : '#80becf',
      '#101920',
    );
    rooftopSignMap.needsUpdate = true;
  }

  let lastElevatorState: boolean | undefined;
  function updateElevatorSign(holidayOpen: boolean): void {
    if (holidayOpen === lastElevatorState) return;
    lastElevatorState = holidayOpen;
    paintSignCanvas(
      elevatorSignCanvas,
      holidayOpen ? '🟢 休市放假中 · 1F 台北街頭電梯' : '🔒 交易時段門禁中 · 1F 外出電梯',
      holidayOpen ? '按 E 離開大樓喝珍奶逛夜市！' : '開盤期間留守操盤（放假才能外出遊玩）',
      holidayOpen ? '#73d6aa' : '#ffa069',
      '#101820',
    );
    elevatorSignMap.needsUpdate = true;
  }

  // =========================================================================
  // 7. MANSION SCENE (Xinyi Rotating Sky Penthouse & Supercar Turntable)
  // =========================================================================
  const mansion = groups.mansion;
  const mansionMarble = kit.material(0x1f2633, 0.25, 0.15);
  const mansionGold = kit.material(0xe5b95c, 0.28, 0.82);
  const mansionGlass = kit.keep(new THREE.MeshBasicMaterial({ color: 0x1a2c44, transparent: true, opacity: 0.28 }));
  const carRed = kit.material(0xd92626, 0.22, 0.65);
  const carCarbon = kit.material(0x14181f, 0.45, 0.35);

  // Dark marble floor + golden inlay border + spiral ceiling beams
  kit.box(0, -0.1, 0, 13.8, 0.2, 13.8, mansionMarble, 0, 0, 0, mansion);
  kit.box(0, 0.01, 0, 12.2, 0.015, 12.2, kit.material(0x151b26, 0.32, 0.2), 0, 0, 0, mansion);
  kit.box(0, 3.85, 0, 13.6, 0.18, 13.6, kit.material(0x141923, 0.8), 0, 0, 0, mansion);
  for (let i = -2; i <= 2; i++) {
    kit.box(i * 2.4, 3.72, 0, 0.18, 0.12, 12.8, mansionGold, 0, i * 0.08, 0, mansion);
  }
  // West, East, and South structural walls + North panoramic glass curtain wall
  kit.box(-6.6, 1.9, 0, 0.22, 3.8, 13.4, kit.material(0x1d2330, 0.65), 0, 0, 0, mansion);
  kit.box(6.6, 1.9, 0, 0.22, 3.8, 13.4, kit.material(0x1d2330, 0.65), 0, 0, 0, mansion);
  kit.box(0, 1.9, 6.2, 13.4, 3.8, 0.22, kit.material(0x1d2330, 0.65), 0, 0, 0, mansion);
  kit.mesh(new THREE.PlaneGeometry(13.2, 3.3), mansionGlass, 0, 1.9, -6.2, mansion);
  for (const mx of [-6.4, -3.2, 0, 3.2, 6.4]) {
    kit.box(mx, 1.9, -6.18, 0.14, 3.7, 0.16, mansionGold, 0, 0, 0, mansion);
  }

  // Taipei 101 Night Skyline outside north glass windows
  const skylineTowers: Array<[number, number, number, number, number]> = [
    [-11, -18, 3.0, 11, 0x1e2c42],
    [-6.5, -21, 2.8, 14, 0x22334d],
    [0, -24, 3.2, 22, 0x263b59],
    [6.5, -20, 2.9, 13, 0x202f46],
    [11, -17, 3.1, 10, 0x1a2639],
  ];
  for (const [tx, tz, tw, th, col] of skylineTowers) {
    kit.box(tx, th * 0.5 - 4.5, tz, tw, th, tw, kit.material(col, 0.75), 0, 0, 0, mansion);
    kit.box(tx, th - 4.55, tz, tw + 0.12, 0.18, tw + 0.12, kit.unlit(0xf2cf7e), 0, 0, 0, mansion);
  }
  kit.rod(0, 17.5, -24, 0, 21.5, -24, 0.12, kit.unlit(0xffe18d), mansion);

  // Mansion Header Sign
  const mansionBanner = kit.canvasOf(768, 128);
  paintSignCanvas(mansionBanner, '🏯 陶朱隱園概念 · 信義區旋轉天空豪宅', '42F 以上螺旋陽台 × 超跑電梯直送客廳', '#f2cf7e', '#101520');
  kit.mesh(
    new THREE.PlaneGeometry(4.6, 0.76),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(mansionBanner) })),
    0,
    3.12,
    -6.02,
    mansion,
  );

  // Centerpiece: Revolving Supercar Turntable + Stylized Italian Red Supercar
  const supercarTurntable = new THREE.Group();
  supercarTurntable.position.set(0, 0.08, -1.5);
  mansion.add(supercarTurntable);
  kit.mesh(new THREE.CylinderGeometry(2.28, 2.38, 0.14, 32), kit.material(0x161a24, 0.35, 0.5), 0, 0, 0, supercarTurntable);
  kit.mesh(new THREE.TorusGeometry(2.26, 0.045, 10, 48), mansionGold, 0, 0.08, 0, supercarTurntable).rotation.x = Math.PI / 2;

  // Supercar chassis, cabin canopy, splitter, rear wing, 4 wheels & LED lights
  kit.box(0, 0.36, 0, 1.56, 0.34, 3.32, carRed, 0, 0, 0, supercarTurntable);
  kit.box(0, 0.64, -0.15, 1.24, 0.34, 1.58, kit.material(0x1e2c3d, 0.15, 0.8), 0, 0, 0, supercarTurntable);
  kit.box(0, 0.2, 1.72, 1.62, 0.08, 0.24, carCarbon, 0, 0, 0, supercarTurntable);
  kit.box(0, 0.2, -1.68, 1.6, 0.12, 0.26, carCarbon, 0, 0, 0, supercarTurntable);
  kit.box(-0.56, 0.62, -1.52, 0.08, 0.26, 0.12, carCarbon, 0, 0, 0, supercarTurntable);
  kit.box(0.56, 0.62, -1.52, 0.08, 0.26, 0.12, carCarbon, 0, 0, 0, supercarTurntable);
  kit.box(0, 0.76, -1.56, 1.52, 0.06, 0.28, carCarbon, 0, 0, 0, supercarTurntable);
  for (const [wx, wz] of [[-0.78, 1.02], [0.78, 1.02], [-0.8, -1.04], [0.8, -1.04]]) {
    const wheel = kit.mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 18), carCarbon, wx!, 0.32, wz!, supercarTurntable);
    wheel.rotation.z = Math.PI / 2;
    const rim = kit.mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 14), mansionGold, wx!, 0.32, wz!, supercarTurntable);
    rim.rotation.z = Math.PI / 2;
  }
  kit.box(-0.52, 0.42, 1.67, 0.32, 0.09, 0.04, kit.unlit(0xfff4c2), 0, 0, 0, supercarTurntable);
  kit.box(0.52, 0.42, 1.67, 0.32, 0.09, 0.04, kit.unlit(0xfff4c2), 0, 0, 0, supercarTurntable);
  kit.box(0, 0.44, -1.67, 1.36, 0.08, 0.04, kit.unlit(0xff3844), 0, 0, 0, supercarTurntable);

  spots.push({
    id: 'mansion-car',
    label: '🏎️ 鑑賞客廳旋轉展台上的義大利紅色超跑',
    scene: 'mansion',
    x: 0,
    y: 0.9,
    z: -1.5,
    radius: 3.4,
  });

  // Dom Perignon Champagne Bar on West side
  kit.box(-4.4, 0.52, -0.5, 1.35, 1.04, 2.35, kit.material(0x1b212e, 0.45), 0, 0, 0, mansion);
  kit.box(-4.4, 1.06, -0.5, 1.44, 0.07, 2.44, mansionGold, 0, 0, 0, mansion);
  kit.mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 16), mansionGold, -4.15, 1.24, -0.5, mansion);
  kit.mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.32, 12), kit.material(0x284d32, 0.2, 0.5), -4.15, 1.42, -0.5, mansion);
  const wineSign = kit.canvasOf(384, 96);
  paintSignCanvas(wineSign, '🥂 Dom Pérignon 天空吧台', '豪宅香檳塔・慶祝大賺不設限', '#f2cf7e', '#111622');
  kit.mesh(
    new THREE.PlaneGeometry(1.18, 0.3),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(wineSign), side: THREE.DoubleSide })),
    -3.7,
    1.58,
    -0.5,
    mansion,
  ).rotation.y = Math.PI / 2;
  spots.push({
    id: 'mansion-wine',
    label: '🥂 開一瓶 Dom Pérignon 豪宅香檳慶功',
    scene: 'mansion',
    x: -3.7,
    y: 1.15,
    z: -0.5,
    radius: 2.9,
  });

  // Private Butler Sebastian on East side
  const butler = createNpcRig(kit, mansion, 'butler', {
    shirt: 0x161a22,
    pants: 0x111419,
    skin: 0xedd0b8,
    hair: 0x8f969e,
    tie: 0xf2cf7e,
  });
  butler.root.position.set(3.4, 0, -0.8);
  butler.root.rotation.y = -Math.PI / 2;
  spots.push({
    id: 'npc-butler',
    label: '🎩 跟私人管家 Sebastian 對話',
    scene: 'mansion',
    anchor: butler.root,
    yOffset: 1.2,
    x: 3.4,
    y: 1.2,
    z: -0.8,
    radius: 3.0,
  });

  // South Car-Elevator Door back to 42F Floor
  kit.box(0, 1.32, 5.95, 1.95, 2.64, 0.22, mansionGold, 0, 0, 0, mansion);
  kit.box(0, 1.28, 5.88, 1.62, 2.48, 0.14, iron, 0, 0, 0, mansion);
  const mansionExitSign = kit.canvasOf(512, 112);
  paintSignCanvas(mansionExitSign, '🛗 超跑專用電梯', '按 E 搭乘返回華西街 42F 交易室', '#73d6aa', '#101820');
  kit.mesh(
    new THREE.PlaneGeometry(1.75, 0.38),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(mansionExitSign), side: THREE.DoubleSide })),
    0,
    2.92,
    5.82,
    mansion,
  ).rotation.y = Math.PI;
  spots.push({
    id: 'floor-door',
    label: '🛗 搭超跑專用電梯返回 42F 交易室',
    scene: 'mansion',
    x: 0,
    y: 1.35,
    z: 5.55,
    radius: 2.9,
  });

  const memeImages: Record<string, HTMLImageElement> = {};
  let memeDirty = false;
  let lastNewsSlot = -1;
  const memeSources = [
    './zhezhe-meme.jpg',
    './zhezhe-meme-gamble.jpg',
    './zhezhe-meme-loss.jpg',
    './zhezhe-meme-money.jpg',
  ] as const;

  function repaintAllMemePosters(): void {
    paintFramedMemeCanvas(
      memePosterCanvas,
      memeImages['./zhezhe-meme.jpg'],
      '《鎮廳神圖 I · 哲哲兩大靈魂拷問》',
      ['是不能套是不是', '巴菲特沒被套過是不是'],
    );
    memePosterMap.needsUpdate = true;

    paintFramedMemeCanvas(
      memeGambleCanvas,
      memeImages['./zhezhe-meme-gamble.jpg'],
      '《鎮廳神圖 II · 當沖客破防語錄》',
      ['我沒有說賭不好，可是你不要騙自己在投資嘛'],
    );
    memeGambleMap.needsUpdate = true;

    paintFramedMemeCanvas(
      memeLossCanvas,
      memeImages['./zhezhe-meme-loss.jpg'],
      '《鎮廳神圖 III · 韭菜抗壓特訓》',
      ['你不要一點點賠你就受不了了好不好'],
    );
    memeLossMap.needsUpdate = true;

    paintFramedMemeCanvas(
      memeMoneyCanvas,
      memeImages['./zhezhe-meme-money.jpg'],
      '《鎮廳神圖 IV · 小金庫看穿之指》',
      ['我知道你還有錢'],
    );
    memeMoneyMap.needsUpdate = true;

    paintFramedMemeCanvas(
      erMemeCanvas,
      memeImages['./zhezhe-meme-money.jpg'],
      '《急診批價催繳 · 我知道你還有錢》',
      ['我知道你還有錢（自費 NT$30,000）'],
    );
    erMemeMap.needsUpdate = true;
  }

  if (typeof Image !== 'undefined') {
    for (const src of memeSources) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        memeImages[src] = img;
        memeDirty = true;
      };
      img.src = src;
    }
  }
  repaintAllMemePosters();
  paintNewsBroadcastCanvas(tvScreenCanvas, memeImages, 0);

  function updateNewsBroadcast(slot: number): boolean {
    if (!memeDirty && slot === lastNewsSlot) return false;
    if (memeDirty) {
      repaintAllMemePosters();
      memeDirty = false;
    }
    lastNewsSlot = slot;
    paintNewsBroadcastCanvas(tvScreenCanvas, memeImages, slot);
    tvScreenMap.needsUpdate = true;
    return true;
  }

  function updateNpcBubble(rig: NpcRig, state: NpcState): void {
    const key = `${state.mood}|${state.prop}|${state.line}`;
    if (key === rig.lastKey) return;
    rig.lastKey = key;
    for (const [propName, obj] of Object.entries(rig.props)) {
      if (obj) obj.visible = propName === state.prop;
    }
    paintNpcBubbleCanvas(rig.bubbleCanvas, state);
    rig.bubbleMap.needsUpdate = true;
  }

  updateMarquee('按 E 使用終端、敲木魚、擲硬幣或逛台北！', false);
  updatePitTraders(false);
  updateRooftopSign(false);
  updateElevatorSign(false);
  updateNewsBroadcast(0);

  return {
    groups,
    spots,
    npcs: {
      kevin: floorKevin,
      ahzhe,
      auntie: floorAuntie,
      kai,
      senpai,
      banini,
      qingliu,
      buffett,
      doctor: erDoctor,
      zhezhe,
      boss: bossRig,
      butler,
    },
    floorKevin,
    yachtKevin,
    floorAuntie,
    parkAuntie,
    taipeiAuntie,
    ahzhe,
    taipeiAhzhe,
    kai,
    banini,
    qingliu,
    buffett,
    erDoctor,
    zhezhe,
    boss: bossRig,
    butler,
    supercarTurntable,
    baniniDisplays,
    qingliuDisplay,
    buffettDisplays,
    qingliuSignCanvas,
    qingliuSignMap,
    buffettSignCanvas,
    buffettSignMap,
    baniniSignCanvas,
    baniniSignMap,
    raiders,
    pitTraders,
    skyRingSpinner,
    skyRingCrownSpinner,
    skyRingAccentMat,
    senpai,
    silentSenpai,
    woodfishMallet,
    luckyCoin,
    panicCover,
    panicDomeMat,
    panicLight,
    marqueeCanvas,
    marqueeMap,
    rooftopSignCanvas,
    rooftopSignMap,
    elevatorSignCanvas,
    elevatorSignMap,
    hrDeskBox,
    rooftopFan,
    champagneGroup,
    clawHead,
    taipeiChiikawa,
    nightMarketTourists,
    nightMarketVendors,
    nightMarketSteam,
    parkedPlayerBike,
    dockedBikes,
    updateMarquee,
    updateSkyRing,
    updatePitTraders,
    updateRivalDeskSigns,
    updateRooftopSign,
    updateElevatorSign,
    updateNewsBroadcast,
    updateNpcBubble,
  };
}
