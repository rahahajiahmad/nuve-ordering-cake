import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { outline } from './cake.js';
import { garnishBerry } from './slices.js';

const TAU = 2 * Math.PI;
const spongePatterns = new Map();

function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function texture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d', {willReadFrequently:true}), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function surface(color, roughness, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, ...options });
}

function put(root, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  root.add(mesh);
  return mesh;
}

function spongeMaterial(cocoa, cut = false) {
  const key = Number(cocoa) + 2 * Number(cut);
  if (spongePatterns.has(key)) {
    const map = spongePatterns.get(key).clone();
    map.needsUpdate = true;
    return surface(0xffffff, 0.89, { map, bumpMap: map, bumpScale: cut ? 0.013 : 0.018 });
  }
  const random = rng(2019);
  const map = texture(1536, 192, (ctx, width, height) => {
    const bake = ctx.createLinearGradient(0, 0, 0, height);
    const tones = cut
      ? (cocoa ? ['#452419', '#824936', '#86523a', '#56291c'] : ['#cf9653', '#f9d59a', '#ffe9bc', '#eac691'])
      : (cocoa ? ['#371710', '#6d3923', '#754530', '#492318'] : ['#aa5a24', '#dda056', '#efbb70', '#bf752e']);
    [0, 0.17, 0.73, 1].forEach((step, i) => bake.addColorStop(step, tones[i]));
    ctx.fillStyle = bake;
    ctx.fillRect(0, 0, width, height);
    if (cut) {
      for (let i = 0; i < 80; i++) {
        const x = random() * width;
        const y = random() * height;
        const radius = 12 + 58 * random();
        const cloud = ctx.createRadialGradient(x, y, 0, x, y, radius);
        cloud.addColorStop(0, cocoa ? '#260c1630' : '#8c4c2630');
        cloud.addColorStop(1, '#fff0');
        ctx.fillStyle = cloud;
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      }
    }
    for (let i = 0; i < (cut ? 9800 : 15000); i++) {
      const x = random() * width;
      const y = random() * height;
      const r = 0.35 + (cut ? 11.6 : 5.2) * random() ** 4.2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(random() * TAU);
      ctx.scale(1, 0.41 + random() * 0.6);
      const cavity = ctx.createRadialGradient(-r * 0.24, -r * 0.17, 0, 0, 0, r);
      cavity.addColorStop(0, cocoa ? '#24100dbb' : '#81481daa');
      cavity.addColorStop(0.62, cocoa ? '#351a13a8' : '#a6612b7c');
      cavity.addColorStop(0.82, cocoa ? '#b986625e' : '#fff1b383');
      cavity.addColorStop(1, '#fff0');
      ctx.fillStyle = cavity;
      ctx.beginPath();
      for (let side = 0; side < 9; side++) {
        const a = (TAU * side) / 9;
        const radius = r * (0.76 + 0.38 * random());
        ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      }
      ctx.fill();
      ctx.restore();
    }
  });
  spongePatterns.set(key, map);
  const instance = map.clone();
  instance.needsUpdate = true;
  return surface(0xffffff, 0.89, { map: instance, bumpMap: instance, bumpScale: cut ? 0.013 : 0.018 });
}

function disk(edge, y, height, material, softness) {
  const positions = [];
  const uv = [];
  const indices = [];
  const segments = 112;
  const profile = [
    [0, 0.96],
    [0.12, 1],
    [0.46, 1.009],
    [0.8, 1],
    [1, 0.95],
  ];
  const capOutline = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = edge.point(t);
    const wobble = softness * (Math.cos(TAU * 11 * t) * 0.006 + Math.sin(TAU * 19 * t) * 0.004);
    for (const [v, scale] of profile) {
      const radial = 1 + (scale - 1) * softness + wobble;
      positions.push(p.x * radial, y + height * v + wobble * v, p.z * radial);
      uv.push(t, v);
    }
    if (i < segments) {
      const radial = 1 - 0.05 * softness + wobble;
      capOutline.push(new THREE.Vector2(p.x * radial, p.z * radial));
    }
    if (!i) continue;
    for (let level = 0; level < 4; level++) {
      const a = (i - 1) * profile.length + level;
      const b = i * profile.length + level;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const faces = THREE.ShapeUtils.triangulateShape(capOutline, []);
  for (const elevation of [height, 0]) {
    const offset = positions.length / 3;
    for (const [i, p] of capOutline.entries()) {
      const t = i / segments;
      const wobble = softness * (Math.cos(TAU * 11 * t) * 0.006 + Math.sin(TAU * 19 * t) * 0.004);
      const radius = elevation ? 1 : 1 + 0.01 * softness;
      positions.push(radius * p.x, y + elevation + (elevation ? wobble : 0), radius * p.y);
      uv.push(0.5 + p.x * 0.39, 0.5 + p.y * 0.38);
    }
    for (const [a, b, c] of faces) {
      if (elevation) indices.push(offset + a, offset + c, offset + b);
      else indices.push(offset + a, offset + b, offset + c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function banana(root, count = 3) {
  const fleshMap = texture(128, 128, (ctx) => {
    const ramp = ctx.createRadialGradient(62, 59, 1, 64, 64, 63);
    ramp.addColorStop(0, '#b18439');
    ramp.addColorStop(0.15, '#f4d17a');
    ramp.addColorStop(0.46, '#fff1b6');
    ramp.addColorStop(0.91, '#f3d482');
    ramp.addColorStop(1, '#b58e3d');
    ctx.fillStyle = ramp;
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3;
      ctx.strokeStyle = '#765022b0';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(62, 59);
      ctx.lineTo(62 + Math.cos(a) * 13, 59 + Math.sin(a) * 13);
      ctx.stroke();
    }
  });
  const flesh = surface(0xfff4d1, 0.52, { map: fleshMap });
  const edge = surface('#eec667', 0.63);
  const round = new THREE.CylinderGeometry(0.165, 0.166, 0.055, 32);
  for (let i = 0; i < count; i++) {
    const slice = put(
      root,
      round,
      [edge, flesh, flesh],
      (i - (count - 1) * 0.5) * 0.118,
      0.039 + i * 0.032,
      (count - 1) * 0.0425 - i * 0.067,
    );
    slice.rotation.set(-0.17 - 0.11 * i, 0.34 * i, -0.1 + 0.06 * i);
  }
}

function walnuts(root) {
  const random = rng(7328);
  const warm = surface('#9d5929', 0.86);
  const ribs = surface('#d2904d', 0.8);
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const darkLobes = new THREE.InstancedMesh(geometry, warm, 8);
  const lightLobes = new THREE.InstancedMesh(geometry, ribs, 12);
  const kernel = new THREE.Object3D();
  let darkIndex = 0;
  let lightIndex = 0;
  for (let nut = 0; nut < 2; nut++) {
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 5; i++) {
        const x = (nut - 0.5) * 0.23 + side * (0.046 + 0.019 * Math.sin(1.2 * i));
        const z = (nut - 0.5) * 0.125 + (i - 2) * 0.054;
        kernel.position.set(x, 0.054 + 0.025 * random(), z);
        kernel.scale.set(0.044 + 0.016 * random(), 0.038 + 0.024 * random(), 0.049 + 0.026 * random());
        kernel.rotation.set(0.32 * random(), 0.43 * random(), 0.4 * side);
        kernel.updateMatrix();
        if (i % 3) lightLobes.setMatrixAt(lightIndex++, kernel.matrix);
        else darkLobes.setMatrixAt(darkIndex++, kernel.matrix);
      }
    }
  }
  root.add(darkLobes, lightLobes);
}

function chocolate(root) {
  const glaze = surface('#553020', 0.33);
  const seam = surface('#36190f', 0.45);
  const base = new RoundedBoxGeometry(0.42, 0.065, 0.29, 2, 0.019);
  put(root, base, seam, 0, 0.035, 0.036).rotation.y = -0.19;
  const square = new RoundedBoxGeometry(0.124, 0.063, 0.112, 2, 0.02);
  const bar = new THREE.Group();
  root.add(bar);
  bar.rotation.y = -0.19;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) put(bar, square, glaze, (i - 1) * 0.135, 0.076, j * 0.128 - 0.027);
  }
  put(root, square, glaze, 0.06, 0.085, -0.21).rotation.set(-0.26, 0.58, 0.38);
}

function strawberryHalf() {
  const red = texture(192, 192, (ctx, width, height) => {
    const x = width / 2;
    const y = height * 0.43;
    const flesh = ctx.createRadialGradient(x, y, 7, x, y, 93);
    flesh.addColorStop(0, '#ffd99c');
    flesh.addColorStop(0.32, '#ffae83');
    flesh.addColorStop(0.66, '#e54837');
    flesh.addColorStop(0.88, '#ba2323');
    flesh.addColorStop(1, '#8a1620');
    ctx.fillStyle = flesh;
    ctx.fillRect(0, 0, width, height);
    const random = rng(2251);
    for (let i = 0; i < 100; i++) {
      const a = random() * TAU;
      const r = 34 + 56 * random();
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a) * (r - 11), y + Math.sin(a) * (r - 11));
      ctx.strokeStyle = '#ffe2b878';
      ctx.lineWidth = 0.4 + 1.5 * random();
      ctx.stroke();
    }
  });
  const geometry = new THREE.SphereGeometry(1, 32, 18);
  const position = geometry.attributes.position;
  const uvs = geometry.attributes.uv;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const taper = (0.88 - 0.3 * z) * (1 + 0.024 * Math.cos(9 * Math.atan2(z, x)));
    position.setXYZ(i, x * 0.168 * taper, y > 0 ? y * 0.018 + 0.068 : y * 0.09 + 0.068, z * 0.201);
    uvs.setXY(i, 0.5 + x * 0.49, 0.5 - z * 0.49);
  }
  geometry.computeVertexNormals();
  const berry = new THREE.Mesh(geometry, surface('#fff0ec', 0.61, { map: red }));
  berry.castShadow = berry.receiveShadow = true;
  return berry;
}

function shavedChocolate() {
  const cluster = new THREE.Group();
  const cocoa = surface('#4d2216', 0.43);
  const glaze = surface('#784330', 0.52);
  const random = rng(335);
  for (let i = 0; i < 5; i++) {
    const chip = put(
      cluster,
      new THREE.TetrahedronGeometry(0.09 + random() * 0.065),
      i % 3 ? cocoa : glaze,
      (random() - 0.5) * 0.29,
      0.046 + random() * 0.044,
      (random() - 0.5) * 0.23,
    );
    chip.scale.set(1, 0.26 + random() * 0.41, 1);
    chip.rotation.set(random() * 2, random() * TAU, random() * 2);
    chip.castShadow = chip.receiveShadow = true;
  }
  return cluster;
}

export function ingredient(index) {
  const root = new THREE.Group();
  if (index === 2) {
    const berry = garnishBerry();
    berry.position.set(0.076, 0.018, -0.052);
    const half = strawberryHalf();
    half.position.set(-0.121, 0.019, 0.092);
    half.rotation.y = 0.48;
    root.add(berry, half);
  } else {
    [banana, walnuts, null, chocolate][index]?.(root);
  }
  root.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
  });
  return root;
}

export function createLayers(shape = 0, base = 0, selected = []) {
  const cake = new THREE.Group();
  const cocoa = base === 1;
  const sponge = spongeMaterial(cocoa);
  const cream = surface(cocoa ? '#bc8b73' : '#fff1d8', 0.57);
  const kinds = [...new Set(selected)].filter(
    (kind) => Number.isInteger(kind) && kind >= 0 && kind <= 3,
  );
  const makePieces = (kind) => {
    if (kind === 2) return strawberryHalf();
    if (kind === 3) return shavedChocolate();
    return ingredient(kind);
  };
  const pieces = kinds.map(makePieces);
  const random = rng(9163);
  for (let level = 0; level < 3; level++) {
    const y = level * 0.536;
    const radius = 1.18 - level * 0.008;
    cake.add(disk(outline(shape, radius), y, 0.35, sponge, 0.64));
    const creamEdge = outline(shape, radius * 0.976);
    cake.add(disk(creamEdge, y + 0.334, level === 2 ? 0.171 : 0.213, cream, 1.28));
    if (level === 2 || !pieces.length) continue;

    for (let i = 0; i < 21; i++) {
      const t = (i + 0.55 * random()) / 21 + 0.022 * level;
      const point = creamEdge.point(t);
      const next = creamEdge.point(t + 0.002);
      const angle = Math.atan2(next.z - point.z, next.x - point.x);
      const index = (i + level) % pieces.length;
      const detail = pieces[index].clone();
      const scale = 0.4 + 0.12 * random();
      detail.scale.set(scale, scale * 0.55, scale * 0.85);
      const kind = kinds[index];
      const outward = new THREE.Vector3(Math.sin(angle), 0, -Math.cos(angle));
      detail.position
        .set(point.x, y + 0.432, point.z)
        .addScaledVector(outward, kind === 2 ? -0.009 : 0.002);
      detail.rotation.set(0, -angle + 0.16 * (random() - 0.5), 0, 'YXZ');
      detail.rotation.x = -1.56 + 0.16 * (random() - 0.5);
      cake.add(detail);
    }
  }
  if (!pieces.length) return cake;
  const top = outline(shape, 1.14);
  const dollop = new THREE.SphereGeometry(1, 16, 12);
  const count = Math.max(6, kinds.length * 3);
  const berry = kinds.includes(2) ? garnishBerry() : null;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.32 * random()) / count;
    const point = top.point(t).multiplyScalar(0.43 + 0.31 * random());
    const index = i % pieces.length;
    const kind = kinds[index];
    const detail = kind === 2 && i < count * 0.67 ? berry.clone() : pieces[index].clone();
    const scale = (kind === 2 ? 1.08 : 0.91) + 0.15 * random();
    detail.scale.setScalar(scale);
    detail.position.set(point.x, kind === 2 ? 1.556 : 1.574, point.z);
    detail.rotation.set(
      (random() - 0.5) * 0.44,
      random() * TAU,
      (random() - 0.5) * (kind === 2 ? 1.65 : 0.26),
    );
    cake.add(detail);
    if (i % 3 !== 1) {
      const mound = put(cake, dollop, cream, point.x, 1.579, point.z);
      mound.scale.set(0.108 + 0.03 * random(), 0.048, 0.11);
      mound.castShadow = mound.receiveShadow = true;
    }
  }
  const crumb = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    surface(cocoa ? '#442018' : '#b87432', 0.72),
    180,
  );
  const chip = new THREE.Object3D();
  for (let i = 0; i < crumb.count; i++) {
    const p = top.point(random()).multiplyScalar(0.15 + 0.74 * random());
    chip.position.set(p.x, 1.581, p.z);
    chip.scale.setScalar(0.006 + 0.018 * random() ** 2);
    chip.rotation.set(random(), random() * TAU, random());
    chip.updateMatrix();
    crumb.setMatrixAt(i, chip.matrix);
  }
  cake.add(crumb);
  return cake;
}

function cutPlan(shape, radius) {
  const outlineEdge = outline(shape, radius);
  const cutZ = 0.16 * radius;
  const points = [];
  for (let i = 0; i < 128; i++) {
    const a = outlineEdge.point(i / 128);
    const b = outlineEdge.point((i + 1) / 128);
    const insideA = a.z <= cutZ;
    const insideB = b.z <= cutZ;
    if (insideA) points.push(new THREE.Vector2(a.x, a.z));
    if (insideA !== insideB) {
      const x = THREE.MathUtils.lerp(a.x, b.x, (cutZ - a.z) / (b.z - a.z));
      points.push(new THREE.Vector2(x, cutZ));
    }
  }
  const intersections = points.filter(point => point.y === cutZ).sort((a, b) => a.x - b.x);
  // The cut chord runs right-to-left so its outward face points toward the camera.
  const from = intersections.at(-1);
  const to = intersections[0];
  const front = Array.from({ length: 121 }, (_, i) => from.clone().lerp(to, i / 120));
  const start = points.indexOf(to);
  const back = [to];
  for (let i = 1; i < points.length; i++) {
    const point = points[(start + i) % points.length];
    back.push(point);
    if (point === from) break;
  }
  return { front, back, cutZ, width: from.x - to.x, radius };
}

function seamHeight(point, radius, elevation, strength) {
  return elevation + strength * (
    0.0062 * Math.sin(12 * point.x / radius + elevation * 8)
    + 0.0036 * Math.sin(27 * point.x / radius + 11 * point.y + elevation * 11)
    + 0.0018 * Math.sin(103 * point.x / radius + elevation * 28)
  );
}

function sectionSlab(plan, low, high, material, caps, filling, crumb) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const strength = Math.min(1, plan.radius / 1.1);
  for (const edge of [plan.front, plan.back]) {
    const start = positions.length / 3;
    const cut = edge===plan.front;
    const rows = cut ? (crumb ? 10 : 7) : 1;
    for (const [i, point] of edge.entries()) {
      const u = i / (edge.length - 1);
      const y0=seamHeight(point,plan.radius,low,low?strength:0);
      const y1=seamHeight(point,plan.radius,high,strength);
      const x=point.x;
      for(let j=0;j<=rows;j++){
        const v=j/rows;
        const y=THREE.MathUtils.lerp(y0,y1,v);
        let depth=0;
        if(cut && i>0 && i<edge.length-1 && j>0 && j<rows){
          const pressure=Math.sin(Math.PI*v);
          if(crumb){
            // Broken pores and chips interrupt the actual cut plane.
            const pores=Math.sin(x*133.7+y*76.5)*Math.cos(x*77.1-y*183.3);
            depth=pressure*(.0035*pores-.008*Math.max(0,pores)**4);
          }else if(filling){
            // A thin meniscus of cream grips each piece of fruit at the cut.
            let nearest=10;
            for(const fruit of filling){
              const dx=(x-fruit.x)/fruit.w;
              if(Math.abs(dx)>1)continue;
              const dy=(y-fruit.y)/fruit.h;
              nearest=Math.min(nearest,Math.sqrt(dx*dx+dy*dy));
            }
            const edgeRise=.014*Math.exp(-((nearest-.52)**2)*145);
            const sink=.008*Math.exp(-((nearest/.4)**4));
            depth=pressure*(.003+edgeRise-sink+.002*Math.cos(37*x+v*5));
          }else depth=pressure*.005;
        }
        positions.push(x,y,point.y+depth);
        uvs.push(crumb?(low>.3?1-u:u):u,crumb&&low>.2&&low<.55?1-v:v);
        if(i>0 && j>0){
          const b=start+i*(rows+1)+j-1;
          const a=b-(rows+1);
          indices.push(a,a+1,b,a+1,b+1,b);
        }
      }
    }
  }
  if (caps) {
    const polygon = [...plan.back,...plan.front.slice(1,-1)];
    const triangles = THREE.ShapeUtils.triangulateShape(polygon, []);
    for (const [index, elevation] of [low, high].entries()) {
      const start = positions.length / 3;
      for (const point of polygon) {
        positions.push(point.x, seamHeight(point, plan.radius, elevation, elevation ? strength : 0), point.y);
        uvs.push(0.5 + point.x / (2.3 * plan.radius), 0.5 + point.y / (2.3 * plan.radius));
      }
      for (const [a, b, c] of triangles) {
        if (index) indices.push(start + a, start + c, start + b);
        else indices.push(start + a, start + b, start + c);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const slab = new THREE.Mesh(geometry, material);
  slab.castShadow = slab.receiveShadow = true;
  return slab;
}

function sectionCream(ganache) {
  const map = texture(512, 96, (ctx, width, height) => {
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    const colors = ganache ? ['#472015', '#9f5941', '#86422d', '#452016']
      : ['#e5c4a6', '#fff9eb', '#fff2da', '#ead4bc'];
    [0, .2, .86, 1].forEach((step, i) => shade.addColorStop(step, colors[i]));
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
    const random = rng(43);
    for (let i = 0; i < 375; i++) {
      const x = random() * width;
      const y = random() * height;
      const w = 2 + 17 * random() ** 2;
      const crease = ctx.createLinearGradient(x, y, x + w, y + .8);
      crease.addColorStop(0, '#fff0');
      crease.addColorStop(.53, ganache ? '#e7ac8e39' : '#fffcf183');
      crease.addColorStop(1, '#fff0');
      ctx.fillStyle = crease;
      ctx.fillRect(x, y, w, .4 + 1.3 * random());
    }
  });
  return surface(0xffffff, ganache ? .34 : .61, { map, bumpMap: map, bumpScale: .012 });
}

function cutIngredient(kind) {
  const edge = new THREE.Shape();
  if (kind === 'strawberry') {
    edge.moveTo(0,-.49);
      edge.bezierCurveTo(.29,-.49,.50,-.11,.477,.315);
      edge.bezierCurveTo(.468,.45,.391,.464,.24,.466);
      edge.bezierCurveTo(.07,.455,-.27,.49,-.408,.44);
      edge.bezierCurveTo(-.535,.398,-.459,.009,-.387,-.158);
      edge.bezierCurveTo(-.298,-.354,-.14,-.48,0,-.49);
  } else if (kind === 'banana') {
    for (let i = 0; i <= 36; i++) {
      const a = TAU * i / 36;
      const radius = .47 + .018 * Math.cos(a * 3) + .013 * Math.sin(a * 5);
      const x = Math.cos(a) * radius;
      const y = Math.sin(a) * radius * .94;
      if (i) edge.lineTo(x, y);
      else edge.moveTo(x, y);
    }
  } else {
    edge.moveTo(-.46, -.13);
    edge.lineTo(-.11, -.41);
    edge.lineTo(.43, -.18);
    edge.lineTo(.33, .18);
    edge.lineTo(.04, .44);
    edge.lineTo(-.38, .34);
    edge.closePath();
  }
  // Only the fresh cut face is exposed. The solid ingredient continues into the filling.
  const berry = kind === 'strawberry';
  const geometry = new THREE.ExtrudeGeometry(edge, {
    depth: .45, bevelEnabled: true, bevelSegments: 2,
    bevelThickness: .033, bevelSize: berry ? .022 : .014, bevelOffset: -.015, curveSegments: 16,
  });
  geometry.translate(0, 0, -.45);
  const points = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < points.count; i++) uv.setXY(i, .5 + points.getX(i), .5 + points.getY(i));
  const map = texture(256, 256, (ctx, w, h) => {
    const cocoa = kind === 'chips';
    const x = w * .48;
    const y = h * (berry ? .275 : .51);
    const tone = ctx.createRadialGradient(x, y, 3, w * .5, h * .51, w * .55);
    const colors = berry ? ['#ffdfbb', '#ff846e', '#d4241b', '#8f0d1b']
      : cocoa ? ['#785141', '#664332', '#46281e', '#2b1813'] : ['#bb9b6e', '#f8e8bd', '#fff0c7', '#bb965b'];
    [0, .24, .78, 1].forEach((value, i) => tone.addColorStop(value, colors[i]));
    ctx.fillStyle = tone;
    ctx.fillRect(0, 0, w, h);
    const random = rng(3771);
    if (berry) {
      const core = ctx.createLinearGradient(0, h * .1, 0, h * .69);
      core.addColorStop(0, '#ffefcb');
      core.addColorStop(.47, '#ffe1ba');
      core.addColorStop(1, '#f4a77b12');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.moveTo(w * .375, h * .096);
      ctx.bezierCurveTo(w * .41, h * .24, w * .493, h * .51, w * .52, h * .713);
      ctx.bezierCurveTo(w * .553, h * .49, w * .595, h * .25, w * .556, h * .089);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 120; i++) {
        const side = i % 2 ? -1 : 1;
        const t = .16 + random() * .67;
        const sx = w * (.49 + .1 * side * (1 - t));
        const sy = h * (t - .06 - .12 * random());
        const ex = w * (.5 + side * (.48 - .27 * t ** 2) * (.76 + .25 * random()));
        const ey = h * Math.min(.95, t + random() * .24);
        const fiber = ctx.createLinearGradient(sx, sy, ex, ey);
        fiber.addColorStop(0, '#ffe7c338');
        fiber.addColorStop(.34, '#ffe2bad2');
        fiber.addColorStop(1, '#fa86733d');
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo((sx + ex) * .5, sy + (ey - sy) * .31, ex, ey);
        ctx.lineWidth = .55 + random() * 1.7;
        ctx.strokeStyle = fiber;
        ctx.stroke();
      }
    }
    for (let i = 0; i < 750; i++) {
      const angle = random() * TAU;
      const radius = 2 + Math.sqrt(random()) * (w * .56);
      const fiber = .35 + 4.8 * random() ** 3;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
      ctx.lineTo(x + Math.cos(angle) * (radius + fiber), y + Math.sin(angle) * (radius + fiber));
      ctx.lineWidth = .45 + random() * .65;
      ctx.strokeStyle = berry ? '#fff2ce6f' : cocoa ? '#c58c593f' : '#fff8de70';
      ctx.stroke();
    }
    if (!berry && !cocoa) {
      ctx.fillStyle = '#8b642ab3';
      for (let i = 0; i < 3; i++) {
        const a = TAU * i / 3;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 10, y + Math.sin(a) * 10, 4.1, 2.1, a, 0, TAU);
        ctx.fill();
      }
    }
  });
  const cutFace = new THREE.MeshPhysicalMaterial({
    map, bumpMap: map, bumpScale: berry ? .003 : .0018,
    roughness: berry ? .26 : kind === 'banana' ? .51 : .38,
    clearcoat: berry ? .57 : .18, clearcoatRoughness: berry ? .26 : .38,
  });
  const skin = surface(berry ? '#ba302e' : kind === 'banana' ? '#eed6a0' : '#4c2a20', berry ? .39 : .54);
  return new THREE.Mesh(geometry, [cutFace, skin]);
}

function fillSectionBand(root, plan, height, center, kind, template, random) {
  const chips = kind === 'chips';
  const berry = kind === 'strawberry';
  const count = Math.max(3, Math.min(19, Math.round(plan.width / (chips ? .123 : berry ? .36 : .235))));
  const left = plan.front.at(-1).x;
  const width = plan.width * .87;
  const pieces = new THREE.InstancedMesh(template.geometry, template.material, count);
  const detail = new THREE.Object3D();
  const cuts=[];
  const widths=Array.from({length:count},()=>.74+random()*.48);
  const sum=widths.reduce((a,b)=>a+b,0);
  let base=left+(plan.width-width)*.5;
  for (let i = 0; i < count; i++) {
    const span=width*widths[i]/sum;
    const x=base+span*.5;
    base+=span;
    const h=height*(chips ? .068 : berry ? .176 : .157)*(.8+.2*random());
    const w=span*(chips ? .43+.42*random() : .79+random()*.16);
    const y = center + height * (chips ? .09 : berry ? .012 : .036) * (random() - .5) -
      (berry ? (.177*height-h)*.46 : 0);
    detail.position.set(x,y,plan.cutZ+.003);
    detail.rotation.z = berry ? Math.PI+(random()-.5)*.107 : (random()-.5)*(chips?3.1:.62);
    detail.scale.set(w,h,.17);
    detail.updateMatrix();
    pieces.setMatrixAt(i, detail.matrix);
    pieces.setColorAt(i,new THREE.Color(1,.87+.13*random(),.87+.13*random()));
    cuts.push({x,y,w,h});
  }
  pieces.castShadow=pieces.receiveShadow=true;
  root.add(pieces);
  return cuts;
}

// Section views preserve each tier's real footprint, height, and the full stack order.
export function createSection(shape, base, recipe, tiers) {
  const section = new THREE.Group();
  const ganache = recipe === 1 || recipe === 3 || recipe === 5;
  const kind = ['strawberry', 'banana', 'banana', 'strawberry', 'chips', 'chips'][recipe] ?? 'strawberry';
  const sponge = spongeMaterial(base === 1, true);
  const cream = sectionCream(ganache);
  const ingredient = cutIngredient(kind);
  const finish = surface(ganache ? '#93654e' : '#fff2db', ganache ? .48 : .62);
  const random = rng(8231);
  let elevation = 0;
  for (const dimensions of tiers) {
    const { radius, height } = dimensions;
    const plan = cutPlan(shape, radius);
    const tier = new THREE.Group();
    tier.position.y = elevation;
    section.add(tier);
    const bands = [
      [0, .205, sponge], [.205, .377, cream], [.377, .56, sponge],
      [.56, .744, cream], [.744, .94, sponge], [.94, 1, finish],
    ];
    for (const [low, high, material] of bands) {
      const cuts=material===cream?fillSectionBand(tier,plan,height,(low+high)*.5*height,kind,ingredient,random):null;
      tier.add(sectionSlab(plan, low * height, high * height, material, low === 0 || high === 1,cuts,material===sponge));
    }
    elevation += height;
  }
  return section;
}
