import * as THREE from 'three';
import type { InteractId, NpcId, NpcState, SceneId } from './comedy.ts';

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
  senpai: NpcRig;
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
  updateMarquee: (text: string, alarm: boolean) => void;
  updateRooftopSign: (unlocked: boolean) => void;
  updateElevatorSign: (holidayOpen: boolean) => void;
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

export function buildComedyWorlds(scene: THREE.Scene, kit: RoomBuildKit): DynamicWorldHandles {
  const spots: InteractSpot[] = [];

  const groups: Record<SceneId, THREE.Group> = {
    floor: new THREE.Group(),
    rooftop: new THREE.Group(),
    taipei: new THREE.Group(),
    yacht: new THREE.Group(),
    park: new THREE.Group(),
  };
  groups.floor.name = 'scene-floor';
  for (const id of ['floor', 'rooftop', 'taipei', 'yacht', 'park'] as const) {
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
  // 1. FLOOR EXPANSION (Pantry + Altar + Boss Office + Quant Kai + Desk Props)
  // =========================================================================
  const floor = groups.floor;

  // Extended room shell around original core (z = -4.72 stays front window)
  const floorColors = [0x565652, 0x5e5c56, 0x545450, 0x605d56].map(v => kit.material(v, 0.83));
  kit.box(0, -0.12, 1.5, 16.0, 0.21, 13.0, matte, 0, 0, 0, floor);
  for (let i = 0; i < 58; i++) {
    const x = -7.8 + i * 0.273;
    for (let j = -1; j <= 5; j++) {
      const z = -4.67 + j * 2.42 + (i % 3) * 0.78;
      if (z > 7.75 || z < -5.2) continue;
      kit.box(x, -0.006, z, 0.269, 0.019, 2.413, floorColors[(i + j + 5) % 4], 0, 0, 0, floor);
    }
  }
  // Ceiling, Back Wall, East Wall, West Window Sill & Mullions
  kit.box(0, 3.7, 1.5, 16.0, 0.18, 12.8, darkWall, 0, 0, 0, floor);
  kit.box(0, 1.82, 7.75, 16.0, 3.64, 0.18, darkWall, 0, 0, 0, floor);
  kit.box(7.85, 1.82, 1.5, 0.16, 3.64, 12.8, darkWall, 0, 0, 0, floor);
  kit.box(-7.85, 0.22, 1.5, 0.17, 0.44, 12.6, darkWall, 0, 0, 0, floor);
  kit.box(-7.84, 0.445, 1.5, 0.24, 0.055, 12.6, iron, 0, 0, 0, floor);
  kit.box(0, 0.22, -4.72, 15.8, 0.44, 0.17, darkWall, 0, 0, 0, floor);
  kit.box(0, 0.445, -4.69, 15.8, 0.055, 0.26, iron, 0, 0, 0, floor);
  kit.box(0, 3.42, -4.7, 15.8, 0.046, 0.1, windowSeal, 0, 0, 0, floor);
  for (let i = -1; i <= 9; i++) {
    const x = -6.2 + i * 1.55;
    if (x < -7.85 || x > 7.85) continue;
    kit.box(x, 2.02, -4.72, 0.075, 3.2, 0.13, windowSeal, 0, 0, 0, floor);
    kit.box(x - 0.026, 2.02, -4.648, 0.012, 3.2, 0.012, paleIron, 0, 0, 0, floor);
  }
  for (let z = -4.72; z < 7.8; z += 1.65) {
    kit.box(-7.85, 2.02, z, 0.14, 3.2, 0.075, windowSeal, 0, 0, 0, floor);
  }
  for (const x of [-5.8, -2.1, 1.9, 5.7]) {
    kit.box(x, 3.47, 1.2, 0.16, 0.07, 11.0, black, 0, 0, 0, floor);
    kit.box(x, 3.426, 1.2, 0.075, 0.016, 10.85, warmWhite, 0, 0, 0, floor);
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

  // 3D Wall LED Marquee above front window facing player desk
  const marqueeCanvas = kit.canvasOf(1024, 112);
  const marqueeMap = kit.texture(marqueeCanvas);
  kit.box(0, 3.06, -4.57, 4.9, 0.56, 0.09, black, 0, 0, 0, floor);
  kit.mesh(
    new THREE.PlaneGeometry(4.74, 0.44),
    kit.keep(new THREE.MeshBasicMaterial({ map: marqueeMap })),
    0,
    3.06,
    -4.515,
    floor,
  );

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

  // Quant Engineer Kai's Desk (-4.55, 0, -0.85)
  kit.box(-4.55, 0.77, -0.85, 2.1, 0.07, 1.0, walnut, 0, 0, 0, floor);
  kit.box(-5.4, 0.37, -0.85, 0.08, 0.72, 0.85, iron, 0, 0, 0, floor);
  kit.box(-3.7, 0.37, -0.85, 0.08, 0.72, 0.85, iron, 0, 0, 0, floor);
  for (const mx of [-4.95, -4.15]) {
    kit.box(mx, 1.15, -1.16, 0.7, 0.44, 0.05, shell, 0, 0, 0, floor);
    kit.mesh(new THREE.PlaneGeometry(0.64, 0.38), crimsonScreen, mx, 1.15, -1.13, floor);
  }
  const kaiSign = kit.canvasOf(512, 128);
  paintSignCanvas(kaiSign, '量化模型：失控中', '已買入冷凍豬腩肉期貨 400 口', '#ff7b72');
  kit.mesh(
    new THREE.PlaneGeometry(1.15, 0.28),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(kaiSign) })),
    -4.55,
    1.56,
    -1.15,
    floor,
  );
  // Stacked energy drink cans
  for (let i = 0; i < 6; i++) {
    const cx = -3.88 + (i % 3) * 0.095;
    const cy = i >= 3 ? 0.99 : 0.87;
    kit.mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.12, 10), kit.material(0x41cf95, 0.3, 0.5), cx, cy, -0.58, floor);
  }

  // Pantry & Golden Bull Altar (West Zone: x around -6.7, z = 2.55 & 4.95)
  // Broken Espresso Counter
  kit.box(-6.8, 0.42, 2.55, 1.25, 0.84, 0.92, kit.material(0x3a4147, 0.75), 0, 0, 0, floor);
  kit.box(-6.8, 0.86, 2.55, 1.32, 0.05, 0.98, walnut, 0, 0, 0, floor);
  kit.box(-6.85, 1.15, 2.55, 0.52, 0.52, 0.45, kit.material(0x7c868a, 0.3, 0.7), 0, 0, 0, floor);
  kit.box(-6.54, 1.14, 2.55, 0.09, 0.16, 0.18, black, 0, 0, 0, floor);
  const espressoSign = kit.canvasOf(384, 120);
  paintSignCanvas(espressoSign, '義式咖啡機（故障報修中）', '用力拍兩下還能擠出濃縮', '#ffa069');
  const esSignMesh = kit.mesh(
    new THREE.PlaneGeometry(0.92, 0.29),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(espressoSign) })),
    -6.16,
    1.62,
    2.55,
    floor,
  );
  esSignMesh.rotation.y = Math.PI / 2;
  spots.push({
    id: 'espresso',
    label: '硬拍故障咖啡機沖雙倍濃縮',
    scene: 'floor',
    x: -6.5,
    y: 1.15,
    z: 2.55,
    radius: 2.35,
  });

  // Golden Bull Faith Altar
  const altarRed = kit.material(0x7e2524, 0.85);
  kit.box(-6.75, 0.41, 4.95, 1.32, 0.82, 1.15, walnut, 0, 0, 0, floor);
  kit.box(-6.75, 0.84, 4.95, 1.38, 0.05, 1.22, altarRed, 0, 0, 0, floor);
  // Bull statue facing east (+x)
  kit.box(-6.8, 1.05, 4.95, 0.48, 0.28, 0.24, brass, 0, 0, 0, floor);
  kit.box(-6.5, 1.16, 4.95, 0.2, 0.22, 0.22, brass, 0, 0, -0.18, floor);
  kit.rod(-6.45, 1.25, 4.86, -6.34, 1.38, 4.78, 0.022, brass, floor);
  kit.rod(-6.45, 1.25, 5.04, -6.34, 1.38, 5.12, 0.022, brass, floor);
  for (const lz of [4.86, 5.04]) {
    for (const lx of [-6.96, -6.62]) {
      kit.box(lx, 0.9, lz, 0.055, 0.14, 0.055, brass, 0, 0, 0, floor);
    }
  }
  // Incense burner + 3 sticks
  kit.mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.1, 14), brass, -6.28, 0.91, 4.95, floor);
  for (const dz of [-0.028, 0, 0.028]) {
    kit.rod(-6.28, 0.95, 4.95 + dz, -6.26, 1.21, 4.95 + dz, 0.005, kit.material(0xa04839, 0.8), floor);
    kit.box(-6.26, 1.22, 4.95 + dz, 0.015, 0.018, 0.015, kit.unlit(0xff6b3d), 0, 0, 0, floor);
  }
  // Two packs of Green Kuai-Kuai ("乖乖" keeps stocks green!)
  const kuaiCanvas = kit.canvasOf(160, 200);
  paintSignCanvas(kuaiCanvas, '乖乖', '美股全綠', '#73d6aa', '#1f5e39');
  const kuaiMat = kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(kuaiCanvas) }));
  for (const kz of [4.55, 5.34]) {
    kit.box(-6.32, 0.97, kz, 0.14, 0.22, 0.18, kit.material(0x2f874f, 0.6), 0, 0, 0, floor);
    const front = kit.mesh(new THREE.PlaneGeometry(0.16, 0.2), kuaiMat, -6.245, 0.97, kz, floor);
    front.rotation.y = Math.PI / 2;
  }
  const altarSign = kit.canvasOf(440, 128);
  paintSignCanvas(altarSign, '華爾街金牛祭壇', '拜完乖乖抽運勢靈籤', '#f2cf7e', '#281617');
  const altarSignMesh = kit.mesh(
    new THREE.PlaneGeometry(1.18, 0.34),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(altarSign) })),
    -7.4,
    1.72,
    4.95,
    floor,
  );
  altarSignMesh.rotation.y = Math.PI / 2;
  spots.push({
    id: 'altar',
    label: '參拜金牛祭壇抽今日運勢籤',
    scene: 'floor',
    x: -6.35,
    y: 1.05,
    z: 4.95,
    radius: 2.35,
  });

  // Boss's Fishbowl Office (East Back Zone: x >= 4.0, z >= 2.2)
  // Front partition z = 2.2
  kit.box(5.92, 0.45, 2.2, 3.85, 0.9, 0.12, darkWall, 0, 0, 0, floor);
  kit.box(5.92, 3.25, 2.2, 3.85, 0.78, 0.12, darkWall, 0, 0, 0, floor);
  for (const mx of [4.0, 5.28, 6.56, 7.82]) {
    kit.box(mx, 1.9, 2.2, 0.08, 2.3, 0.12, windowSeal, 0, 0, 0, floor);
  }
  // West partition x = 4.0 (doorway open between z = 2.65 and z = 4.25)
  kit.box(4.0, 1.82, 2.42, 0.12, 3.64, 0.46, darkWall, 0, 0, 0, floor);
  kit.box(4.0, 3.25, 3.45, 0.12, 0.78, 1.65, darkWall, 0, 0, 0, floor);
  kit.box(4.0, 0.45, 6.0, 0.12, 0.9, 3.5, darkWall, 0, 0, 0, floor);
  kit.box(4.0, 3.25, 6.0, 0.12, 0.78, 3.5, darkWall, 0, 0, 0, floor);
  for (const mz of [4.25, 5.45, 6.65]) {
    kit.box(4.0, 1.9, mz, 0.12, 2.3, 0.08, windowSeal, 0, 0, 0, floor);
  }
  const bossPlaque = kit.canvasOf(384, 96);
  paintSignCanvas(bossPlaque, '執行長高爾夫魚缸室', '員工禁入（除非你賠光了）', '#f2cf7e');
  const bossPlaqueMesh = kit.mesh(
    new THREE.PlaneGeometry(0.95, 0.24),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(bossPlaque) })),
    3.92,
    2.62,
    3.45,
    floor,
  );
  bossPlaqueMesh.rotation.y = -Math.PI / 2;

  // Putting Green + Decorative Boss
  kit.box(5.95, 0.018, 4.4, 2.3, 0.02, 0.74, kit.material(0x2f7c4a, 0.92), 0, 0, 0, floor);
  kit.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 14), black, 5.0, 0.022, 4.4, floor);
  kit.rod(5.0, 0.03, 4.4, 5.0, 0.62, 4.4, 0.01, paleIron, floor);
  kit.box(5.06, 0.56, 4.4, 0.12, 0.08, 0.015, kit.material(0xdc4a3e, 0.6), 0, 0, 0, floor);
  kit.mesh(new THREE.SphereGeometry(0.026, 8, 8), kit.material(0xffffff, 0.4), 6.25, 0.04, 4.4, floor);
  // Boss figure with putter
  const bossRig = createNpcRig(kit, floor, 'senpai', {
    shirt: 0x202938,
    pants: 0x161a20,
    skin: 0xe8bfa0,
    hair: 0xbac2c8,
    tie: 0xd24c44,
  });
  bossRig.root.position.set(6.85, 0, 4.4);
  bossRig.root.rotation.y = -Math.PI / 2;
  bossRig.bubbleCanvas.width = 512;
  paintSignCanvas(bossRig.bubbleCanvas, '總裁（果嶺推桿中）', '「風險你們扛，獎金我來領！」', '#f2cf7e');
  bossRig.bubbleMap.needsUpdate = true;
  kit.rod(0.05, -0.45, 0.05, 0.05, -1.16, 0.38, 0.01, paleIron, bossRig.rightArm);

  // Industrial Paper Shredder (4.85, 0, 6.45)
  kit.box(4.85, 0.44, 6.45, 0.66, 0.88, 0.52, shell, 0, 0, 0, floor);
  kit.box(4.85, 0.9, 6.45, 0.62, 0.06, 0.46, iron, 0, 0, 0, floor);
  kit.box(4.85, 0.94, 6.45, 0.42, 0.02, 0.05, black, 0, 0, 0, floor);
  kit.box(4.85, 1.0, 6.45, 0.28, 0.16, 0.015, kit.material(0xf0ece0, 0.9), 0, 0, 0.08, floor);
  const shredSign = kit.canvasOf(384, 112);
  paintSignCanvas(shredSign, '《風險控管守則》回收處', '工業級碎紙機（停損是什麼？）', '#ffa069');
  kit.mesh(
    new THREE.PlaneGeometry(0.86, 0.25),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(shredSign) })),
    4.85,
    1.32,
    6.45,
    floor,
  );
  spots.push({
    id: 'shredder',
    label: '把風險控管手冊塞進碎紙機',
    scene: 'floor',
    x: 4.85,
    y: 0.92,
    z: 6.45,
    radius: 2.3,
  });

  // Back Escape Door to Rooftop (left: x = -1.35, z = 7.66)
  kit.box(-1.35, 1.24, 7.65, 1.32, 2.48, 0.12, iron, 0, 0, 0, floor);
  kit.box(-1.35, 1.2, 7.61, 1.14, 2.34, 0.08, kit.material(0x4f5a61, 0.5, 0.4), 0, 0, 0, floor);
  kit.box(-1.79, 1.16, 7.54, 0.16, 0.04, 0.06, paleIron, 0, 0, 0, floor);
  const rooftopSignCanvas = kit.canvasOf(512, 112);
  const rooftopSignMap = kit.texture(rooftopSignCanvas);
  kit.mesh(
    new THREE.PlaneGeometry(1.48, 0.32),
    kit.keep(new THREE.MeshBasicMaterial({ map: rooftopSignMap, side: THREE.DoubleSide })),
    -1.35,
    2.78,
    7.62,
    floor,
  ).rotation.y = Math.PI;
  spots.push({
    id: 'rooftop-door',
    label: '推開 43F 信義天台逃生門吹風',
    scene: 'floor',
    x: -1.35,
    y: 1.35,
    z: 7.5,
    radius: 2.45,
  });

  // Back Elevator to Taipei Street (right: x = 1.45, z = 7.66)
  kit.box(1.45, 1.26, 7.65, 1.65, 2.52, 0.12, iron, 0, 0, 0, floor);
  kit.box(1.06, 1.2, 7.6, 0.7, 2.36, 0.07, kit.material(0x8c979e, 0.35, 0.65), 0, 0, 0, floor);
  kit.box(1.84, 1.2, 7.6, 0.7, 2.36, 0.07, kit.material(0x8c979e, 0.35, 0.65), 0, 0, 0, floor);
  kit.box(1.45, 1.2, 7.58, 0.03, 2.36, 0.08, black, 0, 0, 0, floor);
  kit.box(2.38, 1.18, 7.59, 0.14, 0.24, 0.05, shell, 0, 0, 0, floor);
  kit.box(2.38, 1.21, 7.56, 0.04, 0.04, 0.02, teal, 0, 0, 0, floor);
  const elevatorSignCanvas = kit.canvasOf(512, 112);
  const elevatorSignMap = kit.texture(elevatorSignCanvas);
  kit.mesh(
    new THREE.PlaneGeometry(1.64, 0.34),
    kit.keep(new THREE.MeshBasicMaterial({ map: elevatorSignMap, side: THREE.DoubleSide })),
    1.45,
    2.78,
    7.62,
    floor,
  ).rotation.y = Math.PI;
  spots.push({
    id: 'taipei-door',
    label: '搭電梯下樓逛台北街頭（休市放假專用）',
    scene: 'floor',
    x: 1.45,
    y: 1.35,
    z: 7.5,
    radius: 2.55,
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
  ahzhe.root.position.set(0, 0, 2.9);
  spots.push({
    id: 'npc-ahzhe',
    label: '偷聽實習生冥燈阿哲喊單',
    scene: 'floor',
    x: 0,
    y: 1.5,
    z: 2.9,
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
  floorAuntie.root.position.set(-1.2, 0, 4.9);
  // Rolling mop bucket attached beside Auntie
  kit.box(0.45, 0.24, 0.15, 0.36, 0.36, 0.34, kit.material(0xe1bd44, 0.55), 0, 0, 0, floorAuntie.root);
  spots.push({
    id: 'npc-auntie',
    label: '請教掃地阿姨林姐明牌',
    scene: 'floor',
    x: -1.2,
    y: 1.5,
    z: 4.9,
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
  kai.root.position.set(-4.55, 0, -0.05);
  kai.root.rotation.y = Math.PI;
  spots.push({
    id: 'npc-kai',
    label: '關心隔壁崩潰的量化工程師阿凱',
    scene: 'floor',
    x: -4.55,
    y: 1.35,
    z: -0.05,
    radius: 2.6,
    anchor: kai.root,
    yOffset: 1.35,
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
  const taipeiSkyF = kit.mesh(new THREE.PlaneGeometry(89, 24, 18, 3), kit.skyWallMat, 0, 6.2, -33, taipei);
  taipeiSkyF.rotation.y = 0;
  const taipeiSkyL = kit.mesh(new THREE.PlaneGeometry(90, 24, 18, 3), kit.skyWallMat, -34, 6.2, -2, taipei);
  taipeiSkyL.rotation.y = Math.PI / 2;
  const taipeiSkyR = kit.mesh(new THREE.PlaneGeometry(90, 24, 18, 3), kit.skyWallMat, 34, 6.2, -2, taipei);
  taipeiSkyR.rotation.y = -Math.PI / 2;

  kit.box(0, -0.14, 0, 24, 0.24, 24, kit.material(0x282d33, 0.96), 0, 0, 0, taipei);
  kit.box(0, 0.01, 0, 4.9, 0.04, 13.0, kit.material(0x32373e, 0.94), 0, 0, 0, taipei);
  const yellowLine = kit.unlit(0xe7be5b);
  for (let lz = -5.2; lz <= 4.6; lz += 1.6) {
    kit.box(0, 0.033, lz, 0.12, 0.01, 0.8, yellowLine, 0, 0, 0, taipei);
  }
  const sidewalkMat = kit.material(0x5d5750, 0.9);
  kit.box(-4.65, 0.04, 0, 4.4, 0.1, 13.0, sidewalkMat, 0, 0, 0, taipei);
  kit.box(4.65, 0.04, 0, 4.4, 0.1, 13.0, sidewalkMat, 0, 0, 0, taipei);
  kit.box(-6.45, 2.1, 0, 0.4, 4.2, 13.0, darkWall, 0, 0, 0, taipei);
  kit.box(6.45, 2.1, 0, 0.4, 4.2, 13.0, darkWall, 0, 0, 0, taipei);
  kit.box(-5.25, 3.6, 0, 2.4, 0.18, 13.0, concrete, 0, 0, 0, taipei);
  kit.box(5.25, 3.6, 0, 2.4, 0.18, 13.0, concrete, 0, 0, 0, taipei);

  // Iconic 3D Distant Taipei 101 Landmark towering beyond the street (1.4, 0, -24)
  const t101Mat = kit.material(0x385f70, 0.42, 0.38);
  const t101Trim = kit.unlit(0x88e0cb);
  kit.box(1.4, 2.2, -24, 3.8, 4.4, 3.8, t101Mat, 0, 0, 0, taipei);
  for (let tier = 0; tier < 8; tier++) {
    const ty = 5.2 + tier * 1.95;
    const w = 3.2 - tier * 0.06;
    kit.box(1.4, ty, -24, w, 1.75, w, t101Mat, 0, 0, 0, taipei);
    kit.box(1.4, ty + 0.85, -24, w + 0.16, 0.1, w + 0.16, t101Trim, 0, 0, 0, taipei);
  }
  kit.box(1.4, 20.6, -24, 1.6, 1.4, 1.6, t101Mat, 0, 0, 0, taipei);
  kit.rod(1.4, 21.3, -24, 1.4, 25.5, -24, 0.14, paleIron, taipei);
  kit.box(1.4, 25.6, -24, 0.25, 0.25, 0.25, kit.unlit(0xff5b57), 0, 0, 0, taipei);
  kit.box(-9.2, 7.5, -21, 5.2, 15, 4.4, kit.material(0x2a3b4e, 0.55), 0, 0, 0, taipei);
  kit.box(10.5, 6.2, -20, 4.6, 12.4, 4.2, kit.material(0x314054, 0.55), 0, 0, 0, taipei);

  // Attraction 1: Boba Tea Stand (-4.4, 0, 0.8)
  kit.box(-4.75, 0.5, 0.8, 1.2, 1.0, 2.2, kit.material(0x3f6b58, 0.65), 0, 0, 0, taipei);
  kit.box(-4.75, 1.04, 0.8, 1.32, 0.08, 2.3, walnut, 0, 0, 0, taipei);
  kit.mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.24, 12), kit.material(0xf0cb92, 0.4), -4.38, 1.2, 0.55, taipei);
  kit.mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.24, 12), kit.material(0xf0cb92, 0.4), -4.38, 1.2, 1.05, taipei);
  const bobaSign = kit.canvasOf(440, 128);
  paintSignCanvas(bobaSign, '🧋 正宗台灣手搖飲', '全糖珍奶＋大冰奶 $60（續命神器）', '#73d6aa', '#132820');
  const bobaSignMesh = kit.mesh(
    new THREE.PlaneGeometry(1.7, 0.48),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(bobaSign), side: THREE.DoubleSide })),
    -4.25,
    2.45,
    0.8,
    taipei,
  );
  bobaSignMesh.rotation.y = Math.PI / 2;
  spots.push({
    id: 'boba',
    label: '🧋 買一杯全糖珍奶大冰奶（喝完爆衝）',
    scene: 'taipei',
    x: -4.2,
    y: 1.25,
    z: 0.8,
    radius: 2.6,
  });

  // Attraction 2: Crispy Fried Chicken Stall (-4.4, 0, -2.8)
  kit.box(-4.75, 0.5, -2.8, 1.2, 1.0, 2.3, kit.material(0x88352f, 0.7), 0, 0, 0, taipei);
  kit.box(-4.75, 1.04, -2.8, 1.32, 0.08, 2.4, kit.material(0xb88f64, 0.6), 0, 0, 0, taipei);
  for (const lz of [-3.5, -2.8, -2.1]) {
    kit.mesh(new THREE.SphereGeometry(0.18, 12, 10), kit.unlit(0xf25b49), -4.1, 2.7, lz, taipei);
  }
  const chickenSign = kit.canvasOf(440, 128);
  paintSignCanvas(chickenSign, '🐔 豪大脆皮雞排攤', '比臉大雞排 · 要切不要辣！', '#ffa069', '#2b1413');
  const chickenSignMesh = kit.mesh(
    new THREE.PlaneGeometry(1.7, 0.48),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(chickenSign), side: THREE.DoubleSide })),
    -4.25,
    2.25,
    -2.8,
    taipei,
  );
  chickenSignMesh.rotation.y = Math.PI / 2;
  spots.push({
    id: 'chicken',
    label: '🐔 買比臉大脆皮雞排（要切小辣）',
    scene: 'taipei',
    x: -4.2,
    y: 1.25,
    z: -2.8,
    radius: 2.6,
  });

  // Attraction 3: Neon Claw Machine Arcade (4.4, 0, -2.2)
  for (const cz of [-3.0, -1.6]) {
    kit.box(4.85, 0.52, cz, 0.95, 1.04, 0.95, kit.material(0xd2558d, 0.45), 0, 0, 0, taipei);
    kit.box(4.85, 1.98, cz, 0.95, 0.34, 0.95, kit.material(0x49c2df, 0.4), 0, 0, 0, taipei);
    kit.box(5.25, 1.42, cz, 0.14, 0.84, 0.92, shell, 0, 0, 0, taipei);
    kit.box(4.42, 1.42, cz, 0.08, 0.84, 0.08, paleIron, 0, 0, 0, taipei);
  }
  kit.mesh(new THREE.SphereGeometry(0.16, 10, 8), brass, 4.82, 1.18, -3.0, taipei);
  kit.box(4.82, 1.18, -1.6, 0.22, 0.28, 0.22, kit.material(0x2f874f, 0.6), 0, 0, 0, taipei);
  const clawHead = new THREE.Group();
  clawHead.position.set(4.82, 1.72, -2.3);
  taipei.add(clawHead);
  kit.rod(0, 0.15, 0, 0, -0.22, 0, 0.015, paleIron, clawHead);
  kit.box(0, -0.24, 0, 0.16, 0.06, 0.16, brass, 0, 0, 0, clawHead);
  const clawSign = kit.canvasOf(440, 128);
  paintSignCanvas(clawSign, '🕹️ 10元保夾娃娃屋', '夾到金牛或綠乖乖就能財富自由', '#ff85d0', '#1d1024');
  const clawSignMesh = kit.mesh(
    new THREE.PlaneGeometry(1.75, 0.48),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(clawSign), side: THREE.DoubleSide })),
    4.25,
    2.55,
    -2.3,
    taipei,
  );
  clawSignMesh.rotation.y = -Math.PI / 2;
  spots.push({
    id: 'claw',
    label: '🕹️ 投十塊玩霓虹保夾娃娃機',
    scene: 'taipei',
    x: 4.2,
    y: 1.25,
    z: -2.2,
    radius: 2.6,
  });

  // Attraction 4: Parked Taiwan Scooters & YouBike (4.3, 0, 1.8)
  for (const sz of [1.2, 2.3]) {
    kit.box(4.4, 0.48, sz, 1.25, 0.42, 0.46, kit.material(sz < 1.8 ? 0x2d69a8 : 0xd85349, 0.45), 0.1, 0, 0, taipei);
    kit.box(3.95, 0.85, sz, 0.16, 0.5, 0.36, shell, 0.1, 0, 0, taipei);
    kit.box(3.88, 1.0, sz, 0.1, 0.14, 0.14, warmWhite, 0.1, 0, 0, taipei);
  }
  const scooterSign = kit.canvasOf(440, 112);
  paintSignCanvas(scooterSign, '🛵 YouBike ＆ 機車停靠區', '台北通勤神車・按喇叭催落！', '#f5cf66', '#211d11');
  const scSignMesh = kit.mesh(
    new THREE.PlaneGeometry(1.55, 0.4),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(scooterSign), side: THREE.DoubleSide })),
    4.25,
    2.1,
    1.75,
    taipei,
  );
  scSignMesh.rotation.y = -Math.PI / 2;
  spots.push({
    id: 'scooter',
    label: '🛵 騎 YouBike ＆ 按台灣機車喇叭',
    scene: 'taipei',
    x: 4.1,
    y: 1.0,
    z: 1.75,
    radius: 2.6,
  });

  // Taipei Holiday Street NPCs
  const taipeiAuntie = createNpcRig(kit, taipei, 'auntie', {
    shirt: 0xb97a82,
    pants: 0x2c343d,
    skin: 0xe3b897,
    hair: 0x453e3d,
    apron: true,
  });
  taipeiAuntie.root.position.set(-2.7, 0, -2.4);
  taipeiAuntie.root.rotation.y = 0.5;
  spots.push({
    id: 'npc-auntie',
    label: '跟放假逛夜市的掃地阿姨打招呼',
    scene: 'taipei',
    x: -2.7,
    y: 1.45,
    z: -2.4,
    radius: 2.6,
    anchor: taipeiAuntie.root,
    yOffset: 1.45,
  });

  const taipeiAhzhe = createNpcRig(kit, taipei, 'ahzhe', {
    shirt: 0x5c7260,
    pants: 0x2c3438,
    skin: 0xebc6a8,
    hair: 0x222024,
  });
  taipeiAhzhe.root.position.set(2.8, 0, -2.2);
  taipeiAhzhe.root.rotation.y = -0.6;
  spots.push({
    id: 'npc-ahzhe',
    label: '看阿哲被保夾娃娃機收割',
    scene: 'taipei',
    x: 2.8,
    y: 1.45,
    z: -2.2,
    radius: 2.6,
    anchor: taipeiAhzhe.root,
    yOffset: 1.45,
  });

  // Office Tower Lobby Return Elevator (0, 0, 5.75)
  kit.box(0, 1.5, 5.85, 2.4, 3.0, 0.3, iron, 0, 0, 0, taipei);
  kit.box(-0.48, 1.35, 5.68, 0.82, 2.5, 0.08, kit.material(0x88959d, 0.35, 0.6), 0, 0, 0, taipei);
  kit.box(0.48, 1.35, 5.68, 0.82, 2.5, 0.08, kit.material(0x88959d, 0.35, 0.6), 0, 0, 0, taipei);
  const taipeiBackSign = kit.canvasOf(460, 112);
  paintSignCanvas(taipeiBackSign, '🏢 NIGHTDESK 台北信義總部', '按 E 搭電梯回 42F 交易大廳', '#ffa069');
  kit.mesh(
    new THREE.PlaneGeometry(1.85, 0.42),
    kit.keep(new THREE.MeshBasicMaterial({ map: kit.texture(taipeiBackSign), side: THREE.DoubleSide })),
    0,
    2.55,
    5.62,
    taipei,
  ).rotation.y = Math.PI;
  spots.push({
    id: 'floor-door',
    label: '搭電梯回 42F 台北信義交易室',
    scene: 'taipei',
    x: 0,
    y: 1.4,
    z: 5.55,
    radius: 2.6,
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
  // Dynamic Texture Updaters
  // =========================================================================
  let lastMarqueeKey = '';
  function updateMarquee(text: string, alarm: boolean): void {
    const key = `${alarm ? 1 : 0}|${text}`;
    if (key === lastMarqueeKey) return;
    lastMarqueeKey = key;
    paintSignCanvas(
      marqueeCanvas,
      alarm ? '🚨 EMERGENCY PANIC ALARM 🚨' : 'NIGHTDESK TAIPEI // 台北信義 42F 美股桌',
      text,
      alarm ? '#ff5f57' : '#ffa069',
      alarm ? '#290d0e' : '#0b141b',
    );
    marqueeMap.needsUpdate = true;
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
  updateRooftopSign(false);
  updateElevatorSign(false);

  return {
    groups,
    spots,
    npcs: {
      kevin: floorKevin,
      ahzhe,
      auntie: floorAuntie,
      kai,
      senpai,
    },
    floorKevin,
    yachtKevin,
    floorAuntie,
    parkAuntie,
    taipeiAuntie,
    ahzhe,
    taipeiAhzhe,
    kai,
    senpai,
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
    updateMarquee,
    updateRooftopSign,
    updateElevatorSign,
    updateNpcBubble,
  };
}
