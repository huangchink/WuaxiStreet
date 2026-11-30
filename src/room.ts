import * as THREE from 'three';

type Quote = {
  price: number;
  time: number;
  history?: number[];
  source?: string;
  referenceOnly?: boolean;
  marketDate?: string;
};
type RoomHooks = {
  onInteract: () => void;
  onProximity: (near: boolean) => void;
  onLookMode: (locked: boolean) => void;
};
const symbols = ['AAPL', 'MSFT', 'NVDA'];
const etClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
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
  function landmark(x: number, top: number, w: number, artDeco: boolean) {
    const cx = x + w / 2;
    g.fillStyle = '#303b51';
    const tiers = artDeco ? [[0, 135, 1], [.1, 74, .8], [.22, 40, .56], [.32, 21, .36], [.41, 4, .18]] :
      [[0, 48, 1], [.10, 23, .83], [.18, 14, .65], [.23, 4, .53]];
    for (const [inset, dy, scale] of tiers) {
      g.fillStyle = '#334157';
      g.fillRect(x + w * inset, top + dy, w * scale, 1000 - top - dy);
      g.fillStyle = 'rgba(8,23,41,.43)';
      g.fillRect(x + w * (inset + scale * .71), top + dy, w * scale * .29, 1000 - top - dy);
      g.fillStyle = artDeco ? '#dfbd99' : '#8eaebd';
      g.fillRect(x + w * inset, top + dy, w * scale * .72, 1.8);
      for (let yy = top + dy + 5; yy < 960; yy += 7) {
        for (let xx = x + w * inset + 3; xx < x + w * (inset + scale) - 3; xx += 6) {
          g.fillStyle = random() < .32 ? 'rgba(239,204,144,.8)' : 'rgba(133,165,181,.31)';
          g.fillRect(xx, yy, 2.6, 2.1);
        }
      }
    }
    g.fillStyle = '#3a4356';
    g.fillRect(cx - 1.3, top - 36, 2.6, 42);
    g.fillStyle = '#ecc3a4'; g.fillRect(cx - 1.25, top - 36, 2.5, 8);
    g.fillStyle = '#ec8277'; g.fillRect(cx - 1, top - 38, 2, 2);
  }
  landmark(930, 397, 60, true);
  landmark(1578, 443, 73, false);
  landmark(2470, 437, 56, true);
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
  g.beginPath(); g.moveTo(points[0][0], y + h);
  for (const [xx, yy] of points) g.lineTo(xx, yy);
  g.lineTo(points[points.length - 1][0], y + h); g.closePath();
  const fill = g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, color + '55'); fill.addColorStop(1, color + '04');
  g.fillStyle = fill; g.fill();
  g.beginPath(); g.strokeStyle = color; g.lineWidth = 3;
  points.forEach(([xx, yy], i) => i ? g.lineTo(xx, yy) : g.moveTo(xx, yy));
  g.stroke();
  const last = points[points.length - 1];
  g.beginPath(); g.arc(last[0], last[1], 3, 0, 2 * Math.PI);
  g.fillStyle = color; g.fill();
}

function paintDisplay(canvas: HTMLCanvasElement, slot: number, quotes: Record<string, Quote>, histories: Record<string, number[]>, selected: string) {
  const g = canvas.getContext('2d')!;
  const color = slot === 0 ? '#80becf' : slot === 2 ? '#9fcab8' : '#88ecc9';
  const ticker = slot === 1 ? selected : symbols.filter(s => s !== selected)[slot === 0 ? 0 : 1] || selected;
  const q = quotes[ticker];
  const {width: w, height: h} = canvas;
  g.fillStyle = '#0a151c'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#132630'; g.fillRect(0, 0, w, 30);
  g.fillStyle = color; g.fillRect(0, 0, 5, 30);
  const label = (str: string, x: number, y: number, size: number, ink: string, bold = false) => {
    g.fillStyle = ink; g.font = (bold ? 'bold ' : '') + size + 'px Consolas, monospace'; g.fillText(str, x, y);
  };
  label(q?.referenceOnly ? 'ND  /  REGULAR SESSION CLOSE' : 'ND  /  EQUITIES', 15, 20, 14, '#cde5e9', true);
  label('US  /  USD', w - 90, 20, 13, color);
  if (q?.referenceOnly) {
    label(ticker, 26, 112, 64, '#e7f3f2', true);
    label('$' + q.price.toFixed(2), 24, 230, 68, color, true);
    if (q.history && q.history.length > 1) plot(g, q.history, 350, 78, w - 380, 150, color);
    label((q.marketDate || 'DATE UNAVAILABLE') + '   /   US EASTERN', 26, 293, 25, '#c1d3da');
    g.fillStyle = '#20343f'; g.fillRect(0, h - 48, w, 1);
    label(q.source || 'US EQUITIES', 26, h - 21, 14, color);
    label('CLOSING PRICE', w - 133, h - 21, 14, '#b9c9cd');
    return;
  }
  label(ticker, 18, 78, 39, '#e7f3f2', true);
  label(q ? q.price.toFixed(2) : '—', 18, 116, 33, color);
  label(q ? etClock.format(q.time) + ' ET' : 'AWAITING TAPE', w - 125, 110, 14, '#94a8b4');
  plot(g, (q && histories[ticker]) || [], 18, 136, w - 36, h - 200, color);
  g.fillStyle = '#20343f'; g.fillRect(0, h - 48, w, 1);
  label(q?.source || 'AWAITING DATA', 18, h - 21, 14, color);
  if (q) label(q.source === 'SIMULATION' ? 'SIMULATED TRADE' : 'LAST TRADE', w - 145, h - 21, 13, '#8ba0ab');
}

// The same camera, collision map and scene work on computers whose browser disables
// WebGL. Store static world-space triangles once; draw only on camera or price changes.
function canvasProjector(surface: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const g = surface.getContext('2d', {alpha:false})!;
  type Vertex = {point: THREE.Vector3; u: number; v: number};
  type Face = {vertices: Vertex[]; normal: THREE.Vector3; color: string; image?: HTMLCanvasElement; twoSided: boolean};
  type ViewPoint = {x:number; y:number; z:number; u:number; v:number};
  const faces: Face[] = [];
  const light = new THREE.Vector3(-.45, .85, .32).normalize();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), model = new THREE.Matrix4();
  scene.updateMatrixWorld(true);
  scene.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const mat = object.material as THREE.MeshStandardMaterial;
    if (mat.transparent) return;
    const geometry = object.geometry, pos = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
    const ids = geometry.getIndex();
    const image = mat.map?.image instanceof HTMLCanvasElement ? mat.map.image : undefined;
    const instances = object instanceof THREE.InstancedMesh ? object.count : 1;
    for (let instance = 0; instance < instances; instance++) {
      model.copy(object.matrixWorld);
      if (object instanceof THREE.InstancedMesh) {
        const local = new THREE.Matrix4(); object.getMatrixAt(instance, local); model.multiply(local);
      }
      const vertices: Vertex[] = [];
      for (let i = 0; i < pos.count; i++) vertices.push({
        point: new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(model),
        u: uv ? uv.getX(i) : 0, v: uv ? 1 - uv.getY(i) : 0,
      });
      for (let i = 0; i < (ids?.count ?? pos.count); i += 3) {
        const vs = [0,1,2].map(offset => vertices[ids ? ids.getX(i + offset) : i + offset]);
        const normal = a.subVectors(vs[1].point, vs[0].point).cross(b.subVectors(vs[2].point, vs[0].point)).clone().normalize();
        const tint = mat.color.clone();
        if (!(mat instanceof THREE.MeshBasicMaterial)) tint.multiplyScalar(.64 + Math.max(0, normal.dot(light)) * .93);
        faces.push({vertices: vs, normal, color: tint.getStyle(), image, twoSided: mat.side === THREE.DoubleSide});
      }
    }
  });
  return () => {
    const w = surface.width, h = surface.height, focal = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    g.fillStyle = '#344661'; g.fillRect(0, 0, w, h);
    camera.updateMatrixWorld();
    const m = camera.matrixWorldInverse.elements;
    const queue: {points:ViewPoint[]; depth:number; face:Face}[] = [];
    for (const face of faces) {
      if (!face.twoSided && a.subVectors(camera.position, face.vertices[0].point).dot(face.normal) <= 0) continue;
      const vertices = face.vertices.map(v => {
        const {x,y,z} = v.point;
        return {x:m[0]*x+m[4]*y+m[8]*z+m[12], y:m[1]*x+m[5]*y+m[9]*z+m[13],
          z:-(m[2]*x+m[6]*y+m[10]*z+m[14]), u:v.u, v:v.v};
      });
      const clipped:ViewPoint[] = [];
      for (let i=0; i<3; i++) {
        const p = vertices[i], q = vertices[(i+1)%3];
        if (p.z >= .035) clipped.push({...p});
        if ((p.z >= .035) === (q.z >= .035)) continue;
        const fraction = (.035-p.z)/(q.z-p.z);
        clipped.push({x:p.x+(q.x-p.x)*fraction, y:p.y+(q.y-p.y)*fraction,z:.035,
          u:p.u+(q.u-p.u)*fraction,v:p.v+(q.v-p.v)*fraction});
      }
      if (clipped.length < 3) continue;
      let depth = 0;
      for (const p of clipped) {depth+=p.z; p.x = w*.5+p.x*focal/p.z; p.y = h*.5-p.y*focal/p.z;}
      if (clipped.every(p=>p.x<0) || clipped.every(p=>p.x>w) || clipped.every(p=>p.y<0) || clipped.every(p=>p.y>h)) continue;
      queue.push({points:clipped,depth:depth/clipped.length,face});
    }
    queue.sort((first,second)=>second.depth-first.depth);
    for (const {points,face} of queue) {
      g.beginPath(); g.moveTo(points[0].x,points[0].y);
      for (let i=1; i<points.length; i++) g.lineTo(points[i].x,points[i].y);
      g.closePath();
      if (!face.image) {g.fillStyle=face.color; g.fill(); g.strokeStyle=face.color; g.lineWidth=.65; g.stroke(); continue;}
      const image=face.image;
      for (let i=1; i<points.length-1; i++) {
        const [p,q,r] = [points[0],points[i],points[i+1]];
        const u1=(q.u-p.u)*image.width, v1=(q.v-p.v)*image.height, u2=(r.u-p.u)*image.width, v2=(r.v-p.v)*image.height;
        const det=u1*v2-u2*v1;
        if (Math.abs(det)<.0001) continue;
        const xx=((q.x-p.x)*v2-(r.x-p.x)*v1)/det, xy=((r.x-p.x)*u1-(q.x-p.x)*u2)/det;
        const yx=((q.y-p.y)*v2-(r.y-p.y)*v1)/det, yy=((r.y-p.y)*u1-(q.y-p.y)*u2)/det;
        g.save(); g.beginPath(); g.moveTo(p.x,p.y); g.lineTo(q.x,q.y); g.lineTo(r.x,r.y); g.closePath(); g.clip();
        g.setTransform(xx,yx,xy,yy,p.x-xx*p.u*image.width-xy*p.v*image.height,p.y-yx*p.u*image.width-yy*p.v*image.height);
        g.drawImage(image,0,0); g.restore();
      }
    }
  };
}

export function createRoom(container: HTMLElement, handlers: RoomHooks) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x344661);
  const gpuCanvas = document.createElement('canvas');
  const context = gpuCanvas.getContext('webgl2', {antialias:true, powerPreference:'low-power'});
  let renderer: THREE.WebGLRenderer | undefined;
  if (context) {
    try { renderer = new THREE.WebGLRenderer({canvas:gpuCanvas,context}); } catch { /* Software projection below. */ }
  }
  if (renderer) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  }
  const surface = renderer?.domElement ?? canvasOf(1, 1);
  Object.assign(surface.style, {display: 'block', width: '100%', height: '100%', outline: 'none', touchAction: 'none', cursor: 'grab'});
  surface.tabIndex = 0;
  surface.setAttribute('aria-label', '第一人稱交易室，點擊轉頭，WASD 移動，E 使用終端');
  container.appendChild(surface);
  const camera = new THREE.PerspectiveCamera(55, 1, .035, 100);
  camera.rotation.order = 'YXZ';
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
  // Batch stationary cuboids, particularly the window mullions, keycaps and parquet.
  const boxBatches = new Map<THREE.Material, THREE.Matrix4[]>();
  const transform = new THREE.Object3D();
  function box(x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material, ry = 0, rx = 0, rz = 0) {
    transform.position.set(x, y, z); transform.rotation.set(rx, ry, rz, 'YXZ');
    transform.scale.set(w, h, d); transform.updateMatrix();
    let batch = boxBatches.get(mat);
    if (!batch) {batch = []; boxBatches.set(mat, batch);}
    batch.push(transform.matrix.clone());
  }
  const black = material(0x18252e, .48, .29);
  const iron = material(0x334047, .43, .45);
  const paleIron = material(0x7a8180, .38, .44);
  const darkWall = material(0x424c55);
  const walnut = material(0x715341, .69);
  const deskEdge = material(0x503f33);
  const matte = material(0x263135, .95);
  const shell = material(0x20282c, .72);
  const keyboard = material(0x41484a);
  const teal = unlit(0x8dd4bb), amber = unlit(0xeac88f);
  const warmWhite = unlit(0xf5d9af), windowSeal = material(0x303b42, .45, .27);
  scene.add(new THREE.HemisphereLight(0xe0edff, 0x736152, 1.55));
  const sun = new THREE.DirectionalLight(0xffdfc9, 2.05);
  sun.position.set(-4, 5, -5); scene.add(sun);
  const interior = new THREE.DirectionalLight(0xb9daee, 1.0);
  interior.position.set(1, 3, 5); scene.add(interior);

  const skyMap = texture(cityPainting());
  const skyWall = keep(new THREE.MeshBasicMaterial({map: skyMap, side: THREE.DoubleSide}));
  mesh(new THREE.PlaneGeometry(89, 24, 18, 3), skyWall, 0, 6.9, -33);
  const leftSky = mesh(new THREE.PlaneGeometry(90, 24, 18, 3), skyWall, -34, 6.9, -2);
  leftSky.rotation.y = Math.PI / 2;
  const rightSky = mesh(new THREE.PlaneGeometry(90, 24, 18, 3), skyWall, 34, 6.9, -2);
  rightSky.rotation.y = -Math.PI / 2;
  const floorColors = [0x565652, 0x5e5c56, 0x545450, 0x605d56].map(v => material(v, .83));
  box(0, -.12, 0, 11.8, .21, 11.4, matte);
  for (let i = 0; i < 43; i++) {
    const x = -5.78 + i * .273;
    for (let j = -1; j <= 4; j++) {
      const z = -4.67 + j * 2.42 + (i % 3) * .78;
      if (z > 6.8 || z < -5.6) continue;
      box(x, -.006, z, .269, .019, 2.413, floorColors[(i + j + 5) % 4]);
    }
  }
  box(0, 3.70, .2, 11.9, .18, 11.1, darkWall);
  box(0, 1.82, 5.55, 11.9, 3.64, .18, darkWall);
  box(5.83, 1.82, .3, .15, 3.64, 10.6, darkWall);
  // Low sills leave the skyline visible over the workstation.
  box(0, .22, -4.72, 11.8, .44, .17, darkWall);
  box(0, .445, -4.69, 11.8, .055, .26, iron);
  box(-5.80, .22, .33, .17, .44, 10.55, darkWall);
  box(-5.79, .445, .33, .24, .055, 10.55, iron);
  for (let i = 0; i <= 7; i++) {
    const x = -5.81 + i * 1.66;
    box(x, 2.02, -4.72, .075, 3.2, .13, windowSeal);
    box(x - .026, 2.02, -4.648, .012, 3.2, .012, paleIron);
  }
  box(0, 3.42, -4.70, 11.75, .046, .1, windowSeal);
  for (let z = -4.73; z < 5.6; z += 1.65) box(-5.81, 2.02, z, .14, 3.2, .075, windowSeal);
  for (const x of [-3.7, -.6, 2.6]) {
    box(x, 3.47, -.5, .16, .07, 6.6, black);
    box(x, 3.426, -.5, .075, .016, 6.46, warmWhite);
  }

  // Desk top, flush modesty panel, underframe and two rectangular steel legs.
  box(-.07, .775, -.98, 3.36, .083, 1.27, walnut);
  box(-.07, .726, -.98, 3.32, .025, 1.245, deskEdge);
  box(-.07, .805, -.985, 2.57, .027, .93, matte);
  for (const x of [-1.5, 1.37]) {
    box(x, .37, -1.0, .084, .70, .092, iron);
    box(x, .071, -.97, .12, .09, 1.05, black);
    box(x, .704, -.97, .13, .06, .99, iron);
  }
  box(-.07, .62, -1.21, 2.93, .13, .067, black);
  box(-.07, .49, -1.49, 2.75, .26, .035, shell);
  // Three independently textured monitors, gently curved around the player.
  const displays: Array<{canvas: HTMLCanvasElement; map: THREE.CanvasTexture}> = [];
  const displaySpecs = [
    {x: -1.13, z: -1.30, y: 1.32, w: .83, h: .465, a: .28},
    {x: -.19, z: -1.43, y: 1.36, w: 1.02, h: .565, a: .035},
    {x: .77, z: -1.34, y: 1.32, w: .84, h: .47, a: -.255},
  ];
  displaySpecs.forEach(({x, y, z, w, h, a}, slot) => {
    const mount = new THREE.Group(); mount.position.set(x, y, z); mount.rotation.y = a; scene.add(mount);
    mesh(new THREE.BoxGeometry(w + .035, h + .054, .053), shell, 0, -.008, 0, mount);
    mesh(new THREE.BoxGeometry(w + .009, h + .009, .005), black, 0, 0, .03, mount);
    const canvas = canvasOf(704, 396); paintDisplay(canvas, slot, {}, {}, 'AAPL');
    const map = texture(canvas);
    const screenMat = keep(new THREE.MeshBasicMaterial({map}));
    mesh(new THREE.PlaneGeometry(w, h), screenMat, 0, 0, .034, mount);
    mesh(new THREE.BoxGeometry(.019, .003, .004), teal, w * .43, -h / 2 - .019, .029, mount);
    box(x, .96, z - .02, .06, .29, .059, iron, a);
    box(x, .834, z + .025, .323, .023, .206, iron, a);
    displays.push({canvas, map});
  });
  box(-.18, .845, -.635, .681, .034, .229, black);
  for (let row = 0; row < 5; row++) for (let col = 0; col < 17; col++) {
    if (row === 4 && col >= 4 && col <= 8) continue;
    box(-.481 + col * .037, .867, -.716 + row * .039, .031, .014, .032,
      (row === 0 && col === 0) || (col === 13 && row === 3) ? iron : keyboard);
  }
  box(-.263, .867, -.56, .18, .014, .032, keyboard);
  const mouse = mesh(new THREE.SphereGeometry(1, 12, 10), keyboard, .365, .856, -.624);
  mouse.scale.set(.052, .029, .078); box(.365, .884, -.646, .007, .004, .023, black);
  function rod(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, radius: number, mat: THREE.Material) {
    const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2);
    const mid = a.clone().lerp(b, .5);
    const cylinder = mesh(new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 8), mat, mid.x, mid.y, mid.z);
    cylinder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  }
  // Articulated brass task light, ceramic coffee cup and notebooks.
  const brass = material(0xb09764, .43, .36);
  const porcelain = material(0xc2bdb0, .23);
  const coffee = material(0x332c27);
  mesh(new THREE.CylinderGeometry(.105, .13, .035, 24), brass, -1.55, .841, -.79);
  rod(-1.55, .852, -.79, -1.55, 1.29, -.93, .014, brass);
  rod(-1.55, 1.29, -.93, -1.36, 1.42, -.77, .012, brass);
  const shade = mesh(new THREE.CylinderGeometry(.034, .088, .105, 24), brass, -1.35, 1.385, -.755);
  shade.rotation.z = .24;
  const bulb = mesh(new THREE.CylinderGeometry(.078, .078, .004, 20), warmWhite, -1.338, 1.334, -.755);
  bulb.rotation.z = .24;
  mesh(new THREE.CylinderGeometry(.05, .042, .092, 24), porcelain, .699, .873, -.742);
  mesh(new THREE.CylinderGeometry(.043, .043, .003, 24), coffee, .699, .92, -.742);
  const handle = mesh(new THREE.TorusGeometry(.025, .007, 7, 18), porcelain, .751, .873, -.742);
  handle.scale.x = .82;
  box(1.19, .832, -.72, .245, .028, .18, material(0x52655c), -.15);
  box(1.18, .855, -.716, .231, .016, .165, material(0xbfc3b2), -.09);
  box(1.184, .869, -.716, .237, .011, .171, material(0x3b4950), -.09);
  rod(1.09, .881, -.72, 1.25, .881, -.69, .006, brass);
  // A rolling chair is parked far enough to leave a clear path to the desk.
  const chairMat = material(0x35434a, .9);
  const chairX = 2.32, chairZ = -.15;
  box(chairX, .49, chairZ, .53, .10, .49, chairMat, -.6);
  box(chairX + .13, .78, chairZ - .20, .50, .51, .082, chairMat, -.6, -.09);
  rod(chairX, .12, chairZ, chairX, .47, chairZ, .035, iron);
  for (let i = 0; i < 5; i++) {
    const dx = Math.cos(i * 1.257) * .285, dz = Math.sin(i * 1.257) * .285;
    rod(chairX, .14, chairZ, chairX + dx, .076, chairZ + dz, .016, iron);
    mesh(new THREE.SphereGeometry(.038, 8, 8), black, chairX + dx, .044, chairZ + dz);
  }
  // Printer credenza and a planted ficus give the side aisles depth on turning.
  box(-3.92, .42, -3.07, 2.17, .75, .61, material(0x535650));
  box(-3.92, .82, -3.07, 2.22, .048, .65, walnut);
  for (const x of [-4.64, -3.93, -3.21]) {
    box(x, .44, -2.755, .68, .65, .035, matte);
    box(x, .59, -2.726, .16, .018, .029, paleIron);
  }
  box(-4.28, .972, -3.08, .49, .245, .37, shell);
  box(-4.28, 1.103, -3.08, .48, .021, .36, iron);
  box(-4.28, .984, -2.89, .37, .061, .025, black);
  box(-4.10, 1.01, -2.874, .021, .009, .005, teal);
  const plantX = 3.83, plantZ = -3.69;
  mesh(new THREE.CylinderGeometry(.33, .25, .49, 24), material(0xb5aaa0), plantX, .25, plantZ);
  const stem = material(0x72694d), leaves = [material(0x526c55), material(0x475b4c), material(0x68806a)];
  rod(plantX, .43, plantZ, plantX + .09, 1.66, plantZ, .026, stem);
  const leafGeo = keep(new THREE.SphereGeometry(1, 9, 6));
  for (let i = 0; i < 32; i++) {
    const a = i * 2.399, radius = .20 + .12 * Math.sin(i * .9), height = .82 + i * .027;
    const x = plantX + Math.cos(a) * radius, z = plantZ + Math.sin(a) * radius;
    if (i % 3 === 0) rod(plantX, height - .2, plantZ, x, height, z, .008, stem);
    const leaf = mesh(leafGeo, leaves[i % 3], x, height, z);
    leaf.rotation.set(.42 * Math.sin(a), -a, .47 * Math.cos(a)); leaf.scale.set(.134, .045, .076);
  }
  // Contact shadows are baked into a soft radial decal, avoiding dynamic shadow maps.
  const shadowCanvas = canvasOf(96, 96), shadowG = shadowCanvas.getContext('2d')!;
  const smudge = shadowG.createRadialGradient(48, 48, 1, 48, 48, 47);
  smudge.addColorStop(0, 'rgba(0,6,12,.63)'); smudge.addColorStop(.58, 'rgba(0,6,12,.32)');
  smudge.addColorStop(1, 'rgba(0,6,12,0)'); shadowG.fillStyle = smudge; shadowG.fillRect(0, 0, 96, 96);
  const shadowMat = keep(new THREE.MeshBasicMaterial({map: texture(shadowCanvas), transparent: true, depthWrite: false}));
  for (const [x, z, w, d] of [[0,-.98,4.05,1.96],[chairX,chairZ,.98,.92],[plantX,plantZ,.97,.85],[-3.92,-3.07,2.58,1.2]]) {
    const shadow = mesh(new THREE.PlaneGeometry(w, d), shadowMat, x, .009, z); shadow.rotation.x = -Math.PI / 2;
  }
  for (const [mat, matrices] of boxBatches) {
    const batch = new THREE.InstancedMesh(unit, mat, matrices.length);
    matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix)); batch.computeBoundingSphere(); scene.add(batch);
    resources.add(batch);
  }

  const softwareRender = renderer ? undefined : canvasProjector(surface, scene, camera);
  let dirty = true, enabled = true, near: boolean | undefined, frame = 0, yaw = 0, pitch = 0;
  let prevTime = performance.now(), dragging = false, lastX = 0, lastY = 0, travel = 0, hasMoved = false;
  const keys = new Set<string>();
  const controller = new AbortController();
  const listen = {signal: controller.signal};
  const updateNear = () => {
    const value = camera.position.z >= -1.0 && camera.position.z <= 1.73 && Math.abs(camera.position.x + .07) < 1.98;
    if (value !== near) {near = value; handlers.onProximity(value);}
  };
  function reset() {
    camera.position.set(.79, 1.55, 1.57);
    camera.lookAt(-.24, 1.265, -1.35);
    yaw = camera.rotation.y; pitch = camera.rotation.x; dirty = true; keys.clear(); updateNear();
  }
  reset();
  function resize() {
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    if (renderer) renderer.setSize(w, h, false);
    else {surface.width = Math.round(w); surface.height = Math.round(h);}
    dirty = true; camera.aspect = w/h;
    camera.fov = camera.aspect < 1.1 ? 67 : 54; camera.updateProjectionMatrix();
  }
  const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(container); resize();
  const ownsLock = () => document.pointerLockElement === surface;
  function rotate(dx: number, dy: number) {
    yaw -= dx * .0021; pitch = THREE.MathUtils.clamp(pitch - dy * .0021, -1.18, 1.11);
    camera.rotation.set(pitch, yaw, 0, 'YXZ'); dirty = true;
  }
  surface.addEventListener('pointerdown', event => {
    if (!enabled || event.button !== 0 || ownsLock()) return;
    surface.focus({preventScroll:true}); dragging = true; hasMoved = false; lastX = event.clientX; lastY = event.clientY;
    surface.setPointerCapture(event.pointerId); surface.style.cursor = 'grabbing';
  }, listen);
  surface.addEventListener('pointermove', event => {
    if (!enabled || !dragging || ownsLock()) return;
    const dx = event.clientX - lastX, dy = event.clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 1) hasMoved = true;
    rotate(dx, dy); lastX = event.clientX; lastY = event.clientY;
  }, listen);
  surface.addEventListener('pointerup', event => {
    const click = dragging && !hasMoved;
    dragging = false; surface.style.cursor = 'grab';
    if (surface.hasPointerCapture(event.pointerId)) surface.releasePointerCapture(event.pointerId);
    if (enabled && click && event.pointerType === 'mouse' && surface.requestPointerLock) {
      try { const result = surface.requestPointerLock(); if (result) result.catch(() => {}); } catch { /* Mouse drag remains available. */ }
    }
  }, listen);
  surface.addEventListener('pointercancel', () => {dragging = false; surface.style.cursor = 'grab';}, listen);
  document.addEventListener('mousemove', event => {if (enabled && ownsLock()) rotate(event.movementX, event.movementY);}, listen);
  document.addEventListener('pointerlockchange', () => {keys.clear(); handlers.onLookMode(ownsLock());}, listen);
  const editable = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  window.addEventListener('keydown', event => {
    if (!enabled || editable(event.target) || event.altKey || event.metaKey || event.ctrlKey) return;
    if (['KeyW','KeyA','KeyS','KeyD'].includes(event.code)) {keys.add(event.code); event.preventDefault();}
    if (event.code === 'KeyE' && !event.repeat && near) {event.preventDefault(); handlers.onInteract();}
  }, listen);
  window.addEventListener('keyup', event => {keys.delete(event.code);}, listen);
  window.addEventListener('blur', () => {keys.clear(); dragging = false;}, listen);
  document.addEventListener('visibilitychange', () => {if (document.hidden) keys.clear();}, listen);
  function canStand(x: number, z: number) {
    if (x < -5.47 || x > 5.48 || z < -4.34 || z > 5.10) return false;
    if (x > -1.92 && x < 1.78 && z > -1.80 && z < -.15) return false;
    if (x > -5.21 && x < -2.64 && z > -3.55 && z < -2.61) return false;
    return Math.hypot(x - chairX, z - chairZ) > .48 && Math.hypot(x - plantX, z - plantZ) > .46;
  }
  function render(time: number) {
    frame = requestAnimationFrame(render);
    const dt = Math.min((time - prevTime) / 1000, .05); prevTime = time;
    if (document.hidden || !container.clientWidth || !container.clientHeight) return;
    if (keys.size && enabled) {
      const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
      const side = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
      const step = 2.18 * dt / Math.max(1, Math.hypot(side, forward));
      const dx = (Math.cos(yaw) * side - Math.sin(yaw) * forward) * step;
      const dz = (-Math.sin(yaw) * side - Math.cos(yaw) * forward) * step;
      if (canStand(camera.position.x + dx, camera.position.z)) camera.position.x += dx;
      if (canStand(camera.position.x, camera.position.z + dz)) camera.position.z += dz;
      travel += Math.hypot(dx, dz);
      camera.position.y = 1.55 + Math.sin(travel * 8.4) * .014;
      updateNear(); dirty = true;
    }
    if (dirty) {
      if (renderer) renderer.render(scene, camera);
      else softwareRender?.();
      dirty = false;
    }
  }
  frame = requestAnimationFrame(render);
  let latest: Record<string, Quote> = {};
  const histories: Record<string, number[]> = {};
  return {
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
    setEnabled(value: boolean) {
      enabled = value; keys.clear(); dragging = false;
      if (!enabled && ownsLock()) document.exitPointerLock();
    },
    reset() {for (const list of Object.values(histories)) list.length = 0; latest = {}; reset();},
    dispose() {
      cancelAnimationFrame(frame); if (ownsLock()) document.exitPointerLock();
      controller.abort(); resizeObserver.disconnect();
      for (const resource of resources) resource.dispose();
      renderer?.dispose(); surface.remove();
    },
  };
}
