// Style 6: a real 3D forest rendered at low resolution, then outlined and
// colour-quantised with ordered dithering so it reads as pixel art.
import * as THREE from '../vendor/three.module.min.js';
import { rng, fbm, vnoise, hash2, bayer, clamp, rgb, tone } from './util.js';
import { modelOf } from './creatures.js';

const PPU = 11, SIZE = 120, TEX = 1024, TAU = Math.PI * 2;
const GRASS = ['#143524', '#1c4a2a', '#2a6630', '#3f8636', '#5fa63e', '#8cc64a', '#c0e060'].map(rgb);
const DIRT = ['#3a2a1c', '#5a4026', '#805a32', '#a87c42', '#d0a85c'].map(rgb);
const PATH = [[-50, 30], [-22, 14], [-6, 6], [8, 10], [26, 22], [52, 28]];
const POND = [16, -9, 10, 7];

const dPath = (x, z) => {
  let m = 1e9;
  for (let i = 0; i < PATH.length - 1; i++) {
    const a = PATH[i], b = PATH[i + 1], px = x - a[0], pz = z - a[1], vx = b[0] - a[0], vz = b[1] - a[1];
    const t = clamp((px * vx + pz * vz) / (vx * vx + vz * vz));
    m = Math.min(m, Math.hypot(px - vx * t, pz - vz * t));
  }
  return m;
};
const pondF = (x, z) => 1 - Math.hypot((x - POND[0]) / POND[2], (z - POND[1]) / POND[3]) - (vnoise(x * 0.3, z * 0.3, 4) - 0.5) * 0.25;

export class Scene3D {
  constructor(canvas, W, H) {
    const R = this.R = rng(99);
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap;
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color('#0e2218');
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
    this.camDir = new THREE.Vector3(1, 0.95, 1).normalize();
    this.winds = []; this.t = 0;
    const vm = new THREE.Matrix4().lookAt(this.camDir.clone().multiplyScalar(90), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).invert();
    this.sunV = new THREE.Vector3(-28, 44, 16).normalize().transformDirection(vm);
    this.upV = new THREE.Vector3(0, 1, 0).transformDirection(vm);

    const grad = new THREE.DataTexture(new Uint8Array([48, 105, 185, 255]), 4, 1, THREE.RedFormat);
    grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
    const toon = (color, o = {}) => new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: grad }, o));
    this.toon = toon;

    scene.add(new THREE.HemisphereLight('#cfeaff', '#2a5a30', 1.1));
    const sun = this.sun = new THREE.DirectionalLight('#ffe2a0', 3.6);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -34; sc.right = sc.top = 34; sc.near = 1; sc.far = 140;
    sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.05;
    scene.add(sun, sun.target);

    // ----- ground, painted like the 2D scenes
    const gc = document.createElement('canvas'); gc.width = gc.height = TEX;
    const g2 = gc.getContext('2d'), im = g2.createImageData(TEX, TEX);
    for (let py = 0; py < TEX; py++) for (let px = 0; px < TEX; px++) {
      const x = (px / TEX - 0.5) * SIZE, z = (py / TEX - 0.5) * SIZE;
      const lt = 0.45 + (fbm(x * 0.06, z * 0.06, 1, 3) - 0.5) * 0.7 + (hash2(px, py >> 1, 2) - 0.5) * 0.14 + 0.2 * clamp((vnoise(x * 0.42, z * 0.42, 6) - 0.55) * 7);
      const pd = 1.7 - dPath(x, z) + (fbm(x * 0.25, z * 0.25, 3, 2) - 0.5) * 1.4, pf = pondF(x, z);
      let c = pf > -0.16 ? tone(DIRT, 0.2 + (pf + 0.16) * 2 + lt * 0.3, px, py, true) : pd > 0 ? tone(DIRT, 0.35 + lt * 0.6, px, py, true) : tone(GRASS, lt, px, py, true);
      const i = (px + py * TEX) * 4;
      im.data[i] = c >> 16; im.data[i + 1] = (c >> 8) & 255; im.data[i + 2] = c & 255; im.data[i + 3] = 255;
    }
    g2.putImageData(im, 0, 0);
    const gt = new THREE.CanvasTexture(gc); gt.magFilter = THREE.NearestFilter; gt.minFilter = THREE.NearestFilter; gt.colorSpace = THREE.SRGBColorSpace; gt.generateMipmaps = false;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), toon('#ffffff', { map: gt }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    // ----- water
    this.water = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float uT; varying vec3 vW;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        void main(){ vec2 p=floor(vW.xz*${PPU}.0*0.5)/(${PPU}.0*0.5);
          float w=sin(p.x*1.6+uT*1.2+sin(p.y*2.1+uT*0.7))*0.5+0.5;
          vec3 c=mix(vec3(0.03,0.16,0.42),vec3(0.06,0.36,0.66),step(0.45,w));
          c=mix(c,vec3(0.25,0.62,0.86),step(0.86,w));
          float s=step(0.985,h(floor(vW.xz*3.0)+floor(uT*2.0)*0.13)); c=mix(c,vec3(1.0),s);
          gl_FragColor=vec4(c,1.); }`,
    }));
    this.water.rotation.x = -Math.PI / 2; this.water.scale.set(POND[2] * 0.93, POND[3] * 0.93, 1); this.water.position.set(POND[0], 0.03, POND[1]); scene.add(this.water);

    // ----- flora
    const blobGeo = (n, spread, rad, squash = 0.8, detail = 1) => {
      const parts = [];
      for (let i = 0; i < n; i++) {
        const g = new THREE.IcosahedronGeometry(rad * (0.6 + R() * 0.5), detail), p = g.attributes.position;
        for (let j = 0; j < p.count; j++) { const k = 1 + (hash2(p.getX(j) * 50, p.getY(j) * 50 + p.getZ(j) * 91, i) - 0.5) * 0.35; p.setXYZ(j, p.getX(j) * k, p.getY(j) * k * squash, p.getZ(j) * k); }
        const a = R() * TAU, d = i ? Math.sqrt(R()) * spread : 0;
        g.translate(Math.cos(a) * d, (R() - 0.3) * spread * 0.7, Math.sin(a) * d);
        parts.push(g.toNonIndexed());
      }
      return merge(parts);
    };
    const place = [];
    for (let gx = -11; gx <= 11; gx++) for (let gz = -11; gz <= 11; gz++) {
      const x = (gx + 0.15 + R() * 0.7) * 5.2, z = (gz + 0.15 + R() * 0.7) * 5.2, far = Math.hypot(x, z);
      let pr = 0.75 * (fbm(x * 0.05, z * 0.05, 9, 2) > 0.5 ? 1 : 0.12); if (far > 44) pr = 0.95;
      if (dPath(x, z) < 3 || pondF(x, z) > -0.45 || far < 6 || R() > pr) continue;
      const pine = R() < 0.3, giant = !pine && R() < 0.14;
      place.push({ x, z, pine, s: giant ? 1.45 + R() * 0.4 : 0.8 + R() * 0.6, rot: R() * TAU });
    }
    this.trees = place;
    const leafCols = ['#2f7a36', '#3f9440', '#5aa83c', '#86b83a', '#2a6a4a'].map(c => new THREE.Color(c));
    const inst = (geo, mat, list, f, cast = true) => {
      const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
      list.forEach((p, i) => { f(o, p, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (p.col) m.setColorAt(i, p.col); });
      m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
    };
    const flat = (c, sway, base) => this.wind(toon(c, { flatShading: true, vertexColors: true }), sway, base, true);
    const oaks = place.filter(p => !p.pine), pines = place.filter(p => p.pine);
    oaks.forEach(p => { p.col = leafCols[(R() * leafCols.length) | 0]; p.v = (R() * 3) | 0; });
    pines.forEach(p => { p.col = new THREE.Color(R() < 0.5 ? '#2a6e48' : '#347a42'); });
    const tg0 = new THREE.CylinderGeometry(0.3, 0.46, 5.4, 8, 6); tg0.translate(0, 2.7, 0);
    { // root flare and lumpy bark
      const tp = tg0.attributes.position;
      for (let j = 0; j < tp.count; j++) {
        const y = tp.getY(j), a = Math.atan2(tp.getZ(j), tp.getX(j));
        const k = 1 + 1.1 * Math.exp(-y / 0.55) * (1 + 0.45 * Math.sin(a * 3 + 1)) + (hash2(j, 3, 8) - 0.5) * 0.22;
        tp.setX(j, tp.getX(j) * k); tp.setZ(j, tp.getZ(j) * k);
      }
    }
    const trunkG = merge([tg0.toNonIndexed()], 0.55);
    inst(trunkG, this.wind(toon('#c07a44', { flatShading: true, vertexColors: true }), 0, 0, 'bark'), place, (o, p) => { o.position.set(p.x, 0, p.z); o.scale.set(p.s, p.s * (p.pine ? 0.5 : 1), p.s); o.rotation.y = p.rot; });
    for (let v = 0; v < 3; v++) {
      const g = blobGeo(26, 2.9, 0.98, 0.8, 0); g.translate(0, 6.4, 0);
      const m = inst(g, flat('#ffffff', 0.05, 3.5), oaks.filter(p => p.v === v), (o, p) => { o.position.set(p.x, 0, p.z); o.scale.setScalar(p.s); o.rotation.y = p.rot; });
      m.receiveShadow = false;
      m.customDepthMaterial = this.wind(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 0.05, 3.5);
    }
    const tiers = [];
    for (let i = 0; i < 5; i++) { const c = new THREE.ConeGeometry(2.6 - i * 0.45, 2.8, 7); c.translate(0, 3 + i * 1.6, 0); tiers.push(c.toNonIndexed()); }
    const pm = inst(merge(tiers), flat('#ffffff', 0.03, 2.5), pines, (o, p) => { o.position.set(p.x, 0, p.z); o.scale.setScalar(p.s * 1.15); o.rotation.y = p.rot; });
    pm.customDepthMaterial = this.wind(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 0.03, 2.5);

    const scatter = (n, ok) => { const a = []; let guard = 0; while (a.length < n && guard++ < n * 20) { const x = (R() - 0.5) * 104, z = (R() - 0.5) * 104; if (ok(x, z)) a.push({ x, z, s: 0.7 + R() * 0.7, rot: R() * TAU }); } return a; };
    const onGrass = (x, z) => pondF(x, z) < -0.2 && dPath(x, z) > 2;
    const bushes = scatter(150, onGrass); bushes.forEach(p => { p.col = leafCols[(R() * leafCols.length) | 0]; });
    const bg = blobGeo(7, 0.75, 0.5, 0.75, 0); bg.translate(0, 0.5, 0);
    inst(bg, flat('#ffffff', 0.04, 0), bushes, (o, p) => { o.position.set(p.x, 0, p.z); o.scale.setScalar(p.s); o.rotation.y = p.rot; });
    const rocks = scatter(36, (x, z) => pondF(x, z) < -0.05); rocks.forEach(p => { p.col = new THREE.Color(R() < 0.5 ? '#8a9088' : '#a8a48c'); });
    const rg = new THREE.IcosahedronGeometry(0.6, 0); rg.scale(1, 0.65, 0.85); rg.translate(0, 0.2, 0);
    inst(rg, toon('#ffffff', { flatShading: true }), rocks, (o, p) => { o.position.set(p.x, 0, p.z); o.scale.setScalar(p.s * 0.8); o.rotation.y = p.rot; });

    // grass: instanced blade clusters bending in the wind
    const bl = [], bc = [], dark = new THREE.Color('#2a6630'), tip = new THREE.Color('#ffffff');
    for (let i = 0; i < 4; i++) {
      const a = R() * TAU, ox = Math.cos(a) * 0.16, oz = Math.sin(a) * 0.16, h = 0.45 + R() * 0.5, w = 0.07, lx = (R() - 0.5) * 0.3;
      bl.push(ox - w, 0, oz, ox + w, 0, oz, ox + lx, h, oz); bc.push(0.5, 0.62, 0.5, 0.5, 0.62, 0.5, 1, 1, 1);
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(bl, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
    gg.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(bl.length / 3).fill([0, 1, 0]).flat(), 3));
    const tufts = scatter(26000, (x, z) => onGrass(x, z) && R() < 0.35 + fbm(x * 0.06, z * 0.06, 1, 3));
    const gcols = ['#4f9a3a', '#66ae40', '#7cc044', '#96cc50', '#458c38'].map(c => new THREE.Color(c));
    tufts.forEach(p => { p.col = gcols[(R() * gcols.length) | 0]; });
    inst(gg, this.wind(toon('#ffffff', { vertexColors: true, side: THREE.DoubleSide }), 0.42, 0), tufts, (o, p) => { o.position.set(p.x, 0, p.z); o.scale.set(1, p.s * 1.2, 1); o.rotation.y = p.rot; }, false);
    const fcols = ['#ff5a3a', '#ffd23a', '#ff8ac0', '#ffffff', '#b07aff', '#ff9a2a'].map(c => new THREE.Color(c));
    const flowers = scatter(1100, (x, z) => onGrass(x, z) && vnoise(x * 0.12, z * 0.12, 7) > 0.5); flowers.forEach(p => { p.col = fcols[(R() * fcols.length) | 0]; });
    const fg = new THREE.OctahedronGeometry(0.12, 0); fg.translate(0, 0.7, 0);
    inst(fg, this.wind(new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0.3, 0), flowers, (o, p) => { o.position.set(p.x, 0, p.z); o.scale.set(1, p.s, 1); }, false);
    const lily = scatter(26, (x, z) => pondF(x, z) > 0.25); lily.forEach(p => { p.col = new THREE.Color('#58b048'); });
    const lg = new THREE.CircleGeometry(0.42, 7); lg.rotateX(-Math.PI / 2); lg.translate(0, 0.06, 0);
    inst(lg, new THREE.MeshBasicMaterial({ color: '#ffffff' }), lily, (o, p) => { o.position.set(p.x, 0, p.z); o.scale.setScalar(p.s); o.rotation.y = p.rot; }, false);

    // ----- animals from the same ellipsoid models as the 2D sprites
    const sph = new THREE.SphereGeometry(1, 12, 9), cube = new THREE.BoxGeometry(2, 2, 2);
    const ghost = new THREE.MeshBasicMaterial({ color: '#f0b878', depthFunc: THREE.GreaterDepth, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc });
    ghost.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() {\n if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard;'); };
    this.animal = (kind, scale, xray) => {
      const M = modelOf(kind), mats = {}, grp = new THREE.Group(), proto = M.build('idle', 0), n = proto.length, meshes = [];
      for (const k in M.ramps) { const rp = M.ramps[k]; mats[k] = toon(rp[Math.max(0, rp.length - 2)], xray ? { stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp } : {}); }
      for (let i = 0; i < n; i++) {
        const geo = proto[i][7] === 'box' ? cube : sph, m = new THREE.Mesh(geo, mats.fur); m.castShadow = true; if (xray) m.renderOrder = 5; grp.add(m); meshes.push(m);
        if (xray) { const g = new THREE.Mesh(geo, ghost); g.renderOrder = 10; m.add(g); }
      }
      grp.scale.setScalar(scale); scene.add(grp);
      return { grp, pose(p, ph, blink) { M.build(p, ph, blink).forEach((q, i) => { const m = meshes[i]; m.position.set(q[0], q[2], q[1]); m.scale.set(q[3], q[5], q[4]); m.material = mats[q[6]]; }); } };
    };
    this.bearScale = 0.105;
    this.bear = Object.assign(this.animal('bear', 0.105, true), { x: 0, z: 2, tx: 0, tz: 2, yaw: 0.5, ph: 0, go: false, moving: false, run: false, blink: 2 });
    this.critters = [];
    for (const [k, n, sc, sp] of [['rabbit', 7, 0.085, 3], ['deer', 3, 0.1, 2], ['fox', 2, 0.085, 2.6]]) for (let i = 0; i < n; i++) {
      const p = scatter(1, (x, z) => onGrass(x, z) && Math.hypot(x, z) < 34)[0];
      this.critters.push(Object.assign(this.animal(k, sc), { kind: k, x: p.x, z: p.z, tx: p.x, tz: p.z, yaw: R() * TAU, ph: R(), state: 'idle', t: R() * 4, sp }));
    }

    // ----- drifting leaves, pollen, light shafts, walk marker
    const lgeo = new THREE.PlaneGeometry(0.22, 0.14);
    this.leafM = new THREE.InstancedMesh(lgeo, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), 50);
    this.leafM.frustumCulled = false; scene.add(this.leafM);
    const lc = ['#f0a030', '#e8d048', '#c0e060', '#ff7a3a'].map(c => new THREE.Color(c));
    this.leaves = Array.from({ length: 50 }, (_, i) => { this.leafM.setColorAt(i, lc[i % 4]); return { x: 0, y: -1, z: 0, ph: R() * 9, v: 1 + R() }; });
    const mp = new Float32Array(90 * 3); this.moteP = mp; this.motes = Array.from({ length: 90 }, () => ({ x: 1e6, y: 0, z: 0, ph: R() * 9 }));
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    this.moteM = new THREE.Points(mg, new THREE.PointsMaterial({ color: '#fff4b0', size: 1, sizeAttenuation: false, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.moteM.frustumCulled = false; scene.add(this.moteM);
    this.rays = new THREE.Group(); scene.add(this.rays);
    this.mark = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 12), new THREE.MeshBasicMaterial({ color: '#fff4b0' }));
    this.mark.rotation.x = -Math.PI / 2; this.mark.position.y = 0.05; scene.add(this.mark);

    // ----- pixel-art post process
    this.post = new THREE.ShaderMaterial({
      uniforms: { tC: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() }, uT: { value: 0 }, uOff: { value: 0 }, uAsp: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `uniform sampler2D tC, tD; uniform vec2 uPx; uniform float uT, uOff, uAsp; varying vec2 vUv;
        float h1(float x){ return fract(sin(x*127.1)*43758.5453); }
        float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
        const float B[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
        void main(){
          vec3 c=texture2D(tC,vUv).rgb; float d=texture2D(tD,vUv).x;
          float e=0.; // outline the far side of every depth step
          e=max(e,d-texture2D(tD,vUv+vec2(uPx.x,0.)).x); e=max(e,d-texture2D(tD,vUv-vec2(uPx.x,0.)).x);
          e=max(e,d-texture2D(tD,vUv+vec2(0.,uPx.y)).x); e=max(e,d-texture2D(tD,vUv-vec2(0.,uPx.y)).x);
          c=pow(c,vec3(1./2.2));
          c=mix(c,c*vec3(0.22,0.26,0.34),step(0.0035,e));
          float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.18);       // richer colour
          c*=vec3(1.1,1.0,0.84); c+=vec3(0.03,0.015,0.0);                // golden hour
          c=mix(c,vec3(1.0,0.9,0.58),smoothstep(0.45,1.05,vUv.y)*0.42);   // haze toward the far edge
          float su=(vUv.x*uAsp+vUv.y*0.5)*2.6+uOff;                       // slanted light shafts
          float sh=smoothstep(0.56,0.92,n1(su*1.9+uT*0.025))*(0.25+0.75*vUv.y)*(0.75+0.25*sin(uT*0.5+su*3.));
          c+=vec3(1.0,0.82,0.42)*sh*0.2;
          c*=1.-0.4*smoothstep(0.75,1.45,length((vUv-.5)*2.));
          ivec2 p=ivec2(mod(gl_FragCoord.xy,4.)); float b=(B[p.x+p.y*4]/16.-0.47)*0.8;
          c=floor(c*8.+b+0.5)/8.;                                        // small palette, dithered
          gl_FragColor=vec4(c,1.);
        }`,
      depthTest: false, depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post); this.quad.frustumCulled = false;
    this.qscene = new THREE.Scene(); this.qscene.add(this.quad); this.qcam = new THREE.Camera();
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.ptr = { x: 0, y: 0, down: false }; this.focus = new THREE.Vector3(0, 0, 2);
    this.resize(W, H);
  }

  wind(mat, sway, base, tex) {
    const u = { uT: { value: 0 } }; this.winds.push(u);
    mat.customProgramCacheKey = () => 'wind' + sway + '_' + base + '_' + tex; // one program per variant, not per source text
    mat.onBeforeCompile = s => {
      s.uniforms.uT = u.uT;
      s.vertexShader = 'uniform float uT;\nvarying vec3 vLeaf;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec4 wp = instanceMatrix * vec4(transformed, 1.0);
        #else
          vec4 wp = vec4(transformed, 1.0);
        #endif
        vLeaf = wp.xyz;
        float gs = 0.45 + 0.55 * sin(uT * 0.4 + wp.x * 0.06 - wp.z * 0.04);
        float hh = max(0.0, position.y - ${base.toFixed(2)});
        transformed.x += sin(uT * 1.9 + wp.x * 0.45 + wp.z * 0.31) * gs * hh * ${sway.toFixed(3)} + gs * hh * ${(sway * 0.5).toFixed(3)};
        transformed.z += cos(uT * 1.4 + wp.z * 0.38) * gs * hh * ${(sway * 0.6).toFixed(3)};`);
      if (!tex) return;
      s.uniforms.uSunV = { value: this.sunV }; s.uniforms.uUpV = { value: this.upV };
      const body = tex === 'bark' ? `
        float lf = lh(floor(vLeaf * vec3(5.0, 1.3, 5.0)));
        diffuseColor.rgb *= 0.7 + 0.45 * step(0.45, lf);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.6, 1.15, 0.6), smoothstep(0.45, 0.85, dot(normal, uSunV)));
        diffuseColor.rgb *= 0.8 + 0.2 * smoothstep(4.5, 2.0, vLeaf.y);` : `
        vec3 lc = floor(vLeaf * 4.2);
        if (lh(lc + 13.0) < 0.2) discard; // ragged, leafy gaps
        float lf = lh(lc), sunF = dot(normal, uSunV), upF = dot(normal, uUpV);
        diffuseColor.rgb *= 0.78 + 0.4 * step(0.4, lf) + 0.4 * step(0.84, lf);
        diffuseColor.rgb *= 0.5 + 0.75 * smoothstep(-0.5, 0.7, upF);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.55, 1.4, 0.62) + vec3(0.07, 0.06, 0.0), smoothstep(0.45, 0.85, sunF) * step(0.3, lf));`;
      s.fragmentShader = 'varying vec3 vLeaf; uniform vec3 uSunV, uUpV;\nfloat lh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }\n'
        + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + body);
    };
    return mat;
  }

  setBear() {
    const old = this.bear; this.scene.remove(old.grp);
    old.grp.traverse(o => { if (o.material && o.material.isMeshToonMaterial) o.material.dispose(); });
    const nb = this.animal('bear', this.bearScale, true);
    this.bear = Object.assign({}, old, nb);
  }

  resize(W, H) {
    this.W = W; this.H = H;
    this.renderer.setSize(W, H, false);
    if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); }
    this.rt = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, stencilBuffer: true, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat) });
    this.post.uniforms.tC.value = this.rt.texture; this.post.uniforms.tD.value = this.rt.depthTexture; this.post.uniforms.uPx.value.set(1 / W, 1 / H); this.post.uniforms.uAsp.value = W / H;
    const c = this.cam; c.left = -W / PPU / 2; c.right = W / PPU / 2; c.top = H / PPU / 2; c.bottom = -H / PPU / 2; c.updateProjectionMatrix();
  }

  pointer(x, y, down) { this.ptr.x = x; this.ptr.y = y; if (down !== undefined) { this.ptr.down = down; if (down) this.setTarget(); } }
  setTarget() {
    this.ray.setFromCamera(new THREE.Vector2(this.ptr.x / this.W * 2 - 1, 1 - this.ptr.y / this.H * 2), this.cam);
    const p = this.ray.ray.intersectPlane(this.plane, new THREE.Vector3());
    if (!p) return;
    const b = this.bear, l = Math.hypot(p.x, p.z), k = l > 47 ? 47 / l : 1;
    b.tx = p.x * k; b.tz = p.z * k; b.go = true;
  }

  update(dt) {
    const t = this.t += dt, b = this.bear, R = this.R;
    if (this.ptr.down) this.setTarget();
    const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz), wet = pondF(b.x, b.z) > 0;
    if (b.go && d > 0.2) {
      b.run = d > (b.run ? 4 : 7.5);
      const gait = modelOf('bear').gait, sp = (b.run ? 7 : 3.8) * (wet ? 0.6 : 1) * gait.speed, st = Math.min(d, sp * dt);
      b.x += dx / d * st; b.z += dz / d * st;
      let da = Math.atan2(dz, dx) - b.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); b.yaw += clamp(da, -dt * 9, dt * 9);
      b.ph = (b.ph + dt * sp / (gait.stride * 0.104)) % 1; b.moving = true;
      for (const tr of this.trees) { const ex = b.x - tr.x, ez = b.z - tr.z, dd = Math.hypot(ex, ez), rr = 0.62 * tr.s + 0.75; if (dd < rr && dd > 0.001) { b.x += ex / dd * (rr - dd); b.z += ez / dd * (rr - dd); } }
    } else { b.go = false; b.moving = false; b.ph = (b.ph + dt * 0.3 * modelOf('bear').gait.idleRate) % 1; }
    b.blink -= dt; if (b.blink < -0.14) b.blink = 2 + R() * 4;
    { const g = modelOf('bear').gait; b.pose(b.moving ? 'walk' : 'idle', g.step ? Math.floor(b.ph * g.frames) / g.frames : b.ph, b.blink < 0); }
    b.grp.position.set(b.x, wet ? -0.4 : 0, b.z); b.grp.rotation.y = -b.yaw;
    this.mark.visible = b.go; this.mark.position.set(b.tx, 0.05, b.tz); this.mark.scale.setScalar(1 + Math.sin(t * 7) * 0.2);

    for (const c of this.critters) {
      const ex = c.x - b.x, ez = c.z - b.z, bd = Math.hypot(ex, ez), fl = c.kind === 'rabbit' ? 4 : 6.5;
      c.t -= dt;
      if (c.state !== 'flee' && bd < fl && b.moving) { const a = Math.atan2(ez, ex) + (R() - 0.5); c.tx = c.x + Math.cos(a) * 13; c.tz = c.z + Math.sin(a) * 13; c.state = 'flee'; }
      if (c.state === 'idle' || c.state === 'graze') {
        c.ph = (c.ph + dt * 0.4) % 1;
        if (c.t <= 0) { if (R() < 0.5) { const a = R() * TAU, l = 2 + R() * 6; c.tx = c.x + Math.cos(a) * l; c.tz = c.z + Math.sin(a) * l; c.state = 'walk'; } else { c.state = c.kind === 'deer' ? 'graze' : 'idle'; c.t = 2 + R() * 4; } }
      } else {
        const sp = c.state === 'flee' ? c.sp * 3 : c.sp, tx = c.tx - c.x, tz = c.tz - c.z, td = Math.hypot(tx, tz);
        const nx = c.x + tx / (td + 0.01) * sp * dt, nz = c.z + tz / (td + 0.01) * sp * dt;
        if (td < 0.3 || pondF(nx, nz) > -0.1 || Math.hypot(nx, nz) > 46) { c.state = 'idle'; c.t = 1 + R() * 3; }
        else { c.x = nx; c.z = nz; let da = Math.atan2(tz, tx) - c.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); c.yaw += clamp(da, -dt * 10, dt * 10); c.ph = (c.ph + dt * sp / (c.kind === 'rabbit' ? 1.2 : 2)) % 1; }
      }
      c.pose(c.state === 'flee' ? 'walk' : c.state === 'graze' && c.kind !== 'deer' ? 'idle' : c.state, c.ph);
      c.grp.position.set(c.x, 0, c.z); c.grp.rotation.y = -c.yaw;
    }

    const o = new THREE.Object3D();
    this.leaves.forEach((l, i) => {
      if (l.y < 0) { l.x = b.x + (R() - 0.5) * 44; l.z = b.z + (R() - 0.5) * 44; l.y = l.init ? 9 + R() * 5 : R() * 12; l.init = 1; }
      l.y -= l.v * dt; l.ph += dt * 3; l.x += Math.sin(l.ph * 0.7) * dt * 1.2 + dt * 0.6;
      o.position.set(l.x, l.y, l.z); o.rotation.set(l.ph, l.ph * 0.7, l.ph * 1.3); o.updateMatrix(); this.leafM.setMatrixAt(i, o.matrix);
    });
    this.leafM.instanceMatrix.needsUpdate = true;
    this.motes.forEach((m, i) => {
      if (Math.abs(m.x - b.x) > 22 || Math.abs(m.z - b.z) > 22) { m.x = b.x + (R() - 0.5) * 40; m.z = b.z + (R() - 0.5) * 40; m.y = 0.5 + R() * 7; }
      m.ph += dt; m.x += Math.sin(m.ph * 0.6) * dt * 0.5 + dt * 0.3; m.y += Math.sin(m.ph * 0.9) * dt * 0.3;
      this.moteP[i * 3] = m.x; this.moteP[i * 3 + 1] = m.y; this.moteP[i * 3 + 2] = m.z;
    });
    this.moteM.geometry.attributes.position.needsUpdate = true;
    for (const u of this.winds) u.uT.value = t;
    this.water.material.uniforms.uT.value = t;

    // camera eases after the bear, snapped to whole pixels so the image does not shimmer
    this.focus.x += (b.x - this.focus.x) * (1 - Math.exp(-dt * 4)); this.focus.z += (b.z - this.focus.z) * (1 - Math.exp(-dt * 4));
    const cam = this.cam; cam.position.copy(this.camDir).multiplyScalar(90).add(new THREE.Vector3(0, 0, 0)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const rx = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), ry = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    const sx = Math.round(this.focus.dot(rx) * PPU) / PPU, sy = Math.round(this.focus.dot(ry) * PPU) / PPU;
    cam.position.addScaledVector(rx, sx).addScaledVector(ry, sy + 1.5);
    this.post.uniforms.uT.value = t; this.post.uniforms.uOff.value = sx * 0.06;
    const tx = Math.round(this.focus.x), tz = Math.round(this.focus.z);
    this.sun.target.position.set(tx, 0, tz); this.sun.position.set(tx - 28, 44, tz + 16); this.sun.target.updateMatrixWorld();
  }

  draw() {
    const r = this.renderer;
    r.setRenderTarget(this.rt); r.render(this.scene, this.cam);
    r.setRenderTarget(null); r.render(this.qscene, this.qcam);
  }

  dispose() {
    this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); });
    this.rt.depthTexture.dispose(); this.rt.dispose(); this.post.dispose(); this.renderer.dispose();
  }
}

function merge(list, lo = 0.72) {
  const pos = [];
  for (const g of list) pos.push(...g.attributes.position.array);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const col = [];
  for (let i = 0; i < pos.length / 9; i++) { const k = lo + hash2(i, 7, 3) * (1.12 - lo); for (let j = 0; j < 3; j++) col.push(k, k, k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
