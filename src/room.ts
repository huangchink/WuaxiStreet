import {
  TW_MONITOR_SYMBOLS,
  US_MONITOR_SYMBOLS,
  US_SECTOR_BOARDS,
  paintMarketBoard,
  paintSectorBoardPanel,
  resolveMonitorTickers,
  usSectorBoardData,
  type MarketRows,
  type SectorBoardState,
} from './market-board.ts';
import { displaySymbol, getTwInstrument, isTwSymbol } from './tw-universe.ts';
import * as THREE from 'three';
import type { InteractId, NpcId, NpcState, SceneId } from './comedy.ts';
import { buildComedyWorlds, paintRaiderBubble, paintTouristBubble } from './world.ts';
import type { DynamicWorldHandles, InteractSpot, NpcRig, RoomBuildKit, WeaponId } from './world.ts';

export type { WeaponId } from './world.ts';

export type RaidEvent =
  | { type: 'raid-started'; remaining: number }
  | { type: 'player-hit'; playerHp: number; by: string }
  | { type: 'player-down'; by: string }
  | { type: 'raid-cleared' };

export interface AttackOutcome {
  weapon: WeaponId;
  swung: boolean;
  hit: boolean;
  damage: number;
  subduedName?: string;
  targetName?: string;
  remaining: number;
  cleared: boolean;
}

type Quote = {
  price: number;
  change?: number;
  time: number;
  history?: number[];
  source?: string;
  referenceOnly?: boolean;
  marketDate?: string;
};

export type RoomTarget = {
  id: InteractId;
  label: string;
} | null;

export interface ComedyRoomState {
  scene: SceneId;
  npcStates: Record<NpcId, NpcState>;
  tickerText: string;
  panicArmed: boolean;
  panicAlarmUntil: number;
  caffeineLevel: number;
  pnl: number;
  holidayOpen: boolean;
  reducedMotion: boolean;
}

type RoomHooks = {
  onInteract: (id: InteractId) => void;
  onTargetChange: (target: RoomTarget) => void;
  onLookMode: (locked: boolean) => void;
  onAttackInput?: () => void;
  onRaidEvent?: (event: RaidEvent) => void;
  onBikeStateChange?: (state: { riding: boolean; speedKmh: number; parked: boolean }) => void;
};

const etClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
});
const tpeClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
});

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// The skyline is painted once with a repeatable seed. Several depth layers, individually
// lit office floors and rooftop machinery keep it legible at different viewport sizes.
function cityPainting() {
  const canvas = canvasOf(3200, 1000);
  const g = canvas.getContext('2d')!;
  let seed = 2917;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const sky = g.createLinearGradient(0, 0, 0, 935);
  [[0, '#142b56'], [.26, '#364e7a'], [.52, '#7d7999'], [.67, '#c49c9f'],
    [.75, '#e0b19d'], [.93, '#566781'], [1, '#334859']].forEach(([y, color]) => sky.addColorStop(Number(y), String(color)));
  g.fillStyle = sky;
  g.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 90; i++) {
    const x = random() * canvas.width, y = 70 + random() * 570;
    const width = 60 + random() * 440, h = 3 + random() * 16;
    g.fillStyle = i % 3 ? 'rgba(49,56,91,0.038)' : 'rgba(234,207,196,0.055)';
    g.beginPath();
    g.ellipse(x, y, width, h, -.017, 0, Math.PI * 2);
    g.fill();
  }
  for (let layer = 0; layer < 3; layer++) {
    const horizon = 800 + layer * 65;
    let x = -60;
    while (x < canvas.width) {
      const width = 9 + random() * (19 + layer * 17);
      const top = horizon - (50 + random() * (100 + layer * 62));
      const shade = Math.floor((2 - layer) * 19 + random() * 17);
      g.fillStyle = 'rgb(' + (33 + shade) + ',' + (48 + shade) + ',' + (68 + shade) + ')';
      g.fillRect(x, top, width, canvas.height - top);
      g.fillRect(x + width * .15, top - 4 - random() * 11, width * .57, 17);
      g.fillStyle = 'rgba(9,21,42,.36)';
      g.fillRect(x + width * .72, top + 1, width * .28, canvas.height - top);
      const row = 5 + layer * 2, col = 4 + layer * 2;
      for (let y = top + 5; y < canvas.height; y += row) {
        for (let xx = x + 3; xx < x + width - 3; xx += col) {
          if (random() > .46 - layer * .04) continue;
          g.fillStyle = random() > .46 ? 'rgba(245,203,136,' + (.20 + random() * .55) + ')' :
            'rgba(171,202,215,' + (.23 + random() * .44) + ')';
          g.fillRect(xx, y, col * (.34 + random() * .25), 1.5 + layer * .55);
        }
      }
      x += width + 1 + random() * 11;
    }
  }
  // Elephant Mountain ridge silhouette behind Xinyi District
  g.fillStyle = '#223346';
  g.beginPath();
  g.moveTo(0, 910);
  g.quadraticCurveTo(520, 740, 1080, 825);
  g.quadraticCurveTo(1750, 725, 2320, 810);
  g.quadraticCurveTo(2800, 745, 3200, 880);
  g.lineTo(3200, 1000);
  g.lineTo(0, 1000);
  g.closePath();
  g.fill();

  function taipei101(cx: number, baseBottom = 1000) {
    // Base pedestal
    g.fillStyle = '#2d4757';
    g.fillRect(cx - 42, baseBottom - 160, 84, 160);
    g.fillStyle = 'rgba(10, 26, 40, 0.35)';
    g.fillRect(cx + 12, baseBottom - 160, 30, 160);

    // 8 stacked inverted-trapezoid bamboo segments
    let y = baseBottom - 160;
    const segH = 44;
    for (let i = 0; i < 8; i++) {
      const botW = 62 - i * 1.1;
      const topW = 74 - i * 1.1;
      const yTop = y - segH;
      g.fillStyle = '#36606f';
      g.beginPath();
      g.moveTo(cx - botW / 2, y);
      g.lineTo(cx - topW / 2, yTop);
      g.lineTo(cx + topW / 2, yTop);
      g.lineTo(cx + botW / 2, y);
      g.closePath();
      g.fill();

      // Shaded right edge + glowing teal rim
      g.fillStyle = 'rgba(9, 25, 38, 0.4)';
      g.beginPath();
      g.moveTo(cx + botW * 0.14, y);
      g.lineTo(cx + topW * 0.14, yTop);
      g.lineTo(cx + topW / 2, yTop);
      g.lineTo(cx + botW / 2, y);
      g.closePath();
      g.fill();

      g.fillStyle = '#89dfd0';
      g.fillRect(cx - topW / 2, yTop, topW, 2.2);
      for (let yy = yTop + 6; yy < y - 4; yy += 6) {
        for (let xx = cx - botW * 0.38; xx < cx + botW * 0.38; xx += 6) {
          g.fillStyle = random() < 0.45 ? 'rgba(245, 214, 148, 0.72)' : 'rgba(148, 224, 214, 0.32)';
          g.fillRect(xx, yy, 3, 2);
        }
      }
      y = yTop;
    }
    // Gold coin emblem near the middle tier
    g.fillStyle = '#f2c879';
    g.beginPath();
    g.arc(cx, baseBottom - 360, 6, 0, Math.PI * 2);
    g.fill();

    // Crown & tall spire with red aviation beacon
    g.fillStyle = '#3c6876';
    g.fillRect(cx - 19, y - 34, 38, 34);
    g.fillRect(cx - 10, y - 54, 20, 20);
    g.fillStyle = '#a4e8db';
    g.fillRect(cx - 2.2, y - 134, 4.4, 82);
    g.fillStyle = '#ff6b63';
    g.fillRect(cx - 2.5, y - 138, 5, 5);
  }

  function nanshanPlaza(x: number, top: number, w: number) {
    g.fillStyle = '#31455c';
    g.beginPath();
    g.moveTo(x, 1000);
    g.lineTo(x + w * 0.12, top);
    g.lineTo(x + w * 0.88, top + 58);
    g.lineTo(x + w, 1000);
    g.closePath();
    g.fill();
    g.fillStyle = '#8ec5d6';
    g.fillRect(x + w * 0.14, top + 6, w * 0.12, 990 - top);
    for (let yy = top + 28; yy < 960; yy += 8) {
      for (let xx = x + w * 0.22; xx < x + w * 0.82; xx += 7) {
        if (random() < 0.38) {
          g.fillStyle = 'rgba(235, 208, 152, 0.55)';
          g.fillRect(xx, yy, 2.5, 2);
        }
      }
    }
  }

  function xinyiTower(x: number, top: number, w: number) {
    g.fillStyle = '#303f55';
    g.fillRect(x, top, w, 1000 - top);
    g.fillStyle = 'rgba(8, 22, 40, 0.42)';
    g.fillRect(x + w * 0.7, top, w * 0.3, 1000 - top);
    g.fillStyle = '#8fc4d2';
    g.fillRect(x, top, w * 0.72, 2.5);
    for (let yy = top + 8; yy < 960; yy += 7) {
      for (let xx = x + 4; xx < x + w - 4; xx += 6) {
        g.fillStyle = random() < 0.35 ? 'rgba(242, 206, 142, 0.78)' : 'rgba(136, 174, 192, 0.3)';
        g.fillRect(xx, yy, 2.6, 2);
      }
    }
  }

  xinyiTower(940, 445, 58);
  nanshanPlaza(1340, 445, 68);
  taipei101(1570, 1000);
  xinyiTower(2440, 455, 62);
  return canvas;
}

function plot(g: CanvasRenderingContext2D, prices: number[], x: number, y: number, w: number, h: number, color: string) {
  g.strokeStyle = '#263742'; g.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    g.beginPath(); g.moveTo(x, y + i * h / 5); g.lineTo(x + w, y + i * h / 5); g.stroke();
  }
  for (let i = 0; i < 9; i++) {
    g.beginPath(); g.moveTo(x + w * i / 8, y); g.lineTo(x + w * i / 8, y + h); g.stroke();
  }
  if (prices.length < 1) return;
  const min = Math.min(...prices), max = Math.max(...prices), span = Math.max(.001, max - min);
  const points = prices.map((p, i) => [
    x + i * w / Math.max(1, prices.length - 1),
    y + h - h * (.12 + (p - min) / span * .76),
  ]);
  g.beginPath(); g.moveTo(points[0]![0]!, y + h);
  for (const [xx, yy] of points) g.lineTo(xx!, yy!);
  g.lineTo(points[points.length - 1]![0]!, y + h); g.closePath();
  const fill = g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, color + '55'); fill.addColorStop(1, color + '04');
  g.fillStyle = fill; g.fill();
  g.beginPath(); g.strokeStyle = color; g.lineWidth = 3;
  points.forEach(([xx, yy], i) => i ? g.lineTo(xx!, yy!) : g.moveTo(xx!, yy!));
  g.stroke();
  const last = points[points.length - 1]!;
  g.beginPath(); g.arc(last[0]!, last[1]!, 3, 0, 2 * Math.PI);
  g.fillStyle = color; g.fill();
}

function synthesizeSeries(ticker: string, price: number, changePct = 0): number[] {
  let seed = 0;
  for (let i = 0; i < ticker.length; i++) seed = (Math.imul(seed, 31) + ticker.charCodeAt(i)) >>> 0;
  const base = changePct > -95 ? price / (1 + changePct / 100) : price;
  const pts: number[] = [];
  for (let k = 0; k < 18; k++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const t = k / 17;
    const wave = Math.sin(k * 0.72 + (seed % 11)) * 0.008 + ((seed / 4294967296) - 0.5) * 0.006;
    const interp = base + (price - base) * t;
    pts.push(Math.max(0.01, Math.round(interp * (1 + wave * (1 - t * 0.4)) * 100) / 100));
  }
  pts[pts.length - 1] = price;
  return pts;
}

function paintTickerScreen(
  canvas: HTMLCanvasElement,
  ticker: string,
  headerLeft: string,
  accentColor: string,
  highlighted: boolean,
  quotes: Record<string, Quote>,
  histories: Record<string, number[]>,
) {
  const g = canvas.getContext('2d')!;
  const W = 704;
  const H = 396;
  g.save();
  if (canvas.width !== W || canvas.height !== H) {
    g.scale(canvas.width / W, canvas.height / H);
  }

  const tw = isTwSymbol(ticker);
  const twInfo = tw ? getTwInstrument(ticker) : undefined;
  const shownTicker = tw && twInfo && twInfo.kind === 'stock'
    ? `${displaySymbol(ticker)} ${twInfo.name}`
    : displaySymbol(ticker);
  const q = quotes[ticker];

  const pct = q?.change;
  const hasPct = pct !== undefined && Number.isFinite(pct);
  const pctStr = hasPct ? (pct! >= 0 ? '+' : '−') + Math.abs(pct!).toFixed(2) + '%' : '—';
  // 台股紅漲綠跌，美股綠漲紅跌
  const upTone = tw ? '#ff8278' : '#6fe6b2';
  const downTone = tw ? '#6fe6b2' : '#ff8278';
  const pctColor = !hasPct ? '#9cb2bd' : pct! >= 0 ? upTone : downTone;
  const pctBg = !hasPct
    ? '#162833'
    : (tw ? (pct! >= 0 ? '#4e1d1e' : '#133c2e') : (pct! >= 0 ? '#133c2e' : '#4e1d1e'));
  const chartColor = hasPct ? pctColor : accentColor;

  g.fillStyle = '#0a151c'; g.fillRect(0, 0, W, H);
  g.fillStyle = highlighted ? '#1d2d36' : '#132630'; g.fillRect(0, 0, W, 30);
  g.fillStyle = accentColor; g.fillRect(0, 0, 6, 30);

  const label = (str: string, x: number, y: number, size: number, ink: string, bold = false, right = false) => {
    g.textAlign = right ? 'right' : 'left';
    g.fillStyle = ink;
    g.font = (bold ? 'bold ' : '') + size + 'px Consolas, "Microsoft JhengHei", monospace';
    g.fillText(str, x, y);
    g.textAlign = 'left';
  };

  label(headerLeft, 15, 20, 14, highlighted ? '#ffd7a8' : '#cde5e9', true);
  label(tw ? 'TW / TWD' : 'US / USD', W - 16, 20, 13, accentColor, false, true);

  const rawSeries = (q && histories[ticker]?.length && histories[ticker]!.length >= 2)
    ? histories[ticker]!
    : (q?.history && q.history.length >= 2)
      ? q.history
      : (q && Number.isFinite(q.price) && q.price > 0)
        ? synthesizeSeries(ticker, q.price, q.change ?? 0)
        : [];

  if (q?.referenceOnly) {
    label(shownTicker, 24, 94, tw ? 40 : 46, '#e7f3f2', true);
    label((tw ? 'NT$' : '$') + q.price.toFixed(2), 24, 168, 50, '#f3fbf9', true);
    if (hasPct) {
      g.font = 'bold 34px Consolas, monospace';
      const bw = g.measureText(pctStr).width + 26;
      g.fillStyle = pctBg; g.fillRect(24, 188, bw, 46);
      g.strokeStyle = pctColor; g.lineWidth = 1.5; g.strokeRect(24, 188, bw, 46);
      label(pctStr, 37, 222, 34, pctColor, true);
    } else {
      label('CHG —', 24, 220, 28, '#94a8b4', true);
    }
    if (rawSeries.length > 1) plot(g, rawSeries, 352, 66, W - 376, 182, chartColor);
    label((q.marketDate || 'RECENT CLOSE') + (tw ? '  /  TAIPEI' : '  /  US EASTERN'), 24, 298, 22, '#c1d3da');
    g.fillStyle = '#20343f'; g.fillRect(0, H - 48, W, 1);
    label(q.source || (tw ? 'TW EQUITIES' : 'US EQUITIES'), 24, H - 21, 14, accentColor);
    label('CLOSING PRICE', W - 20, H - 21, 14, '#b9c9cd', false, true);
    g.restore();
    return;
  }

  label(shownTicker, 18, 74, tw ? 34 : 38, '#eef7f6', true);
  label(
    q && q.time ? (tw ? tpeClock.format(q.time) + ' TPE' : etClock.format(q.time) + ' ET') : 'LIVE QUOTE',
    W - 18, 70, 15, '#94aab6', false, true,
  );
  label(q ? (tw ? 'NT$' : '$') + q.price.toFixed(2) : '—', 18, 120, 34, '#f3fbf9', true);

  // 右側醒目今日漲跌 % 數膠囊標籤
  g.font = 'bold 30px Consolas, monospace';
  const badgeText = hasPct ? pctStr : '0.00%';
  const bw = Math.max(126, g.measureText(hasPct ? pctStr : badgeText).width + 26);
  g.fillStyle = pctBg;
  g.fillRect(W - 18 - bw, 87, bw, 42);
  g.strokeStyle = pctColor;
  g.lineWidth = 1.5;
  g.strokeRect(W - 18 - bw, 87, bw, 42);
  label(pctStr, W - 31, 118, 30, pctColor, true, true);

  plot(g, rawSeries, 18, 142, W - 36, H - 202, chartColor);
  g.fillStyle = '#20343f'; g.fillRect(0, H - 48, W, 1);
  label(q?.source || 'LIVE FEED', 18, H - 21, 14, accentColor);
  if (q) label('TODAY %  /  LAST TRADE', W - 18, H - 21, 13, '#8ba0ab', false, true);
  g.restore();
}

function paintDisplay(canvas: HTMLCanvasElement, slot: number, quotes: Record<string, Quote>, histories: Record<string, number[]>, selected: string) {
  const isTwMode = isTwSymbol(selected);
  const tickers = resolveMonitorTickers(isTwMode ? TW_MONITOR_SYMBOLS : US_MONITOR_SYMBOLS, selected);
  const ticker = tickers[slot] ?? selected;
  const isSelected = ticker === selected;
  const color = isSelected ? '#ffb86d' : (slot % 3 === 0 ? '#80becf' : slot % 3 === 2 ? '#9fcab8' : '#88ecc9');
  const q = quotes[ticker];
  const headerLeft = (q?.referenceOnly ? 'HX / SESSION CLOSE' : 'HX / EQUITIES') + (isSelected ? '  ★ FOCUS' : '');
  paintTickerScreen(canvas, ticker, headerLeft, color, isSelected, quotes, histories);
}

function isChainVisible(obj: THREE.Object3D | null): boolean {
  let cursor = obj;
  while (cursor) {
    if (!cursor.visible) return false;
    cursor = cursor.parent;
  }
  return true;
}

// Software fallback projector for browsers with WebGL disabled. Supports dynamic visibility
// across scenes and moving NPC/prop transforms.
function canvasProjector(surface: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const g = surface.getContext('2d', {alpha:false})!;
  type LocalVertex = {point: THREE.Vector3; u: number; v: number};
  type StaticFace = {kind: 'static'; owner: THREE.Object3D; vertices: LocalVertex[]; normal: THREE.Vector3; color: string; image?: HTMLCanvasElement; twoSided: boolean};
  type DynamicFace = {kind: 'dynamic'; owner: THREE.Mesh; vertices: LocalVertex[]; localNormal: THREE.Vector3; mat: THREE.Material; twoSided: boolean};
  type ViewPoint = {x:number; y:number; z:number; u:number; v:number};

  const staticFaces: StaticFace[] = [];
  const dynamicFaces: DynamicFace[] = [];
  const light = new THREE.Vector3(-.45, .85, .32).normalize();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), model = new THREE.Matrix4();
  const normalMat = new THREE.Matrix3();
  const w0 = new THREE.Vector3(), w1 = new THREE.Vector3(), w2 = new THREE.Vector3(), wn = new THREE.Vector3();

  scene.updateMatrixWorld(true);
  scene.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const mat = object.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
    if (mat.transparent) return;
    const geometry = object.geometry, pos = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
    if (!pos) return;
    const ids = geometry.getIndex();
    const twoSided = mat.side === THREE.DoubleSide;

    if (object instanceof THREE.InstancedMesh) {
      const image = mat.map?.image instanceof HTMLCanvasElement ? mat.map.image : undefined;
      for (let instance = 0; instance < object.count; instance++) {
        model.copy(object.matrixWorld);
        const local = new THREE.Matrix4();
        object.getMatrixAt(instance, local);
        model.multiply(local);
        const vertices: LocalVertex[] = [];
        for (let i = 0; i < pos.count; i++) vertices.push({
          point: new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(model),
          u: uv ? uv.getX(i) : 0, v: uv ? 1 - uv.getY(i) : 0,
        });
        for (let i = 0; i < (ids?.count ?? pos.count); i += 3) {
          const vs = [0,1,2].map(offset => vertices[ids ? ids.getX(i + offset) : i + offset]!);
          const normal = a.subVectors(vs[1]!.point, vs[0]!.point).cross(b.subVectors(vs[2]!.point, vs[0]!.point)).clone().normalize();
          const tint = mat.color.clone();
          if (!(mat instanceof THREE.MeshBasicMaterial)) tint.multiplyScalar(.64 + Math.max(0, normal.dot(light)) * .93);
          staticFaces.push({kind:'static', owner: object, vertices: vs, normal, color: tint.getStyle(), image, twoSided});
        }
      }
      return;
    }

    const vertices: LocalVertex[] = [];
    for (let i = 0; i < pos.count; i++) vertices.push({
      point: new THREE.Vector3().fromBufferAttribute(pos, i),
      u: uv ? uv.getX(i) : 0, v: uv ? 1 - uv.getY(i) : 0,
    });
    for (let i = 0; i < (ids?.count ?? pos.count); i += 3) {
      const vs = [0,1,2].map(offset => vertices[ids ? ids.getX(i + offset) : i + offset]!);
      const localNormal = a.subVectors(vs[1]!.point, vs[0]!.point).cross(b.subVectors(vs[2]!.point, vs[0]!.point)).clone().normalize();
      dynamicFaces.push({kind:'dynamic', owner: object, vertices: vs, localNormal, mat, twoSided});
    }
  });

  return () => {
    const w = surface.width, h = surface.height;
    if (w <= 0 || h <= 0) return;
    const focal = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const bgHex = scene.background instanceof THREE.Color ? '#' + scene.background.getHexString() : '#344661';
    g.fillStyle = bgHex; g.fillRect(0, 0, w, h);
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    const m = camera.matrixWorldInverse.elements;
    const queue: {points:ViewPoint[]; depth:number; color:string; image?:HTMLCanvasElement}[] = [];

    const pushProjected = (
      p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3,
      u0: number, v0: number, u1: number, v1: number, u2: number, v2: number,
      normal: THREE.Vector3, color: string, image: HTMLCanvasElement | undefined, twoSided: boolean,
    ) => {
      if (!twoSided && a.subVectors(camera.position, p0).dot(normal) <= 0) return;
      const pts = [
        {p: p0, u: u0, v: v0},
        {p: p1, u: u1, v: v1},
        {p: p2, u: u2, v: v2},
      ];
      const vertices = pts.map(({p, u, v}) => {
        const {x, y, z} = p;
        return {
          x: m[0]*x + m[4]*y + m[8]*z + m[12],
          y: m[1]*x + m[5]*y + m[9]*z + m[13],
          z: -(m[2]*x + m[6]*y + m[10]*z + m[14]),
          u, v,
        };
      });
      const clipped: ViewPoint[] = [];
      for (let i = 0; i < 3; i++) {
        const p = vertices[i]!, q = vertices[(i + 1) % 3]!;
        if (p.z >= .035) clipped.push({...p});
        if ((p.z >= .035) === (q.z >= .035)) continue;
        const fraction = (.035 - p.z) / (q.z - p.z);
        clipped.push({
          x: p.x + (q.x - p.x) * fraction,
          y: p.y + (q.y - p.y) * fraction,
          z: .035,
          u: p.u + (q.u - p.u) * fraction,
          v: p.v + (q.v - p.v) * fraction,
        });
      }
      if (clipped.length < 3) return;
      let depth = 0;
      for (const p of clipped) {
        depth += p.z;
        p.x = w * .5 + p.x * focal / p.z;
        p.y = h * .5 - p.y * focal / p.z;
      }
      if (clipped.every(p => p.x < 0) || clipped.every(p => p.x > w) || clipped.every(p => p.y < 0) || clipped.every(p => p.y > h)) return;
      queue.push({points: clipped, depth: depth / clipped.length, color, image});
    };

    for (const face of staticFaces) {
      if (!isChainVisible(face.owner)) continue;
      const [va, vb, vc] = face.vertices;
      pushProjected(va!.point, vb!.point, vc!.point, va!.u, va!.v, vb!.u, vb!.v, vc!.u, vc!.v, face.normal, face.color, face.image, face.twoSided);
    }

    const visCache = new Map<THREE.Object3D, boolean>();
    for (const face of dynamicFaces) {
      let visible = visCache.get(face.owner);
      if (visible === undefined) {
        visible = isChainVisible(face.owner);
        visCache.set(face.owner, visible);
      }
      if (!visible) continue;
      const mw = face.owner.matrixWorld;
      const [va, vb, vc] = face.vertices;
      w0.copy(va!.point).applyMatrix4(mw);
      w1.copy(vb!.point).applyMatrix4(mw);
      w2.copy(vc!.point).applyMatrix4(mw);
      normalMat.getNormalMatrix(mw);
      wn.copy(face.localNormal).applyMatrix3(normalMat).normalize();
      const mat = face.mat as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
      const tint = mat.color.clone();
      if (!(mat instanceof THREE.MeshBasicMaterial)) tint.multiplyScalar(.64 + Math.max(0, wn.dot(light)) * .93);
      const image = mat.map?.image instanceof HTMLCanvasElement ? mat.map.image : undefined;
      pushProjected(w0, w1, w2, va!.u, va!.v, vb!.u, vb!.v, vc!.u, vc!.v, wn, tint.getStyle(), image, face.twoSided);
    }

    queue.sort((first, second) => second.depth - first.depth);
    for (const {points, color, image} of queue) {
      g.beginPath(); g.moveTo(points[0]!.x, points[0]!.y);
      for (let i = 1; i < points.length; i++) g.lineTo(points[i]!.x, points[i]!.y);
      g.closePath();
      if (!image) { g.fillStyle = color; g.fill(); g.strokeStyle = color; g.lineWidth = .65; g.stroke(); continue; }
      for (let i = 1; i < points.length - 1; i++) {
        const [p, q, r] = [points[0]!, points[i]!, points[i + 1]!];
        const u1 = (q.u - p.u) * image.width, v1 = (q.v - p.v) * image.height;
        const u2 = (r.u - p.u) * image.width, v2 = (r.v - p.v) * image.height;
        const det = u1 * v2 - u2 * v1;
        if (Math.abs(det) < .0001) continue;
        const xx = ((q.x - p.x) * v2 - (r.x - p.x) * v1) / det;
        const xy = ((r.x - p.x) * u1 - (q.x - p.x) * u2) / det;
        const yx = ((q.y - p.y) * v2 - (r.y - p.y) * v1) / det;
        const yy = ((r.y - p.y) * u1 - (q.y - p.y) * u2) / det;
        g.save(); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.lineTo(r.x, r.y); g.closePath(); g.clip();
        g.setTransform(xx, yx, xy, yy, p.x - xx * p.u * image.width - xy * p.v * image.height, p.y - yx * p.u * image.width - yy * p.v * image.height);
        g.drawImage(image, 0, 0); g.restore();
      }
    }
  };
}

const SCENE_BG: Record<SceneId, number> = {
  floor: 0x344661,
  rooftop: 0x162238,
  taipei: 0x1b2842,
  yacht: 0x4ca0d6,
  park: 0x1b2430,
  er: 0xdbe7e8,
  mansion: 0x0d1526,
};

const SCENE_SPAWN: Record<SceneId, { pos: [number, number, number]; look: [number, number, number] }> = {
  floor: { pos: [.72, 1.55, 1.62], look: [-.17, 1.48, -1.35] },
  rooftop: { pos: [0, 1.55, 3.2], look: [0, 1.55, -4.8] },
  taipei: { pos: [0, 1.55, 7.2], look: [0, 1.85, -10.0] },
  yacht: { pos: [0, 1.55, 2.4], look: [0, 1.45, -3.5] },
  park: { pos: [-0.3, 1.55, 2.6], look: [0.4, 1.1, -1.5] },
  er: { pos: [0, 1.55, 2.35], look: [-0.35, 1.38, -1.65] },
  mansion: { pos: [0, 1.55, 4.15], look: [0, 1.15, -1.5] },
};

export function createRoom(container: HTMLElement, handlers: RoomHooks) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SCENE_BG.floor);
  const gpuCanvas = document.createElement('canvas');
  const context = gpuCanvas.getContext('webgl2', {antialias:true, powerPreference:'low-power'});
  let renderer: THREE.WebGLRenderer | undefined;
  if (context) {
    try { renderer = new THREE.WebGLRenderer({canvas:gpuCanvas,context}); } catch { /* Software projection below. */ }
  }
  if (renderer) {
    const coarse = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.35 : 1.7));
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  }
  const surface = renderer?.domElement ?? canvasOf(1, 1);
  Object.assign(surface.style, {display: 'block', width: '100%', height: '100%', outline: 'none', touchAction: 'none', cursor: 'grab'});
  surface.tabIndex = 0;
  surface.setAttribute('aria-label', '第一人稱交易室，點擊轉頭，WASD 移動，E 互動');
  container.appendChild(surface);
  const camera = new THREE.PerspectiveCamera(55, 1, .035, 120);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  const resources = new Set<{dispose: () => void}>();
  function keep<T extends {dispose: () => void}>(resource: T): T {
    resources.add(resource); return resource;
  }
  function material(color: number, roughness = .7, metalness = 0) {
    return keep(new THREE.MeshStandardMaterial({color, roughness, metalness}));
  }
  function unlit(color: number) { return keep(new THREE.MeshBasicMaterial({color})); }
  function texture(canvas: HTMLCanvasElement) {
    const map = keep(new THREE.CanvasTexture(canvas));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = renderer ? Math.min(renderer.capabilities.getMaxAnisotropy(), 4) : 1;
    return map;
  }
  const mesh = (geometry: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = scene) => {
    const object = new THREE.Mesh(keep(geometry), mat);
    object.position.set(x, y, z); parent.add(object); return object;
  };
  const unit = keep(new THREE.BoxGeometry(1, 1, 1));
  const boxBatches = new Map<THREE.Material, THREE.Matrix4[]>();
  const transform = new THREE.Object3D();
  function batchBox(x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material, ry = 0, rx = 0, rz = 0) {
    transform.position.set(x, y, z); transform.rotation.set(rx, ry, rz, 'YXZ');
    transform.scale.set(w, h, d); transform.updateMatrix();
    let batch = boxBatches.get(mat);
    if (!batch) {batch = []; boxBatches.set(mat, batch);}
    batch.push(transform.matrix.clone());
  }
  function worldBox(x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material, ry = 0, rx = 0, rz = 0, parent: THREE.Object3D = scene) {
    if (parent.name === 'scene-floor' && ry === 0 && rx === 0 && rz === 0) {
      batchBox(x, y, z, w, h, d, mat, ry, rx, rz);
      return new THREE.Mesh();
    }
    const obj = mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
    obj.rotation.set(rx, ry, rz, 'YXZ');
    return obj;
  }
  function rod(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, radius: number, mat: THREE.Material, parent: THREE.Object3D = scene) {
    const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2);
    const mid = a.clone().lerp(b, .5);
    const cylinder = mesh(new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 8), mat, mid.x, mid.y, mid.z, parent);
    cylinder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return cylinder;
  }

  scene.add(new THREE.HemisphereLight(0xe0edff, 0x736152, 1.55));
  const sun = new THREE.DirectionalLight(0xffdfc9, 2.05);
  sun.position.set(-4, 5, -5); scene.add(sun);
  const interior = new THREE.DirectionalLight(0xb9daee, 1.0);
  interior.position.set(1, 3, 5); scene.add(interior);

  const skyMap = texture(cityPainting());
  const skyWall = keep(new THREE.MeshBasicMaterial({map: skyMap, side: THREE.DoubleSide}));

  // Build expanded multi-scene world first so floor meshes go under world.groups.floor
  let floorGroup!: THREE.Group;
  const kit: RoomBuildKit = {
    keep,
    material,
    unlit,
    texture,
    mesh,
    box: worldBox,
    rod,
    canvasOf,
    skyWallMat: skyWall,
  };
  const world: DynamicWorldHandles = buildComedyWorlds(scene, kit);
  floorGroup = world.groups.floor;

  // Floor exterior skyline
  mesh(new THREE.PlaneGeometry(89, 24, 18, 3), skyWall, 0, 6.9, -33, floorGroup);
  const leftSky = mesh(new THREE.PlaneGeometry(90, 24, 18, 3), skyWall, -34, 6.9, -2, floorGroup);
  leftSky.rotation.y = Math.PI / 2;
  const rightSky = mesh(new THREE.PlaneGeometry(90, 24, 18, 3), skyWall, 34, 6.9, -2, floorGroup);
  rightSky.rotation.y = -Math.PI / 2;

  const black = material(0x18252e, .48, .29);
  const iron = material(0x334047, .43, .45);
  const paleIron = material(0x7a8180, .38, .44);
  const walnut = material(0x715341, .69);
  const deskEdge = material(0x503f33);
  const matte = material(0x263135, .95);
  const shell = material(0x20282c, .72);
  const keyboard = material(0x41484a);
  const teal = unlit(0x8dd4bb);
  const warmWhite = unlit(0xf5d9af);

  // Taiwan Single Market Board Group (shown when market === 'tw')
  const twBoardGroup = new THREE.Group();
  twBoardGroup.visible = false;
  floorGroup.add(twBoardGroup);
  const boardCanvas = canvasOf(2048, 630);
  const boardMap = texture(boardCanvas);
  mesh(new THREE.BoxGeometry(12.7, 3.40, .14), black, 0, 1.82, -13.56, twBoardGroup);
  mesh(new THREE.PlaneGeometry(12.5, 3.29), keep(new THREE.MeshBasicMaterial({ map: boardMap })),
    0, 1.82, -13.47, twBoardGroup);

  // US Panoramic 11-Sector Boards Wall Group (11 distinct LED boards for 11 GICS Sectors × Top 5 Stocks!)
  const usSectorWallGroup = new THREE.Group();
  usSectorWallGroup.visible = true;
  floorGroup.add(usSectorWallGroup);

  const sectorHeaderCanvas = canvasOf(1536, 68);
  {
    const hg = sectorHeaderCanvas.getContext('2d')!;
    hg.fillStyle = '#09151f';
    hg.fillRect(0, 0, 1536, 68);
    hg.fillStyle = '#46deb8';
    hg.fillRect(0, 64, 1536, 4);
    hg.fillStyle = '#ffd56b';
    hg.font = '700 26px "Microsoft JhengHei", system-ui, sans-serif';
    hg.fillText('🇺🇸 美股 S&P 500 十一大產業板塊巨幕  ·  11 GICS SECTORS  ×  TOP 5 LEADERS', 28, 44);
    hg.textAlign = 'right';
    hg.fillStyle = '#9ec5d6';
    hg.font = '600 20px Consolas, "Microsoft JhengHei", monospace';
    hg.fillText('按 E 放大檢視 55 檔成分股並直接點擊下單', 1508, 43);
  }
  mesh(new THREE.BoxGeometry(21.46, 0.34, 0.12), black, 0, 3.27, -13.55, usSectorWallGroup);
  mesh(
    new THREE.PlaneGeometry(21.3, 0.30),
    keep(new THREE.MeshBasicMaterial({ map: texture(sectorHeaderCanvas) })),
    0,
    3.27,
    -13.47,
    usSectorWallGroup,
  );

  const sectorDisplays: Array<{ canvas: HTMLCanvasElement; map: THREE.CanvasTexture }> = [];
  const initialSectors = usSectorBoardData();
  const secSpacing = 1.945;
  const secW = 1.84;
  const secH = 2.58;
  const secY = 1.76;
  for (let i = 0; i < US_SECTOR_BOARDS.length; i++) {
    const sx = (i - 5) * secSpacing;
    mesh(new THREE.BoxGeometry(secW + 0.055, secH + 0.06, 0.13), black, sx, secY, -13.56, usSectorWallGroup);
    const sc = canvasOf(448, 680);
    if (initialSectors[i]) paintSectorBoardPanel(sc, initialSectors[i]!);
    const sm = texture(sc);
    mesh(
      new THREE.PlaneGeometry(secW, secH),
      keep(new THREE.MeshBasicMaterial({ map: sm })),
      sx,
      secY,
      -13.47,
      usSectorWallGroup,
    );
    sectorDisplays.push({ canvas: sc, map: sm });
  }

  // Main Desk top, flush modesty panel, underframe and two rectangular steel legs.
  batchBox(-.07, .775, -.98, 3.36, .083, 1.27, walnut);
  batchBox(-.07, .726, -.98, 3.32, .025, 1.245, deskEdge);
  batchBox(-.07, .805, -.985, 2.57, .027, .93, matte);
  for (const x of [-1.5, 1.37]) {
    batchBox(x, .37, -1.0, .084, .70, .092, iron);
    batchBox(x, .071, -.97, .12, .09, 1.05, black);
    batchBox(x, .704, -.97, .13, .06, .99, iron);
  }
  batchBox(-.07, .62, -1.21, 2.93, .13, .067, black);
  batchBox(-.07, .49, -1.49, 2.75, .26, .035, shell);

  // 3x3 curved 9-monitor pro trader array (bottom 0..2, middle eye-level 3..5, top 6..8).
  const displays: Array<{canvas: HTMLCanvasElement; map: THREE.CanvasTexture}> = [];
  const colSpecs = [
    { x: -1.04, z: -1.27, w: .77, a: .27 },
    { x: -.17, z: -1.42, w: .84, a: .02 },
    { x: .70, z: -1.29, w: .77, a: -.25 },
  ];
  const rowSpecs = [
    { y: 1.09, h: .41, pitch: -.03 },
    { y: 1.535, h: .41, pitch: 0 },
    { y: 1.98, h: .41, pitch: .09 },
  ];
  for (const col of colSpecs) {
    // Tall steel column pole & weighted desk base supporting 3 vertically stacked monitors
    batchBox(col.x, 1.43, col.z - .048, .056, 1.22, .056, iron, col.a);
    batchBox(col.x, .834, col.z + .02, .34, .024, .22, iron, col.a);
  }
  rowSpecs.forEach(({y, h, pitch}, rowIdx) => {
    colSpecs.forEach(({x, z, w, a}, colIdx) => {
      const slot = rowIdx * 3 + colIdx;
      const mount = new THREE.Group();
      mount.position.set(x, y, z);
      mount.rotation.set(pitch, a, 0, 'YXZ');
      floorGroup.add(mount);
      mesh(new THREE.BoxGeometry(.12, .085, .048), iron, 0, 0, -.032, mount);
      mesh(new THREE.BoxGeometry(w + .028, h + .036, .046), shell, 0, -.004, 0, mount);
      mesh(new THREE.BoxGeometry(w + .008, h + .008, .005), black, 0, 0, .025, mount);
      const canvas = canvasOf(704, 396); paintDisplay(canvas, slot, {}, {}, 'AAPL');
      const map = texture(canvas);
      const screenMat = keep(new THREE.MeshBasicMaterial({map}));
      mesh(new THREE.PlaneGeometry(w, h), screenMat, 0, 0, .029, mount);
      mesh(new THREE.BoxGeometry(.018, .003, .004), teal, w * .43, -h / 2 - .011, .025, mount);
      displays.push({canvas, map});
    });
  });

  // Keyboard & mouse
  batchBox(-.18, .845, -.635, .681, .034, .229, black);
  for (let row = 0; row < 5; row++) for (let col = 0; col < 17; col++) {
    if (row === 4 && col >= 4 && col <= 8) continue;
    batchBox(-.481 + col * .037, .867, -.716 + row * .039, .031, .014, .032,
      (row === 0 && col === 0) || (col === 13 && row === 3) ? iron : keyboard);
  }
  batchBox(-.263, .867, -.56, .18, .014, .032, keyboard);
  const mouse = mesh(new THREE.SphereGeometry(1, 12, 10), keyboard, .365, .856, -.624, floorGroup);
  mouse.scale.set(.052, .029, .078); batchBox(.365, .884, -.646, .007, .004, .023, black);

  // Articulated brass task light, ceramic coffee cup and notebooks.
  const brass = material(0xb09764, .43, .36);
  const porcelain = material(0xc2bdb0, .23);
  const coffee = material(0x332c27);
  mesh(new THREE.CylinderGeometry(.105, .13, .035, 24), brass, -1.55, .841, -.79, floorGroup);
  rod(-1.55, .852, -.79, -1.55, 1.29, -.93, .014, brass, floorGroup);
  rod(-1.55, 1.29, -.93, -1.36, 1.42, -.77, .012, brass, floorGroup);
  const shade = mesh(new THREE.CylinderGeometry(.034, .088, .105, 24), brass, -1.35, 1.385, -.755, floorGroup);
  shade.rotation.z = .24;
  const bulb = mesh(new THREE.CylinderGeometry(.078, .078, .004, 20), warmWhite, -1.338, 1.334, -.755, floorGroup);
  bulb.rotation.z = .24;
  mesh(new THREE.CylinderGeometry(.05, .042, .092, 24), porcelain, .699, .873, -.742, floorGroup);
  mesh(new THREE.CylinderGeometry(.043, .043, .003, 24), coffee, .699, .92, -.742, floorGroup);
  const handle = mesh(new THREE.TorusGeometry(.025, .007, 7, 18), porcelain, .751, .873, -.742, floorGroup);
  handle.scale.x = .82;
  batchBox(1.19, .832, -.72, .245, .028, .18, material(0x52655c), -.15);
  batchBox(1.18, .855, -.716, .231, .016, .165, material(0xbfc3b2), -.09);
  batchBox(1.184, .869, -.716, .237, .011, .171, material(0x3b4950), -.09);
  rod(1.09, .881, -.72, 1.25, .881, -.69, .006, brass, floorGroup);

  // Luxury Desk Cosmetics unlocked via Career Shop (hidden by default)
  const gold24k = material(0xf2c249, 0.24, 0.85);
  const emeraldDial = material(0x166941, 0.3, 0.45);
  const obsidian = material(0x14171c, 0.3, 0.4);

  const goldKeyboardGroup = new THREE.Group();
  goldKeyboardGroup.visible = false;
  floorGroup.add(goldKeyboardGroup);
  mesh(new THREE.BoxGeometry(.695, .036, .242), gold24k, -.18, .85, -.635, goldKeyboardGroup);
  for (let col = 0; col < 15; col++) {
    mesh(new THREE.BoxGeometry(.032, .014, .18), unlit(0xffe785), -.44 + col * .038, .874, -.635, goldKeyboardGroup);
  }

  const rolexClockGroup = new THREE.Group();
  rolexClockGroup.position.set(-1.24, .82, -.66);
  rolexClockGroup.rotation.y = 0.28;
  rolexClockGroup.visible = false;
  floorGroup.add(rolexClockGroup);
  mesh(new THREE.BoxGeometry(.18, .028, .12), obsidian, 0, .014, 0, rolexClockGroup);
  const clockBezel = mesh(new THREE.CylinderGeometry(.088, .088, .042, 20), gold24k, 0, .115, 0, rolexClockGroup);
  clockBezel.rotation.x = Math.PI / 2;
  const clockFace = mesh(new THREE.CylinderGeometry(.068, .068, .046, 18), emeraldDial, 0, .115, 0, rolexClockGroup);
  clockFace.rotation.x = Math.PI / 2;
  mesh(new THREE.BoxGeometry(.012, .052, .008), gold24k, 0, .13, .026, rolexClockGroup);

  const goldBullGroup = new THREE.Group();
  goldBullGroup.position.set(1.16, .82, -.52);
  goldBullGroup.rotation.y = -0.34;
  goldBullGroup.visible = false;
  floorGroup.add(goldBullGroup);
  mesh(new THREE.BoxGeometry(.26, .036, .16), obsidian, 0, .018, 0, goldBullGroup);
  mesh(new THREE.BoxGeometry(.17, .095, .082), gold24k, -.01, .095, 0, goldBullGroup);
  mesh(new THREE.BoxGeometry(.075, .07, .072), gold24k, .088, .118, 0, goldBullGroup);
  mesh(new THREE.CylinderGeometry(.009, .012, .065, 8), gold24k, .112, .165, -.026, goldBullGroup).rotation.z = -0.45;
  mesh(new THREE.CylinderGeometry(.009, .012, .065, 8), gold24k, .112, .165, .026, goldBullGroup).rotation.z = -0.45;
  for (const [lx, lz] of [[-.07, -.026], [-.07, .026], [.045, -.026], [.045, .026]]) {
    mesh(new THREE.CylinderGeometry(.012, .01, .05, 8), gold24k, lx!, .048, lz!, goldBullGroup);
  }

  // Rolling chair
  const chairMat = material(0x35434a, .9);
  const chairX = 2.32, chairZ = -.15;
  batchBox(chairX, .49, chairZ, .53, .10, .49, chairMat, -.6);
  batchBox(chairX + .13, .78, chairZ - .20, .50, .51, .082, chairMat, -.6, -.09);
  rod(chairX, .12, chairZ, chairX, .47, chairZ, .035, iron, floorGroup);
  for (let i = 0; i < 5; i++) {
    const dx = Math.cos(i * 1.257) * .285, dz = Math.sin(i * 1.257) * .285;
    rod(chairX, .14, chairZ, chairX + dx, .076, chairZ + dz, .016, iron, floorGroup);
    mesh(new THREE.SphereGeometry(.038, 8, 8), black, chairX + dx, .044, chairZ + dz, floorGroup);
  }

  // Printer credenza and planted ficus
  batchBox(-3.92, .42, -3.07, 2.17, .75, .61, material(0x535650));
  batchBox(-3.92, .82, -3.07, 2.22, .048, .65, walnut);
  for (const x of [-4.64, -3.93, -3.21]) {
    batchBox(x, .44, -2.755, .68, .65, .035, matte);
    batchBox(x, .59, -2.726, .16, .018, .029, paleIron);
  }
  batchBox(-4.28, .972, -3.08, .49, .245, .37, shell);
  batchBox(-4.28, 1.103, -3.08, .48, .021, .36, iron);
  batchBox(-4.28, .984, -2.89, .37, .061, .025, black);
  batchBox(-4.10, 1.01, -2.874, .021, .009, .005, teal);
  const plantX = 3.83, plantZ = -3.69;
  mesh(new THREE.CylinderGeometry(.33, .25, .49, 24), material(0xb5aaa0), plantX, .25, plantZ, floorGroup);
  const stem = material(0x72694d), leaves = [material(0x526c55), material(0x475b4c), material(0x68806a)];
  rod(plantX, .43, plantZ, plantX + .09, 1.66, plantZ, .026, stem, floorGroup);
  const leafGeo = keep(new THREE.SphereGeometry(1, 9, 6));
  for (let i = 0; i < 32; i++) {
    const a = i * 2.399, radius = .20 + .12 * Math.sin(i * .9), height = .82 + i * .027;
    const x = plantX + Math.cos(a) * radius, z = plantZ + Math.sin(a) * radius;
    if (i % 3 === 0) rod(plantX, height - .2, plantZ, x, height, z, .008, stem, floorGroup);
    const leaf = mesh(leafGeo, leaves[i % 3]!, x, height, z, floorGroup);
    leaf.rotation.set(.42 * Math.sin(a), -a, .47 * Math.cos(a)); leaf.scale.set(.134, .045, .076);
  }

  // Contact shadows
  const shadowCanvas = canvasOf(96, 96), shadowG = shadowCanvas.getContext('2d')!;
  const smudge = shadowG.createRadialGradient(48, 48, 1, 48, 48, 47);
  smudge.addColorStop(0, 'rgba(0,6,12,.63)'); smudge.addColorStop(.58, 'rgba(0,6,12,.32)');
  smudge.addColorStop(1, 'rgba(0,6,12,0)'); shadowG.fillStyle = smudge; shadowG.fillRect(0, 0, 96, 96);
  const shadowMat = keep(new THREE.MeshBasicMaterial({map: texture(shadowCanvas), transparent: true, depthWrite: false}));
  for (const [x, z, w, d] of [
    [0, -.98, 4.05, 1.96],
    [chairX, chairZ, .98, .92],
    [plantX, plantZ, .97, .85],
    [-3.92, -3.07, 2.58, 1.2],
    [-5.6, -.85, 2.4, 1.25],
    [-5.6, 2.55, 2.4, 1.25],
    [-5.6, 6.05, 2.4, 1.25],
    [-5.6, 9.35, 2.5, 1.3],
    [2.95, -2.85, 1.45, .62],
    [-10.15, 2.6, 1.6, 1.25],
    [-10.1, 5.8, 1.65, 1.45],
    [7.42, -.65, 1.15, 2.55],
    [8.45, -.65, .82, 1.6],
    [10.66, .65, 1.05, 6.4],
    [-4.85, -9.6, 3.0, 1.75],
    [-4.85, -6.15, 3.0, 1.75],
    [4.85, -9.6, 3.0, 1.75],
    [4.85, -6.15, 3.0, 1.75],
  ]) {
    const shadow = mesh(new THREE.PlaneGeometry(w, d), shadowMat, x!, .009, z!, floorGroup);
    shadow.rotation.x = -Math.PI / 2;
  }

  // First-person 3D Weapon Viewmodel attached to camera before canvasProjector traversal
  const weaponRig = new THREE.Group();
  camera.add(weaponRig);

  const pistolGroup = new THREE.Group();
  pistolGroup.position.set(0.28, -0.24, -0.52);
  pistolGroup.visible = false;
  weaponRig.add(pistolGroup);
  const gunSteel = material(0x2a3137, 0.32, 0.72);
  const gunGripMat = material(0x4a3525, 0.75);
  mesh(new THREE.BoxGeometry(0.056, 0.065, 0.28), gunSteel, 0, 0.03, -0.06, pistolGroup);
  mesh(new THREE.BoxGeometry(0.036, 0.036, 0.09), black, 0, 0.032, -0.22, pistolGroup);
  const grip = mesh(new THREE.BoxGeometry(0.048, 0.135, 0.068), gunGripMat, 0, -0.055, 0.04, pistolGroup);
  grip.rotation.x = -0.26;
  mesh(new THREE.BoxGeometry(0.014, 0.016, 0.018), unlit(0xffcf63), 0, 0.07, -0.18, pistolGroup);
  const muzzleFlash = mesh(new THREE.SphereGeometry(0.065, 8, 8), unlit(0xffe26a), 0, 0.035, -0.27, pistolGroup);
  muzzleFlash.scale.set(1.0, 1.0, 1.7);
  muzzleFlash.visible = false;

  const knifeGroup = new THREE.Group();
  knifeGroup.position.set(0.31, -0.26, -0.47);
  knifeGroup.rotation.set(-0.22, -0.18, 0.14, 'YXZ');
  knifeGroup.visible = false;
  weaponRig.add(knifeGroup);
  mesh(new THREE.BoxGeometry(0.036, 0.145, 0.044), material(0xb52b27, 0.65), 0, -0.06, 0.05, knifeGroup);
  mesh(new THREE.BoxGeometry(0.065, 0.018, 0.095), material(0xcda655, 0.35, 0.65), 0, 0.015, 0.02, knifeGroup);
  // Broad classic Taipei watermelon machete blade
  mesh(new THREE.BoxGeometry(0.014, 0.36, 0.072), paleIron, 0, 0.20, -0.015, knifeGroup);
  mesh(new THREE.BoxGeometry(0.008, 0.35, 0.012), unlit(0xe5eef2), 0, 0.20, -0.055, knifeGroup);

  // First-person 3D YouBike 2.0 handlebar + wire basket attached to camera before canvasProjector traversal
  const ubikeRig = new THREE.Group();
  ubikeRig.position.set(0, -0.45, -0.66);
  ubikeRig.visible = false;
  camera.add(ubikeRig);

  const ubikeHandlebarGroup = new THREE.Group();
  ubikeRig.add(ubikeHandlebarGroup);
  const ybYellowMat = material(0xf6c91c, 0.35, 0.25);
  const ybWhiteMat = material(0xf3f5f1, 0.38, 0.15);
  const ybMetalMat = material(0xadb5bd, 0.35, 0.65);
  const ybGripMat = material(0x1b1e22, 0.72, 0.08);
  // Stem & horizontal handlebar
  rod(0, -0.18, 0.02, 0, 0.05, 0.0, 0.020, ybWhiteMat, ubikeHandlebarGroup);
  rod(-0.27, 0.06, 0.0, 0.27, 0.06, 0.0, 0.014, ybMetalMat, ubikeHandlebarGroup);
  mesh(new THREE.BoxGeometry(0.12, 0.036, 0.036), ybGripMat, -0.23, 0.06, 0.0, ubikeHandlebarGroup);
  mesh(new THREE.BoxGeometry(0.12, 0.036, 0.036), ybGripMat, 0.23, 0.06, 0.0, ubikeHandlebarGroup);
  // Center yellow YouBike 2.0 stem cap & display pod
  mesh(new THREE.BoxGeometry(0.065, 0.03, 0.055), ybYellowMat, 0, 0.078, -0.01, ubikeHandlebarGroup);
  mesh(new THREE.BoxGeometry(0.045, 0.012, 0.035), unlit(0x6de3b5), 0, 0.094, -0.01, ubikeHandlebarGroup);
  // Right-side silver bike bell
  const ubikeBellCap = mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.024, 12), ybMetalMat, 0.145, 0.088, 0.0, ubikeHandlebarGroup);
  // Front wire basket & signature yellow YouBike 2.0 badge plate
  mesh(new THREE.BoxGeometry(0.32, 0.014, 0.22), ybMetalMat, 0, -0.13, -0.19, ubikeHandlebarGroup);
  mesh(new THREE.BoxGeometry(0.32, 0.17, 0.014), ybMetalMat, 0, -0.045, -0.29, ubikeHandlebarGroup);
  mesh(new THREE.BoxGeometry(0.014, 0.17, 0.22), ybMetalMat, -0.155, -0.045, -0.19, ubikeHandlebarGroup);
  mesh(new THREE.BoxGeometry(0.014, 0.17, 0.22), ybMetalMat, 0.155, -0.045, -0.19, ubikeHandlebarGroup);
  mesh(new THREE.BoxGeometry(0.32, 0.022, 0.022), ybMetalMat, 0, 0.04, -0.085, ubikeHandlebarGroup);
  mesh(new THREE.BoxGeometry(0.24, 0.09, 0.016), ybYellowMat, 0, -0.045, -0.30, ubikeHandlebarGroup);

  // Commit instanced box batches inside floorGroup
  for (const [mat, matrices] of boxBatches) {
    const batch = new THREE.InstancedMesh(unit, mat, matrices.length);
    matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
    batch.computeBoundingSphere();
    floorGroup.add(batch);
    resources.add(batch);
  }

  const softwareRender = renderer ? undefined : canvasProjector(surface, scene, camera);
  let dirty = true, enabled = true, frame = 0, yaw = 0, pitch = 0;
  let prevTime = performance.now(), lookPointerId: number | null = null, lastX = 0, lastY = 0, travel = 0, hasMoved = false;
  let virtualMoveX = 0, virtualMoveY = 0;
  let currentScene: SceneId = 'floor';
  let currentTarget: RoomTarget = null;
  let lastSoftDraw = 0;

  // Comedy state & animation timers
  let comedyState: ComedyRoomState = {
    scene: 'floor',
    npcStates: {
      kevin: { id: 'kevin', name: '風控主管 Kevin', role: '背後靈風控', mood: 'nagging', prop: 'clipboard', line: '' },
      ahzhe: { id: 'ahzhe', name: '實習生 冥燈阿哲', role: '行走反指標', mood: 'neutral', prop: 'phone', line: '' },
      auntie: { id: 'auntie', name: '掃地阿姨 林姐', role: '隱藏大戶', mood: 'neutral', prop: 'mop', line: '' },
      kai: { id: 'kai', name: '量化工程師 爆肝阿凱', role: '模型失控中', mood: 'panic', prop: 'can', line: '' },
      senpai: { id: 'senpai', name: '天台吹風前輩', role: '1200 梯山頂冤魂', mood: 'neutral', prop: 'bento', line: '' },
      banini: { id: 'banini', name: '八年級股海女神 巴逆逆', role: '妖股反指標', mood: 'panic', prop: 'phone', line: '' },
      qingliu: { id: 'qingliu', name: '指數化傳教士 清流君', role: '只買大盤 ETF', mood: 'happy', prop: 'clipboard', line: '' },
      buffett: { id: 'buffett', name: '奧馬哈股神 巴菲特', role: '波克夏前十大滿倉', mood: 'happy', prop: 'can', line: '' },
      doctor: { id: 'doctor', name: '信義急診主治 陳醫師', role: '專治爆倉與折疊椅腦震盪', mood: 'nagging', prop: 'clipboard', line: '' },
      zhezhe: { id: 'zhezhe', name: '全台灣最強分析師 哲哲', role: '190吋折折新聞台本尊', mood: 'nagging', prop: 'phone', line: '' },
      boss: { id: 'boss', name: '董事長 Jenson', role: '華西街42F魚缸室掌門', mood: 'happy', prop: 'can', line: '' },
      butler: { id: 'butler', name: '私人管家 Sebastian', role: '信義區旋轉豪宅總管', mood: 'happy', prop: 'champagne', line: '' },
    },
    tickerText: '按 E 使用終端、敲木魚、擲硬幣或逛台北！',
    panicArmed: false,
    panicAlarmUntil: 0,
    caffeineLevel: 0,
    pnl: 0,
    holidayOpen: false,
    reducedMotion: false,
  };
  let woodfishAnimUntil = 0;
  let coinAnimUntil = 0;
  let champagneAnimUntil = 0;
  let clawAnimUntil = 0;
  let chiikawaAnimUntil = 0;
  let currentWeapon: WeaponId = 'none';
  let pistolAnimUntil = 0;
  let muzzleUntil = 0;
  let knifeAnimUntil = 0;
  let lastAttackAt = 0;
  let raidActive = false;
  let playerHp = 100;
  let knockdownUntil = 0;
  let combatDamageMult = 1;
  let combatDamageTakenMult = 1;
  let ridingBike = false;
  let bikeParked = false;
  let bikeSpeed = 0;
  let bikeSteerVisual = 0;
  let bikePedalPhase = 0;
  let bikeBellAnimUntil = 0;
  let lastReportedBikeKey = '';
  let baseFov = 54;

  function reportBikeState(force = false) {
    const speedKmh = ridingBike ? Math.round(Math.abs(bikeSpeed) * 3.6) : 0;
    const key = `${ridingBike ? 1 : 0}|${bikeParked ? 1 : 0}|${speedKmh}`;
    if (!force && key === lastReportedBikeKey) return;
    lastReportedBikeKey = key;
    handlers.onBikeStateChange?.({ riding: ridingBike, speedKmh, parked: bikeParked });
  }

  const keys = new Set<string>();
  const controller = new AbortController();
  const listen = {signal: controller.signal};
  const tmpSpotPos = new THREE.Vector3();
  const lookDir = new THREE.Vector3();
  const toSpot = new THREE.Vector3();

  function spotPosition(spot: InteractSpot): THREE.Vector3 {
    if (spot.anchor) {
      spot.anchor.getWorldPosition(tmpSpotPos);
      tmpSpotPos.y += spot.yOffset ?? 0;
      return tmpSpotPos;
    }
    return tmpSpotPos.set(spot.x, spot.y, spot.z);
  }

  function findTarget(): RoomTarget {
    camera.getWorldDirection(lookDir);
    let best: { spot: InteractSpot; score: number } | null = null;
    for (const spot of world.spots) {
      if (spot.scene !== currentScene || spot.id === 'terminal') continue;
      if (spot.id === 'ubike-parked' && (!world.parkedPlayerBike.visible || ridingBike)) continue;
      const p = spotPosition(spot);
      const dist = camera.position.distanceTo(p);
      if (dist > spot.radius) continue;
      toSpot.subVectors(p, camera.position).normalize();
      const dot = lookDir.dot(toSpot);
      if (dot < 0.72) continue;
      const score = dot - dist * 0.06;
      if (!best || score > best.score) best = { spot, score };
    }
    if (best) return { id: best.spot.id, label: best.spot.label };

    if (currentScene === 'floor') {
      const nearDesk = camera.position.z >= -1.0 && camera.position.z <= 1.73 && Math.abs(camera.position.x + .07) < 1.98;
      if (nearDesk) return { id: 'terminal', label: '使用交易終端' };
      const termSpot = world.spots.find(s => s.id === 'terminal');
      if (termSpot) {
        const p = spotPosition(termSpot);
        const dist = camera.position.distanceTo(p);
        toSpot.subVectors(p, camera.position).normalize();
        if (dist <= termSpot.radius && lookDir.dot(toSpot) > 0.78) {
          return { id: 'terminal', label: '使用交易終端' };
        }
      }
    }
    return null;
  }

  function updateTarget() {
    const next = findTarget();
    if (next?.id === currentTarget?.id && next?.label === currentTarget?.label) return;
    currentTarget = next;
    handlers.onTargetChange(next);
  }

  function applySceneSpawn(sceneId: SceneId) {
    currentScene = sceneId;
    if (sceneId !== 'taipei' && (ridingBike || bikeParked)) {
      ridingBike = false;
      bikeParked = false;
      bikeSpeed = 0;
      bikeSteerVisual = 0;
      ubikeRig.visible = false;
      world.parkedPlayerBike.visible = false;
      if (camera.fov !== baseFov) {
        camera.fov = baseFov;
        camera.updateProjectionMatrix();
      }
      reportBikeState(true);
    }
    for (const id of ['floor', 'rooftop', 'taipei', 'yacht', 'park', 'er', 'mansion'] as const) {
      world.groups[id].visible = id === sceneId;
    }
    scene.background = new THREE.Color(SCENE_BG[sceneId]);
    const spawn = SCENE_SPAWN[sceneId];
    camera.position.set(spawn.pos[0], spawn.pos[1], spawn.pos[2]);
    camera.lookAt(spawn.look[0], spawn.look[1], spawn.look[2]);
    yaw = camera.rotation.y;
    pitch = camera.rotation.x;
    dirty = true;
    keys.clear();
    virtualMoveX = 0;
    virtualMoveY = 0;
    lookPointerId = null;
    updateTarget();
  }
  applySceneSpawn('floor');

  function resize() {
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    if (renderer) renderer.setSize(w, h, false);
    else {surface.width = Math.round(w); surface.height = Math.round(h);}
    dirty = true; camera.aspect = w / h;
    baseFov = camera.aspect < 1.1 ? 67 : 54;
    camera.fov = baseFov; camera.updateProjectionMatrix();
  }
  const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(container); resize();
  const ownsLock = () => document.pointerLockElement === surface;
  function rotate(dx: number, dy: number, sensitivity = .0021) {
    yaw -= dx * sensitivity; pitch = THREE.MathUtils.clamp(pitch - dy * sensitivity, -1.18, 1.11);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    updateTarget();
    dirty = true;
  }
  surface.addEventListener('pointerdown', event => {
    if (!enabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (ownsLock()) {
      if (currentWeapon !== 'none' || raidActive) handlers.onAttackInput?.();
      return;
    }
    if (lookPointerId !== null) return;
    surface.focus({preventScroll:true}); lookPointerId = event.pointerId; hasMoved = false; lastX = event.clientX; lastY = event.clientY;
    try { surface.setPointerCapture(event.pointerId); } catch { /* Ignore capture fallback. */ }
    surface.style.cursor = 'grabbing';
  }, listen);
  surface.addEventListener('pointermove', event => {
    if (!enabled || event.pointerId !== lookPointerId || ownsLock()) return;
    const dx = event.clientX - lastX, dy = event.clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 1) hasMoved = true;
    const sensitivity = event.pointerType === 'touch' ? .0036 : .0021;
    rotate(dx, dy, sensitivity); lastX = event.clientX; lastY = event.clientY;
  }, listen);
  surface.addEventListener('pointerup', event => {
    if (event.pointerId !== lookPointerId) return;
    const click = !hasMoved;
    lookPointerId = null; surface.style.cursor = 'grab';
    if (surface.hasPointerCapture(event.pointerId)) surface.releasePointerCapture(event.pointerId);
    if (enabled && click && event.pointerType === 'mouse' && surface.requestPointerLock) {
      try { const result = surface.requestPointerLock(); if (result) result.catch(() => {}); } catch { /* Mouse drag remains available. */ }
    }
  }, listen);
  surface.addEventListener('pointercancel', event => {
    if (event.pointerId === lookPointerId) {
      lookPointerId = null;
      surface.style.cursor = 'grab';
    }
  }, listen);
  document.addEventListener('mousemove', event => {if (enabled && ownsLock()) rotate(event.movementX, event.movementY);}, listen);
  document.addEventListener('pointerlockchange', () => {keys.clear(); handlers.onLookMode(ownsLock());}, listen);
  const editable = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  window.addEventListener('keydown', event => {
    if (!enabled || editable(event.target) || event.altKey || event.metaKey || event.ctrlKey) return;
    if (['KeyW','KeyA','KeyS','KeyD'].includes(event.code)) {keys.add(event.code); event.preventDefault();}
    if (event.code === 'KeyE' && !event.repeat && currentTarget) {
      event.preventDefault();
      handlers.onInteract(currentTarget.id);
    }
  }, listen);
  window.addEventListener('keyup', event => {keys.delete(event.code);}, listen);
  window.addEventListener('blur', () => {keys.clear(); virtualMoveX = 0; virtualMoveY = 0; lookPointerId = null;}, listen);
  document.addEventListener('visibilitychange', () => {if (document.hidden) { keys.clear(); virtualMoveX = 0; virtualMoveY = 0; lookPointerId = null; }}, listen);

  function canStand(x: number, z: number): boolean {
    if (currentScene === 'floor') {
      if (x < -10.78 || x > 10.78 || z < -13.28 || z > 11.48) return false;
      // Main desk
      if (x > -1.92 && x < 1.78 && z > -1.80 && z < -.15) return false;
      // Printer credenza
      if (x > -5.21 && x < -2.64 && z > -3.55 && z < -2.61) return false;
      // Quant Kai's desk & 3 Rival Trader desks + Weapon Rack
      if (x > -6.80 && x < -4.40 && z > -1.65 && z < -.10) return false;
      if (x > -7.08 && x < -4.12 && z > 1.85 && z < 3.25) return false;
      if (x > -6.80 && x < -4.40 && z > 5.35 && z < 6.75) return false;
      if (x > -7.10 && x < -4.10 && z > 8.65 && z < 10.10) return false;
      if (x > 2.25 && x < 3.65 && z > -3.22 && z < -2.42) return false;
      // 4 Island Trading Pods + 2 Standing Floor Brokers in North Pit
      if (Math.abs(x + 4.85) < 1.52 && (Math.abs(z + 9.6) < 1.05 || Math.abs(z + 6.15) < 1.05)) return false;
      if (Math.abs(x - 4.85) < 1.52 && (Math.abs(z + 9.6) < 1.05 || Math.abs(z + 6.15) < 1.05)) return false;
      if (Math.hypot(x + 2.28, z + 7.55) <= .48 || Math.hypot(x - 2.28, z + 7.55) <= .48) return false;
      // Pantry espresso counter
      if (x > -11.0 && x < -9.25 && z > 1.95 && z < 3.25) return false;
      // Golden Bull Altar
      if (x > -11.0 && x < -9.15 && z > 5.05 && z < 6.55) return false;
      // East News Media Console + Viewing Lounge Sofa + Coffee Table
      if (x > 10.05 && z > -2.65 && z < 3.95) return false;
      if (x > 6.82 && x < 7.98 && z > -1.95 && z < .65) return false;
      if (x > 8.05 && x < 8.85 && z > -1.48 && z < .18) return false;
      // Boss office front & west partitions (doorway open z ∈ [5.55, 7.35])
      if (x > 5.92 && z > 4.72 && z < 5.28) return false;
      if (x > 5.92 && x < 6.48 && z > 4.95 && z < 5.62) return false;
      if (x > 5.92 && x < 6.48 && z > 7.28) return false;
      if (Math.hypot(x - 7.35, z - 9.8) <= .58) return false;
      if (Math.hypot(x - 9.65, z - 7.4) <= .52) return false;
      if (Math.hypot(x - 9.45, z - 2.25) <= .48) return false;
      return Math.hypot(x - chairX, z - chairZ) > .48 && Math.hypot(x - plantX, z - plantZ) > .46;
    }
    if (currentScene === 'rooftop') {
      if (x < -5.55 || x > 5.55 || z < -4.38 || z > 4.85) return false;
      if (x > 2.7 && z > 0.6 && z < 3.0) return false;
      if (Math.hypot(x - 2.3, z + 4.15) <= .48 || Math.hypot(x + 3.8, z + 4.15) <= .48) return false;
      return true;
    }
    if (currentScene === 'taipei') {
      if (x < -3.45 || x > 3.45 || z < -35.2 || z > 8.6) return false;
      // Auntie & Ah-Zhe fixed NPCs
      if (Math.hypot(x - 3.25, z + 25.8) <= 0.48) return false;
      if (Math.hypot(x - 3.1, z + 8.6) <= 0.48) return false;
      return true;
    }
    if (currentScene === 'yacht') {
      if (x < -3.35 || x > 3.35 || z < -4.35 || z > 3.45) return false;
      if (Math.hypot(x, z + 1.8) <= .72) return false;
      if (Math.abs(x) > 1.72 && z > -1.85 && z < .25) return false;
      if (Math.hypot(x - 1.45, z + 1.55) <= .48) return false;
      return true;
    }
    if (currentScene === 'er') {
      if (x < -5.1 || x > 5.1 || z < -4.2 || z > 4.25) return false;
      // ER gurney bed + curtain + ECG stand
      if (x > -3.55 && x < -0.95 && z > -2.85 && z < -0.35) return false;
      // Supply cabinet on west wall
      if (x < -4.25 && z < -2.05) return false;
      // Billing counter
      if (x > 1.38 && x < 4.15 && z > -2.68 && z < -1.42) return false;
      // Waiting chairs on east wall
      if (x > 4.18 && z > -0.25 && z < 2.25) return false;
      // Dr. Chen & IV stand
      if (Math.hypot(x - 0.75, z + 1.55) <= 0.48) return false;
      if (Math.hypot(x + 0.68, z + 1.65) <= 0.34) return false;
      return true;
    }
    if (currentScene === 'mansion') {
      if (x < -5.85 || x > 5.85 || z < -5.45 || z > 5.05) return false;
      if (Math.hypot(x, z + 1.5) <= 2.42) return false;
      if (x < -3.45 && z > -1.75 && z < 0.75) return false;
      if (Math.hypot(x - 3.4, z + 0.8) <= 0.48) return false;
      return true;
    }
    // park
    if (x < -4.9 || x > 4.9 || z < -4.0 || z > 3.85) return false;
    if (x > -2.62 && x < -.58 && z > -1.96 && z < -.84) return false;
    if (x > .2 && x < 2.02 && z > -2.35 && z < -.62) return false;
    if (Math.hypot(x + 3.2, z + 1.8) <= .36) return false;
    if (Math.hypot(x + .35, z + .55) <= .46) return false;
    return true;
  }

  function faceBillboard(rig: NpcRig): void {
    const dx = camera.position.x - rig.root.position.x;
    const dz = camera.position.z - rig.root.position.z;
    rig.bubbleMesh.rotation.y = Math.atan2(dx, dz) - rig.root.rotation.y;
  }

  function animateNpcAndProps(nowMs: number, dt: number): boolean {
    const t = nowMs * 0.001;
    let moved = false;

    if (currentScene === 'floor') {
      // Kevin mood position + prop animation
      const mood = comedyState.npcStates.kevin.mood;
      const targetX = mood === 'happy' ? 2.15 : mood === 'box' ? 2.05 : 1.35;
      const targetZ = mood === 'happy' ? -.45 : mood === 'box' ? .55 : 1.45;
      const targetRy = mood === 'happy' ? -1.1 : mood === 'box' ? -1.85 : -2.6;
      world.floorKevin.root.position.x += (targetX - world.floorKevin.root.position.x) * Math.min(1, dt * 3.5);
      world.floorKevin.root.position.z += (targetZ - world.floorKevin.root.position.z) * Math.min(1, dt * 3.5);
      world.floorKevin.root.rotation.y += (targetRy - world.floorKevin.root.rotation.y) * Math.min(1, dt * 4.5);
      world.floorKevin.rightArm.rotation.x = mood === 'happy' ? -.65 + Math.sin(t * 3.2) * .12 : mood === 'nagging' ? -.35 + Math.sin(t * 8.5) * .14 : -.35;
      faceBillboard(world.floorKevin);

      // Ah-Zhe pacing
      const azX = Math.sin(t * .5) * 3.0;
      const azDir = Math.cos(t * .5) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      world.ahzhe.root.position.set(azX, 0, 3.35);
      world.ahzhe.root.rotation.y = azDir;
      world.ahzhe.leftArm.rotation.x = Math.sin(t * 4.4) * .35;
      world.ahzhe.rightArm.rotation.x = -.45 + Math.cos(t * 4.4) * .2;
      faceBillboard(world.ahzhe);

      // Cleaning Auntie sweeping
      const auX = Math.sin(t * .24) * 3.2;
      const auDir = Math.cos(t * .24) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      world.floorAuntie.root.position.set(auX, 0, 6.95);
      world.floorAuntie.root.rotation.y = auDir;
      world.floorAuntie.rightArm.rotation.z = Math.sin(t * 3.1) * .16;
      faceBillboard(world.floorAuntie);

      // Rival Traders idle animations
      world.banini.leftArm.rotation.x = -.6 + Math.sin(t * 14) * .28;
      world.banini.rightArm.rotation.x = -.7 - Math.sin(t * 14) * .28;
      faceBillboard(world.banini);
      world.qingliu.rightArm.rotation.x = -.45 + Math.sin(t * 2.5) * .12;
      faceBillboard(world.qingliu);
      world.buffett.rightArm.rotation.x = -.5 + Math.sin(t * 1.9) * .14;
      faceBillboard(world.buffett);

      // 3D Pink-Suit Zhezhe & CEO Boss animations
      world.zhezhe.rightArm.rotation.x = -1.25 + Math.sin(t * 5.4) * .28;
      world.zhezhe.leftArm.rotation.x = -.35 + Math.cos(t * 3.2) * .15;
      faceBillboard(world.zhezhe);
      world.boss.rightArm.rotation.x = -.35 + Math.sin(t * 2.2) * .22;
      faceBillboard(world.boss);

      // Angry Retail Raiders chase/subdued AI
      for (let i = 0; i < world.raiders.length; i++) {
        const raider = world.raiders[i]!;
        if (raider.state === 'inactive') continue;
        if (raider.state === 'subdued') {
          raider.rig.root.position.y = -0.46;
          raider.rig.root.rotation.x = 0.42;
          faceBillboard(raider.rig);
          if (nowMs >= raider.subduedUntil) {
            raider.rig.root.visible = false;
            raider.state = 'inactive';
          }
          continue;
        }
        const rx = raider.rig.root.position.x;
        const rz = raider.rig.root.position.z;
        const dx = camera.position.x - rx;
        const dz = camera.position.z - rz;
        const dist = Math.hypot(dx, dz);
        raider.rig.root.position.y = Math.abs(Math.sin(t * 10 + i)) * 0.04;
        raider.rig.root.rotation.set(0, Math.atan2(dx, dz), 0);
        raider.rig.rightArm.rotation.x = -0.95 + Math.sin(t * 12 + i) * 0.55;
        raider.rig.leftArm.rotation.x = -0.55 - Math.sin(t * 12 + i) * 0.45;
        if (dist > 1.2) {
          const ux = dx / dist;
          const uz = dz / dist;
          let nx = Math.max(-10.5, Math.min(10.5, rx + ux * raider.speed * dt));
          let nz = Math.max(-4.1, Math.min(11.3, rz + uz * raider.speed * dt));
          // Flank cleanly around main workstation desk
          if (nx > -1.95 && nx < 1.80 && nz > -1.85 && nz < -0.10) {
            nz = rz;
            nx = rx + Math.sign(dx || 1) * raider.speed * dt;
          }
          raider.rig.root.position.x = nx;
          raider.rig.root.position.z = nz;
        } else if (nowMs >= raider.nextHitAt) {
          raider.nextHitAt = nowMs + 1450;
          const hitDmg = Math.max(2, Math.round(16 * combatDamageTakenMult));
          playerHp = Math.max(0, playerHp - hitDmg);
          if (playerHp <= 0) {
            raidActive = false;
            knockdownUntil = nowMs + 850;
            for (const r of world.raiders) {
              r.state = 'inactive';
              r.rig.root.visible = false;
            }
            handlers.onRaidEvent?.({ type: 'player-down', by: raider.name });
            break;
          } else {
            handlers.onRaidEvent?.({ type: 'player-hit', playerHp, by: raider.name });
          }
        }
        faceBillboard(raider.rig);
      }

      if (world.updateNewsBroadcast(Math.floor(nowMs / 4000))) dirty = true;
      world.updatePitTraders(raidActive);

      // 360° Overhead Dual-Tier Suspended Ring Ticker rotation
      if (!comedyState.reducedMotion) {
        world.skyRingSpinner.rotation.y = (world.skyRingSpinner.rotation.y + dt * 0.24) % (Math.PI * 2);
        world.skyRingCrownSpinner.rotation.y = (world.skyRingCrownSpinner.rotation.y - dt * 0.15) % (Math.PI * 2);
      }

      // 10 Bustling Pit Traders animation + smart proximity / rotating chatter bubbles
      const spotlightIdx = Math.floor(t / 4.5) % Math.max(1, world.pitTraders.length);
      world.pitTraders.forEach((pt, idx) => {
        const p = t * 6.5 + pt.phase;
        if (raidActive) {
          pt.rig.leftArm.rotation.x = -2.2 + Math.sin(p * 1.8) * 0.35;
          pt.rig.rightArm.rotation.x = -2.2 - Math.sin(p * 1.8) * 0.35;
          pt.rig.head.rotation.y = Math.sin(p * 1.3) * 0.28;
        } else if (pt.style === 'typing') {
          pt.rig.leftArm.rotation.x = -0.78 + Math.sin(p * 2.1) * 0.22;
          pt.rig.rightArm.rotation.x = -0.78 - Math.sin(p * 2.1) * 0.22;
          pt.rig.head.rotation.x = 0.08 + Math.sin(p * 0.5) * 0.04;
          pt.rig.head.rotation.y = Math.sin(p * 0.4) * 0.12;
        } else if (pt.style === 'phone') {
          pt.rig.rightArm.rotation.x = -1.65 + Math.sin(p * 0.9) * 0.12;
          pt.rig.leftArm.rotation.x = -0.45 + Math.sin(p * 1.2) * 0.32;
          pt.rig.head.rotation.y = Math.sin(p * 0.6) * 0.18;
        } else if (pt.style === 'cheer') {
          pt.rig.leftArm.rotation.x = -2.45 + Math.sin(p * 1.4) * 0.28;
          pt.rig.rightArm.rotation.x = -2.45 - Math.sin(p * 1.4) * 0.28;
          pt.rig.root.position.y = Math.abs(Math.sin(p * 1.1)) * 0.045;
        } else if (pt.style === 'headache') {
          pt.rig.leftArm.rotation.x = -2.05;
          pt.rig.rightArm.rotation.x = -2.05;
          pt.rig.head.rotation.x = 0.34 + Math.sin(p * 1.2) * 0.08;
          pt.rig.head.rotation.y = Math.sin(p * 1.5) * 0.16;
        } else if (pt.style === 'point-up') {
          pt.rig.rightArm.rotation.x = -2.35 + Math.sin(p * 0.8) * 0.16;
          pt.rig.leftArm.rotation.x = -0.3 + Math.sin(p * 0.6) * 0.14;
          pt.rig.head.rotation.x = -0.28;
        } else {
          pt.rig.rightArm.rotation.x = -0.62 + Math.sin(p * 0.7) * 0.12;
          pt.rig.leftArm.rotation.x = -0.25;
          pt.rig.head.rotation.x = -0.18 + Math.sin(p * 0.4) * 0.08;
        }
        const dist = Math.hypot(camera.position.x - pt.rig.root.position.x, camera.position.z - pt.rig.root.position.z);
        const showBubble = dist < 4.9 || idx === spotlightIdx || (raidActive && idx % 3 === 0);
        pt.rig.bubbleMesh.visible = showBubble;
        if (showBubble) faceBillboard(pt.rig);
      });

      // Quant Kai alternating desk typing and crouching under desk
      const crouching = Math.floor(t / 8) % 3 === 2;
      const targetKaiY = crouching ? -.52 : 0;
      const targetKaiZ = crouching ? -.45 : -.05;
      world.kai.root.position.y += (targetKaiY - world.kai.root.position.y) * Math.min(1, dt * 5);
      world.kai.root.position.z += (targetKaiZ - world.kai.root.position.z) * Math.min(1, dt * 5);
      if (crouching) {
        world.kai.leftArm.rotation.x = -2.1;
        world.kai.rightArm.rotation.x = -2.1;
        world.kai.head.rotation.x = .35 + Math.sin(t * 9) * .08;
      } else {
        world.kai.leftArm.rotation.x = -.7 + Math.sin(t * 16) * .22;
        world.kai.rightArm.rotation.x = -.7 - Math.sin(t * 16) * .22;
        world.kai.head.rotation.x = .12;
      }
      faceBillboard(world.kai);

      // Panic cover & klaxon light
      const targetCoverRx = comedyState.panicArmed ? -1.85 : 0;
      world.panicCover.rotation.x += (targetCoverRx - world.panicCover.rotation.x) * Math.min(1, dt * 10);
      const alarming = Date.now() < comedyState.panicAlarmUntil;
      world.panicLight.intensity = alarming ? 2.4 + Math.sin(t * 18) * 1.9 : 0;
      world.panicDomeMat.emissive.setHex(alarming || comedyState.panicArmed ? 0x6b0b08 : 0x000000);

      // Woodfish mallet tap
      if (nowMs < woodfishAnimUntil) {
        const p = 1 - (woodfishAnimUntil - nowMs) / 220;
        world.woodfishMallet.rotation.z = Math.sin(p * Math.PI) * .65;
      } else {
        world.woodfishMallet.rotation.z = 0;
      }

      // Coin flip spin
      if (nowMs < coinAnimUntil) {
        const p = 1 - (coinAnimUntil - nowMs) / 650;
        world.luckyCoin.position.y = .835 + Math.sin(p * Math.PI) * .26;
        world.luckyCoin.rotation.x = p * Math.PI * 8;
      } else {
        world.luckyCoin.position.y = .835;
        world.luckyCoin.rotation.x = 0;
      }
      moved = true;
    } else if (currentScene === 'rooftop') {
      world.rooftopFan.rotation.y += dt * 4.2;
      faceBillboard(world.senpai);
      faceBillboard(world.silentSenpai);
      moved = true;
    } else if (currentScene === 'taipei') {
      world.taipeiAhzhe.leftArm.rotation.x = Math.sin(t * 5.2) * .32;
      world.taipeiAhzhe.rightArm.rotation.x = -.4 + Math.cos(t * 5.2) * .25;
      faceBillboard(world.taipeiAuntie);
      faceBillboard(world.taipeiAhzhe);

      // Night market stall vendors animation
      for (const v of world.nightMarketVendors) {
        const p = t * 5.0 + v.phase;
        if (v.style === 'shake') {
          v.rig.rightArm.rotation.x = -1.05 + Math.sin(p * 2.8) * 0.35;
          v.rig.leftArm.rotation.x = -1.05 - Math.sin(p * 2.8) * 0.35;
        } else if (v.style === 'cook') {
          v.rig.rightArm.rotation.x = -0.82 + Math.sin(p * 1.5) * 0.25;
          v.rig.leftArm.rotation.x = -0.3 + Math.cos(p * 1.2) * 0.12;
        } else {
          v.rig.rightArm.rotation.x = -2.15 + Math.sin(p * 1.2) * 0.35;
          v.rig.leftArm.rotation.x = -0.25;
        }
      }

      // Rising food stall steam
      if (!comedyState.reducedMotion) {
        world.nightMarketSteam.forEach((s, i) => {
          const cycle = ((t * 0.45 + i * 0.27) % 1);
          s.position.y = 1.42 + (i >= 5 ? 0.52 : 0) + cycle * 0.55;
          const sc = 0.7 + Math.sin(cycle * Math.PI) * 0.45;
          s.scale.setScalar(sc);
        });
      }

      // 16 animated night market tourists (walkers + stall browsers)
      const spotlightIdx = Math.floor(t / 4.2) % Math.max(1, world.nightMarketTourists.length);
      world.nightMarketTourists.forEach((tObj, idx) => {
        if (tObj.mode === 'walk') {
          const nextZ = tObj.rig.root.position.z + tObj.dir * tObj.speed * dt;
          if (nextZ >= tObj.zMax) {
            tObj.rig.root.position.z = tObj.zMax;
            tObj.dir = -1;
          } else if (nextZ <= tObj.zMin) {
            tObj.rig.root.position.z = tObj.zMin;
            tObj.dir = 1;
          } else {
            tObj.rig.root.position.z = nextZ;
          }
          tObj.rig.root.position.x = tObj.laneX;
          tObj.rig.root.rotation.y = tObj.dir > 0 ? 0 : Math.PI;
          const stride = Math.sin(t * 6.4 * tObj.speed + tObj.phase);
          tObj.leftLeg.rotation.x = stride * 0.42;
          tObj.rightLeg.rotation.x = -stride * 0.42;
          tObj.rig.leftArm.rotation.x = -stride * 0.34;
          tObj.rig.rightArm.rotation.x = stride * 0.34;
          tObj.rig.root.position.y = 0.02 + Math.abs(stride) * 0.02;
        } else {
          const idle = Math.sin(t * 2.4 + tObj.phase);
          tObj.rig.head.rotation.y = idle * 0.18;
          tObj.rig.rightArm.rotation.x = -0.65 + idle * 0.14;
        }

        const dist = Math.hypot(
          camera.position.x - tObj.rig.root.position.x,
          camera.position.z - tObj.rig.root.position.z,
        );
        if (ridingBike && Math.abs(bikeSpeed) > 1.2 && dist < 2.6 && nowMs > tObj.reactUntil) {
          tObj.reactUntil = nowMs + 2600;
        }
        const reacting = nowMs < tObj.reactUntil;
        const showBubble = reacting || dist < 4.3 || idx === spotlightIdx;
        tObj.rig.bubbleMesh.visible = showBubble;
        if (showBubble) {
          paintTouristBubble(
            tObj,
            reacting ? tObj.reactLine : tObj.line,
            reacting ? '#f6c91c' : '#ffd56b',
          );
          faceBillboard(tObj.rig);
        }
      });

      if (nowMs < clawAnimUntil) {
        const p = 1 - (clawAnimUntil - nowMs) / 900;
        world.clawHead.position.y = 1.72 - Math.sin(p * Math.PI) * .36;
        world.clawHead.position.z = -8.6 + Math.sin(p * Math.PI * 2) * .28;
      } else {
        world.clawHead.position.set(5.12, 1.72, -8.6);
      }
      if (!comedyState.reducedMotion) {
        if (nowMs < chiikawaAnimUntil) {
          const p = 1 - (chiikawaAnimUntil - nowMs) / 1100;
          const hop = Math.abs(Math.sin(p * Math.PI * 2));
          world.taipeiChiikawa.position.y = .09 + hop * .24;
          world.taipeiChiikawa.rotation.z = Math.sin(p * Math.PI * 6) * .09;
          const stretch = 1 + hop * .08;
          world.taipeiChiikawa.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
        } else {
          world.taipeiChiikawa.position.y = .09;
          world.taipeiChiikawa.rotation.z = Math.sin(t * 11.0) * .022;
          const breath = 1 + Math.sin(t * 3.8) * .025;
          world.taipeiChiikawa.scale.set(1 + (1 - breath) * .5, breath, 1 + (1 - breath) * .5);
        }
      }
      moved = true;
    } else if (currentScene === 'yacht') {
      world.yachtKevin.rightArm.rotation.x = -.55 + Math.sin(t * 2.8) * .15;
      faceBillboard(world.yachtKevin);
      if (nowMs < champagneAnimUntil) {
        const p = 1 - (champagneAnimUntil - nowMs) / 700;
        world.champagneGroup.position.y = 1.08 + Math.abs(Math.sin(p * Math.PI * 2)) * .14;
      } else {
        world.champagneGroup.position.y = 1.08;
      }
      moved = true;
    } else if (currentScene === 'park') {
      faceBillboard(world.parkAuntie);
      moved = true;
    } else if (currentScene === 'er') {
      if (world.updateNewsBroadcast(Math.floor(nowMs / 4000))) dirty = true;
      world.erDoctor.rightArm.rotation.x = -0.52 + Math.sin(t * 2.6) * 0.12;
      faceBillboard(world.erDoctor);
      moved = true;
    } else if (currentScene === 'mansion') {
      if (!comedyState.reducedMotion) {
        world.supercarTurntable.rotation.y = (world.supercarTurntable.rotation.y + dt * 0.36) % (Math.PI * 2);
      }
      world.butler.rightArm.rotation.x = -0.55 + Math.sin(t * 2.1) * 0.12;
      faceBillboard(world.butler);
      moved = true;
    }

    return moved;
  }

  function updateWeaponViewmodel(nowMs: number) {
    weaponRig.visible = currentScene === 'floor';
    pistolGroup.visible = currentWeapon === 'pistol';
    knifeGroup.visible = currentWeapon === 'knife';
    muzzleFlash.visible = currentWeapon === 'pistol' && nowMs < muzzleUntil;
    if (currentWeapon === 'pistol') {
      if (nowMs < pistolAnimUntil) {
        const p = 1 - (pistolAnimUntil - nowMs) / 180;
        const kick = Math.sin(p * Math.PI);
        pistolGroup.position.set(0.28, -0.24 + kick * 0.04, -0.52 + kick * 0.09);
        pistolGroup.rotation.x = kick * 0.34;
      } else {
        pistolGroup.position.set(0.28, -0.24, -0.52);
        pistolGroup.rotation.x = 0;
      }
    }
    if (currentWeapon === 'knife') {
      if (nowMs < knifeAnimUntil) {
        const p = 1 - (knifeAnimUntil - nowMs) / 230;
        const swing = Math.sin(p * Math.PI);
        knifeGroup.position.set(0.31 - swing * 0.24, -0.26 + swing * 0.06, -0.47 - swing * 0.14);
        knifeGroup.rotation.set(-0.22 - swing * 1.15, -0.18 + swing * 0.65, 0.14 + swing * 0.95, 'YXZ');
      } else {
        knifeGroup.position.set(0.31, -0.26, -0.47);
        knifeGroup.rotation.set(-0.22, -0.18, 0.14, 'YXZ');
      }
    }
  }

  let baseY = 1.55;
  function render(time: number) {
    frame = requestAnimationFrame(render);
    const dt = Math.min((time - prevTime) / 1000, .05); prevTime = time;
    if (document.hidden || !container.clientWidth || !container.clientHeight) return;
    if (currentScene === 'taipei' && ridingBike) {
      if (enabled) {
        const throttle = THREE.MathUtils.clamp((Number(keys.has('KeyW')) - Number(keys.has('KeyS'))) + virtualMoveY, -1, 1);
        const steer = THREE.MathUtils.clamp((Number(keys.has('KeyA')) - Number(keys.has('KeyD'))) - virtualMoveX, -1, 1);
        if (throttle > 0.05) {
          bikeSpeed = Math.min(7.4, bikeSpeed + 7.2 * throttle * dt);
        } else if (throttle < -0.05) {
          bikeSpeed = Math.max(-1.6, bikeSpeed + (bikeSpeed > 0 ? 12.0 : 4.2) * throttle * dt);
        } else {
          bikeSpeed *= Math.exp(-2.1 * dt);
          if (Math.abs(bikeSpeed) < 0.04) bikeSpeed = 0;
        }
        const turnScale = Math.abs(bikeSpeed) > 0.25 ? 1.0 : 0.65;
        if (Math.abs(steer) > 0.05) {
          yaw += steer * 1.85 * turnScale * dt;
          dirty = true;
        }
        bikeSteerVisual += (steer * 0.36 - bikeSteerVisual) * Math.min(1, dt * 10);
        if (Math.abs(bikeSpeed) > 0.02) {
          const dx = -Math.sin(yaw) * bikeSpeed * dt;
          const dz = -Math.cos(yaw) * bikeSpeed * dt;
          let hitWall = false;
          if (canStand(camera.position.x + dx, camera.position.z)) camera.position.x += dx;
          else hitWall = true;
          if (canStand(camera.position.x, camera.position.z + dz)) camera.position.z += dz;
          else hitWall = true;
          if (hitWall) bikeSpeed *= 0.35;
          bikePedalPhase += Math.abs(bikeSpeed) * dt * 2.4;
          updateTarget();
          dirty = true;
        } else if (Math.abs(steer) > 0.05) {
          updateTarget();
        }
      } else {
        bikeSpeed = 0;
        bikeSteerVisual *= Math.exp(-8 * dt);
      }
      baseY = 1.68 + Math.sin(bikePedalPhase) * 0.011;
      const targetFov = baseFov + Math.min(4.8, Math.max(0, bikeSpeed) * 0.65);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
        camera.updateProjectionMatrix();
        dirty = true;
      }
      ubikeRig.visible = true;
      ubikeHandlebarGroup.rotation.y = bikeSteerVisual;
      ubikeHandlebarGroup.rotation.z = -bikeSteerVisual * 0.14;
      ubikeRig.position.y = -0.45 + Math.sin(bikePedalPhase * 2) * 0.006;
      if (time < bikeBellAnimUntil) {
        const bp = 1 - (bikeBellAnimUntil - time) / 260;
        ubikeBellCap.position.y = 0.088 + Math.sin(bp * Math.PI * 4) * 0.014;
      } else {
        ubikeBellCap.position.y = 0.088;
      }
      reportBikeState();
    } else {
      ubikeRig.visible = false;
      if (Math.abs(camera.fov - baseFov) > 0.05) {
        camera.fov += (baseFov - camera.fov) * Math.min(1, dt * 10);
        camera.updateProjectionMatrix();
        dirty = true;
      }
      const rawForward = (Number(keys.has('KeyW')) - Number(keys.has('KeyS'))) + virtualMoveY;
      const rawSide = (Number(keys.has('KeyD')) - Number(keys.has('KeyA'))) + virtualMoveX;
      const rawLen = Math.hypot(rawSide, rawForward);
      if (rawLen > 0.01 && enabled) {
        const clampedLen = Math.min(1, rawLen);
        const forward = (rawForward / rawLen) * clampedLen;
        const side = (rawSide / rawLen) * clampedLen;
        const baseSpeed = comedyState.caffeineLevel >= 1
          ? Math.min(4.2, 2.35 + comedyState.caffeineLevel * .42)
          : 2.18;
        const step = baseSpeed * dt;
        const dx = (Math.cos(yaw) * side - Math.sin(yaw) * forward) * step;
        const dz = (-Math.sin(yaw) * side - Math.cos(yaw) * forward) * step;
        if (canStand(camera.position.x + dx, camera.position.z)) camera.position.x += dx;
        if (canStand(camera.position.x, camera.position.z + dz)) camera.position.z += dz;
        travel += Math.hypot(dx, dz);
        baseY = 1.55 + Math.sin(travel * 8.4) * .014;
        updateTarget();
        dirty = true;
      } else if (Math.abs(baseY - 1.55) > 0.005) {
        baseY += (1.55 - baseY) * Math.min(1, dt * 10);
        dirty = true;
      }
    }

    const animated = animateNpcAndProps(time, dt);
    const shaking = comedyState.caffeineLevel >= 3 && !comedyState.reducedMotion;
    const bikeLean = ridingBike && !comedyState.reducedMotion ? bikeSteerVisual * Math.min(1, Math.abs(bikeSpeed) / 4.5) * 0.08 : 0;
    if (time < knockdownUntil && !comedyState.reducedMotion) {
      const p = 1 - (knockdownUntil - time) / 850;
      const drop = Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5);
      camera.position.y = baseY - drop * 0.52;
      camera.rotation.set(pitch - drop * 0.18, yaw, drop * 0.34, 'YXZ');
      dirty = true;
    } else if (shaking) {
      const amp = .007 * Math.min(6, comedyState.caffeineLevel - 1);
      camera.position.y = baseY + Math.sin(time * .043) * amp;
      camera.rotation.set(pitch + Math.cos(time * .057) * amp, yaw + Math.sin(time * .051) * amp, bikeLean, 'YXZ');
      dirty = true;
    } else {
      camera.position.y = baseY;
      camera.rotation.set(pitch, yaw, bikeLean, 'YXZ');
    }
    updateWeaponViewmodel(time);

    const activeFx = ridingBike || time < bikeBellAnimUntil || time < woodfishAnimUntil || time < coinAnimUntil || time < champagneAnimUntil || time < clawAnimUntil || time < chiikawaAnimUntil || time < pistolAnimUntil || time < knifeAnimUntil || time < knockdownUntil || raidActive || Date.now() < comedyState.panicAlarmUntil;
    if (renderer && (animated || activeFx)) {
      dirty = true;
    } else if (!renderer && (animated || activeFx) && time - lastSoftDraw > 95) {
      dirty = true;
    }

    if (dirty) {
      if (renderer) renderer.render(scene, camera);
      else {
        softwareRender?.();
        lastSoftDraw = time;
      }
      dirty = false;
    }
  }
  frame = requestAnimationFrame(render);

  let latest: Record<string, Quote> = {};
  const histories: Record<string, number[]> = {};
  let lastBoardRows: MarketRows = [];
  let lastBoardMarket: 'us' | 'tw' = 'us';
  return {
    setMarketBoard(rows: MarketRows, market: 'us' | 'tw' = 'us', usSectors?: SectorBoardState[]) {
      lastBoardRows = rows;
      lastBoardMarket = market;
      usSectorWallGroup.visible = market === 'us';
      twBoardGroup.visible = market === 'tw';
      if (market === 'tw') {
        paintMarketBoard(boardCanvas, rows, 'tw');
        boardMap.needsUpdate = true;
      } else {
        const sectors = usSectors ?? usSectorBoardData();
        sectorDisplays.forEach(({ canvas, map }, idx) => {
          const sec = sectors[idx];
          if (sec) {
            paintSectorBoardPanel(canvas, sec);
            map.needsUpdate = true;
          }
        });
      }
      world.updateSkyRing(rows, market, raidActive || Date.now() < comedyState.panicAlarmUntil);
      dirty = true;
    },
    setQuotes(quotes: Record<string, Quote>, selected: string) {
      for (const [ticker, q] of Object.entries(quotes)) {
        if (q.referenceOnly) { histories[ticker] = []; continue; }
        if (q.history?.length) histories[ticker] = q.history.slice(-90);
        else if (Number.isFinite(q.price) && latest[ticker]?.time !== q.time) {
          const list = histories[ticker] ||= []; list.push(q.price); if (list.length > 90) list.shift();
        }
      }
      latest = Object.fromEntries(Object.entries(quotes).map(([symbol, quote]) => [symbol, {...quote}]));
      displays.forEach(({canvas, map}, i) => {paintDisplay(canvas, i, quotes, histories, selected); map.needsUpdate = true;});
      dirty = true;
    },
    setRivalMonitors(
      quotes: Record<string, Quote>,
      config: {
        market: 'us' | 'tw';
        buffettHoldings: ReadonlyArray<{ symbol: string; shares: number }>;
        baniniHoldings: ReadonlyArray<{ symbol: string; shares: number }>;
        qingliuSymbol: string;
        baniniSignSub: string;
        buffettSignSub: string;
      },
    ) {
      world.updateRivalDeskSigns(config.market, config.baniniSignSub, config.buffettSignSub);

      // 1. 巴菲特 10 台螢幕：播放前十大持股即時線圖
      world.buffettDisplays.forEach(({ canvas, map }, idx) => {
        const h = config.buffettHoldings[idx] ?? config.buffettHoldings[0] ?? { symbol: config.market === 'tw' ? '2330.TW' : 'AAPL', shares: 0 };
        const header = `BERKSHIRE #${idx + 1}` + (h.shares > 0 ? `  ·  持有 ${h.shares}股` : '');
        paintTickerScreen(canvas, h.symbol, header, '#f2cf7e', idx === 2, quotes, histories);
        map.needsUpdate = true;
      });

      // 2. 清流君 1 台極簡螢幕：美股播 VT、台股播 0050
      paintTickerScreen(
        world.qingliuDisplay.canvas,
        config.qingliuSymbol,
        config.market === 'tw' ? 'QINGLIU  ·  台股唯一鎖定 0050' : 'QINGLIU  ·  全球全市場指數 ETF (VT)',
        '#73d6aa',
        true,
        quotes,
        histories,
      );
      world.qingliuDisplay.map.needsUpdate = true;

      // 3. 巴逆逆 10 台螢幕：即時播放她當下買進的 10 檔持股
      world.baniniDisplays.forEach(({ canvas, map }, idx) => {
        const h = config.baniniHoldings[idx] ?? config.baniniHoldings[0] ?? { symbol: config.market === 'tw' ? '2327.TW' : 'GME', shares: 0 };
        const roleTag = idx < 3 ? '5x重倉' : 'FOMO持股';
        const header = `BANINI ${roleTag} #${idx + 1}` + (h.shares > 0 ? `  ·  ${h.shares}股` : '');
        paintTickerScreen(canvas, h.symbol, header, '#ff87a6', idx < 3, quotes, histories);
        map.needsUpdate = true;
      });

      dirty = true;
    },
    setComedyState(next: ComedyRoomState) {
      const sceneChanged = next.scene !== currentScene;
      comedyState = next;
      if (sceneChanged) applySceneSpawn(next.scene);
      world.updateNpcBubble(world.floorKevin, next.npcStates.kevin);
      world.updateNpcBubble(world.yachtKevin, next.npcStates.kevin);
      world.updateNpcBubble(world.ahzhe, next.npcStates.ahzhe);
      world.updateNpcBubble(world.taipeiAhzhe, next.npcStates.ahzhe);
      world.updateNpcBubble(world.floorAuntie, next.npcStates.auntie);
      world.updateNpcBubble(world.parkAuntie, next.npcStates.auntie);
      world.updateNpcBubble(world.taipeiAuntie, next.npcStates.auntie);
      world.updateNpcBubble(world.kai, next.npcStates.kai);
      world.updateNpcBubble(world.banini, next.npcStates.banini);
      world.updateNpcBubble(world.qingliu, next.npcStates.qingliu);
      world.updateNpcBubble(world.buffett, next.npcStates.buffett);
      world.updateNpcBubble(world.erDoctor, next.npcStates.doctor);
      world.updateNpcBubble(world.senpai, next.npcStates.senpai);
      if (next.npcStates.zhezhe) world.updateNpcBubble(world.zhezhe, next.npcStates.zhezhe);
      if (next.npcStates.boss) world.updateNpcBubble(world.boss, next.npcStates.boss);
      if (next.npcStates.butler) world.updateNpcBubble(world.butler, next.npcStates.butler);
      const isAlarm = raidActive || Date.now() < next.panicAlarmUntil;
      world.updateMarquee(next.tickerText, isAlarm);
      if (lastBoardRows.length > 0) {
        world.updateSkyRing(lastBoardRows, lastBoardMarket, isAlarm);
      }
      world.updateRooftopSign(next.pnl < 0);
      world.updateElevatorSign(next.holidayOpen);
      world.hrDeskBox.visible = next.npcStates.kevin.mood === 'box';
      updateTarget();
      dirty = true;
    },
    setWeapon(weapon: WeaponId) {
      currentWeapon = weapon;
      updateWeaponViewmodel(performance.now());
      dirty = true;
    },
    getWeapon(): WeaponId {
      return currentWeapon;
    },
    startRaid() {
      const spawns: Array<[number, number]> = [
        [-2.8, 10.7],
        [-1.3, 10.9],
        [0.1, 11.1],
        [1.5, 10.9],
        [2.9, 10.6],
        [4.2, 10.1],
      ];
      world.raiders.forEach((raider, idx) => {
        const [sx, sz] = spawns[idx % spawns.length]!;
        raider.hp = raider.maxHp;
        raider.state = 'charging';
        raider.subduedUntil = 0;
        raider.nextHitAt = performance.now() + 900 + idx * 180;
        raider.hitFlashUntil = 0;
        raider.rig.root.position.set(sx, 0, sz);
        raider.rig.root.rotation.set(0, Math.PI, 0);
        raider.rig.root.visible = true;
        paintRaiderBubble(raider, false);
      });
      playerHp = 100;
      raidActive = true;
      dirty = true;
      handlers.onRaidEvent?.({ type: 'raid-started', remaining: world.raiders.length });
    },
    attack(): AttackOutcome {
      const nowMs = performance.now();
      const countRemaining = () => world.raiders.filter(r => r.state === 'charging').length;
      if (currentWeapon === 'none') {
        return { weapon: 'none', swung: false, hit: false, damage: 0, remaining: countRemaining(), cleared: false };
      }
      const cooldown = currentWeapon === 'pistol' ? 200 : 250;
      if (nowMs - lastAttackAt < cooldown) {
        return { weapon: currentWeapon, swung: false, hit: false, damage: 0, remaining: countRemaining(), cleared: false };
      }
      lastAttackAt = nowMs;

      if (currentWeapon === 'pistol') {
        pistolAnimUntil = nowMs + 180;
        muzzleUntil = nowMs + 75;
      } else {
        knifeAnimUntil = nowMs + 230;
      }
      updateWeaponViewmodel(nowMs);
      dirty = true;

      camera.getWorldDirection(lookDir);
      const cx = camera.position.x;
      const cy = camera.position.y;
      const cz = camera.position.z;

      let totalDamage = 0;
      let hitAny = false;
      let subduedName: string | undefined;
      let targetName: string | undefined;

      if (currentWeapon === 'pistol') {
        let bestIdx = -1;
        let bestDist = Infinity;
        let bestDmg = 35;
        for (let i = 0; i < world.raiders.length; i++) {
          const r = world.raiders[i]!;
          if (r.state !== 'charging') continue;
          const rx = r.rig.root.position.x;
          const rz = r.rig.root.position.z;
          const t = (rx - cx) * lookDir.x + (1.05 - cy) * lookDir.y + (rz - cz) * lookDir.z;
          if (t <= 0.1 || t > 25) continue;
          const px = cx + t * lookDir.x;
          const py = cy + t * lookDir.y;
          const pz = cz + t * lookDir.z;
          const hDist = Math.hypot(px - rx, pz - rz);
          if (hDist <= 0.58 && py >= 0.05 && py <= 1.9 && t < bestDist) {
            bestDist = t;
            bestIdx = i;
            bestDmg = py >= 1.28 ? 55 : 35;
          }
        }
        if (bestIdx >= 0) {
          const hitRaider = world.raiders[bestIdx]!;
          const scaledDmg = Math.round(bestDmg * combatDamageMult);
          hitRaider.hp = Math.max(0, hitRaider.hp - scaledDmg);
          const kb = Math.max(0.2, Math.hypot(hitRaider.rig.root.position.x - cx, hitRaider.rig.root.position.z - cz));
          hitRaider.rig.root.position.x = Math.max(-10.4, Math.min(10.4, hitRaider.rig.root.position.x + ((hitRaider.rig.root.position.x - cx) / kb) * 0.48));
          hitRaider.rig.root.position.z = Math.max(-4.0, Math.min(11.3, hitRaider.rig.root.position.z + ((hitRaider.rig.root.position.z - cz) / kb) * 0.48));
          hitAny = true;
          totalDamage = scaledDmg;
          targetName = hitRaider.name;
          if (hitRaider.hp <= 0) {
            hitRaider.state = 'subdued';
            hitRaider.subduedUntil = nowMs + 1400;
            subduedName = hitRaider.name;
            paintRaiderBubble(hitRaider, true);
          } else {
            paintRaiderBubble(hitRaider, false);
          }
        }
      } else {
        const hLen = Math.max(0.001, Math.hypot(lookDir.x, lookDir.z));
        const fx = lookDir.x / hLen;
        const fz = lookDir.z / hLen;
        for (const r of world.raiders) {
          if (r.state !== 'charging') continue;
          const dx = r.rig.root.position.x - cx;
          const dz = r.rig.root.position.z - cz;
          const dist = Math.hypot(dx, dz);
          if (dist > 3.35) continue;
          const dot = dist > 0.01 ? (dx / dist) * fx + (dz / dist) * fz : 1;
          if (dot < 0.42 && dist > 1.5) continue;
          const dmg = Math.round(55 * combatDamageMult);
          r.hp = Math.max(0, r.hp - dmg);
          const pushX = dist > 0.01 ? dx / dist : fx;
          const pushZ = dist > 0.01 ? dz / dist : fz;
          r.rig.root.position.x = Math.max(-10.4, Math.min(10.4, r.rig.root.position.x + pushX * 0.95));
          r.rig.root.position.z = Math.max(-4.0, Math.min(11.3, r.rig.root.position.z + pushZ * 0.95));
          hitAny = true;
          totalDamage += dmg;
          targetName ||= r.name;
          if (r.hp <= 0) {
            r.state = 'subdued';
            r.subduedUntil = nowMs + 1400;
            subduedName ||= r.name;
            paintRaiderBubble(r, true);
          } else {
            paintRaiderBubble(r, false);
          }
        }
      }

      const remaining = countRemaining();
      let cleared = false;
      if (raidActive && remaining === 0) {
        raidActive = false;
        cleared = true;
        handlers.onRaidEvent?.({ type: 'raid-cleared' });
      }
      return {
        weapon: currentWeapon,
        swung: true,
        hit: hitAny,
        damage: totalDamage,
        subduedName,
        targetName,
        remaining,
        cleared,
      };
    },
    getCombatState() {
      return {
        weapon: currentWeapon,
        raidActive,
        remaining: world.raiders.filter(r => r.state === 'charging').length,
        total: world.raiders.length,
        playerHp,
      };
    },
    setCombatBonuses(bonuses: { damageMult?: number; damageTakenMult?: number }) {
      if (bonuses.damageMult !== undefined) combatDamageMult = Math.max(0.5, bonuses.damageMult);
      if (bonuses.damageTakenMult !== undefined) combatDamageTakenMult = Math.max(0.1, bonuses.damageTakenMult);
    },
    healPlayer(amount = 100) {
      playerHp = Math.min(100, Math.max(0, playerHp + Math.max(0, amount)));
      dirty = true;
      return playerHp;
    },
    setLuxuryUpgrades(upgrades: string[]) {
      goldKeyboardGroup.visible = upgrades.includes('gold_keyboard');
      rolexClockGroup.visible = upgrades.includes('rolex_clock');
      goldBullGroup.visible = upgrades.includes('gold_bull_statue');
      dirty = true;
    },
    setScene(nextScene: SceneId) {
      if (nextScene !== currentScene) applySceneSpawn(nextScene);
    },
    mountBike() {
      if (currentScene !== 'taipei') return;
      ridingBike = true;
      bikeParked = false;
      bikeSpeed = 0.6;
      bikeSteerVisual = 0;
      world.parkedPlayerBike.visible = false;
      ubikeRig.visible = true;
      updateTarget();
      reportBikeState(true);
      dirty = true;
    },
    dismountBike(returnToDock = false) {
      if (!ridingBike && !bikeParked) return;
      ridingBike = false;
      bikeSpeed = 0;
      bikeSteerVisual = 0;
      ubikeRig.visible = false;
      if (returnToDock) {
        bikeParked = false;
        world.parkedPlayerBike.visible = false;
      } else if (currentScene === 'taipei') {
        bikeParked = true;
        const px = Math.max(-3.15, Math.min(3.15, camera.position.x + Math.cos(yaw) * 0.72));
        const pz = Math.max(-34.6, Math.min(8.2, camera.position.z - Math.sin(yaw) * 0.72));
        world.parkedPlayerBike.position.set(px, 0.03, pz);
        world.parkedPlayerBike.rotation.y = yaw;
        world.parkedPlayerBike.visible = true;
      }
      updateTarget();
      reportBikeState(true);
      dirty = true;
    },
    ringBikeBell(): number {
      const nowMs = performance.now();
      bikeBellAnimUntil = nowMs + 260;
      let alerted = 0;
      if (currentScene === 'taipei') {
        for (const tObj of world.nightMarketTourists) {
          const dist = Math.hypot(
            camera.position.x - tObj.rig.root.position.x,
            camera.position.z - tObj.rig.root.position.z,
          );
          if (dist < 6.8) {
            tObj.reactUntil = nowMs + 3400;
            alerted += 1;
          }
        }
      }
      dirty = true;
      return alerted;
    },
    getBikeState() {
      return {
        riding: ridingBike,
        speedKmh: ridingBike ? Math.round(Math.abs(bikeSpeed) * 3.6) : 0,
        parked: bikeParked,
      };
    },
    triggerPropAnim(kind: 'woodfish' | 'coin' | 'panic' | 'champagne' | 'claw' | 'chiikawa') {
      const nowMs = performance.now();
      if (kind === 'woodfish') woodfishAnimUntil = nowMs + 220;
      else if (kind === 'coin') coinAnimUntil = nowMs + 650;
      else if (kind === 'champagne') champagneAnimUntil = nowMs + 700;
      else if (kind === 'claw') clawAnimUntil = nowMs + 900;
      else if (kind === 'chiikawa') chiikawaAnimUntil = nowMs + 1100;
      dirty = true;
    },
    resize,
    setVirtualMove(x: number, y: number) {
      virtualMoveX = Math.max(-1, Math.min(1, x));
      virtualMoveY = Math.max(-1, Math.min(1, y));
      dirty = true;
    },
    setEnabled(value: boolean) {
      enabled = value; keys.clear(); virtualMoveX = 0; virtualMoveY = 0; lookPointerId = null;
      if (!enabled && ownsLock()) document.exitPointerLock();
    },
    reset() {
      for (const list of Object.values(histories)) list.length = 0;
      latest = {};
      baseY = 1.55;
      currentWeapon = 'none';
      raidActive = false;
      playerHp = 100;
      ridingBike = false;
      bikeParked = false;
      bikeSpeed = 0;
      bikeSteerVisual = 0;
      virtualMoveX = 0;
      virtualMoveY = 0;
      lookPointerId = null;
      ubikeRig.visible = false;
      world.parkedPlayerBike.visible = false;
      for (const r of world.raiders) {
        r.state = 'inactive';
        r.hp = r.maxHp;
        r.rig.root.visible = false;
        r.rig.root.rotation.set(0, Math.PI, 0);
      }
      updateWeaponViewmodel(performance.now());
      applySceneSpawn('floor');
      reportBikeState(true);
    },
    dispose() {
      cancelAnimationFrame(frame); if (ownsLock()) document.exitPointerLock();
      controller.abort(); resizeObserver.disconnect();
      for (const resource of resources) resource.dispose();
      renderer?.dispose(); surface.remove();
    },
  };
}
