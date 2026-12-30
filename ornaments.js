import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { outline } from './cake.js';
import { createTopper } from './toppers.js';

export const diameters = Object.freeze([
  0.32, 0.145, 0.195, 0.285, 0.31, 0.095, 0.32, 0.074, 0.215, 0.255, 0.28,
]);

const TAU = Math.PI * 2;
function microTexture(size) {
  const pixels = new Uint8Array(size * size * 4);
  let state = 1769;
  for (let i = 0; i < pixels.length; i += 4) {
    state = (state * 16807) % 2147483647;
    const n = state / 2147483647;
    const shade = n < 0.07 ? 55 : 111 + 78 * n;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = shade;
    pixels[i + 3] = 255;
  }
  const map = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
const grain = microTexture(64);
const physical = (color, options) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, ...options });
const dark = physical('#361e18', { roughness: 0.46, bumpMap: grain, bumpScale: 0.001 });
const milk = physical('#82533b', { roughness: 0.52, bumpMap: grain, bumpScale: 0.001 });
const chocolate = [
  dark,
  milk,
  physical('#62392a', { roughness: 0.5, bumpMap: grain, bumpScale: 0.001 }),
];
const meringues = ['#fff0d7', '#efb2b8', '#ecd0a9'].map((color) =>
  physical(color, {
    vertexColors: true,
    roughness: 0.78,
    sheen: 0.11,
    bumpMap: grain,
    bumpScale: 0.0018,
  }),
);
const globe = new THREE.SphereGeometry(1, 18, 12);
const matrix = new THREE.Matrix4();
const scratch = new THREE.Object3D();

function mesh(group, geometry, material, x = 0, y = 0, z = 0) {
  const piece = new THREE.Mesh(geometry, material);
  piece.position.set(x, y, z);
  group.add(piece);
  return piece;
}

function patch(columns, rows, point) {
  const positions = [],
    indices = [],
    uv = [];
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      positions.push(...point(x / columns, y / rows));
      uv.push(x / columns, y / rows);
      if (y && x) {
        const i = y * (columns + 1) + x;
        indices.push(i - columns - 2, i - columns - 1, i, i - columns - 2, i, i - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function strand(group, points, thickness, material, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed);
  return mesh(group, new THREE.TubeGeometry(curve, points.length * 2, thickness, 6, closed), material);
}

function ellipsoids(group, entries, material) {
  const pieces = new THREE.InstancedMesh(globe, material, entries.length);
  entries.forEach(({ position, scale, angle = 0, color }, i) => {
    scratch.position.set(...position);
    scratch.scale.set(...scale);
    scratch.rotation.set(0, angle, 0);
    scratch.updateMatrix();
    pieces.setMatrixAt(i, scratch.matrix);
    if (color) pieces.setColorAt(i, color);
  });
  group.add(pieces);
}

const berryRed = ['#c9161c', '#e22824'].map((color) =>
  physical(color, {
    roughness: 0.365,
    sheen: 0.07,
    clearcoat: 0.38,
    clearcoatRoughness: 0.29,
    vertexColors: true,
    bumpMap: grain,
    bumpScale: 0.0007,
  }),
);
const seed = physical('#ffffff', { roughness: 0.49 });
const seedTones = ['#dcb761', '#ac743b', '#dcbe76', '#934c30', '#aa9d58'].map(
  (color) => new THREE.Color(color),
);
const leafGreen = physical('#607e35', {
  side: THREE.DoubleSide,
  vertexColors: true,
  roughness: 0.69,
  sheen: 0.19,
  sheenColor: '#a7bd67',
  bumpMap: grain,
  bumpScale: 0.0011,
});
const fruitStem = physical('#768f41', { roughness: 0.68 });
const berryRadius = (t) => 0.9 * t ** 0.64 * (1 - t) ** 0.28 * (0.62 + 0.61 * t);
const fruitSway = (t) => [0.041 * Math.sin(Math.PI * t), -0.024 * Math.sin(TAU * t)];
const berryRows = Array.from({ length: 9 }, (_, row) => {
  const level = 0.081 + row * 0.101;
  const count = Math.max(6, Math.round(36 * berryRadius(level)));
  return Array.from({ length: count }, (_, i) => ({
    a: ((i + row * 0.394 + 0.18 * Math.sin(i * 3.28 + row * 6.72)) / count) * TAU,
    t: level + 0.014 * Math.cos(i * 5.96 + row * 2.92),
    seedSize: 0.82 + 0.22 * Math.cos(i * 3.42 - row * 1.64),
  }));
});

function strawberrySkin(a, t) {
  const row = THREE.MathUtils.clamp(Math.round((t - 0.081) / 0.101), 0, 8);
  let pit = 0;
  for (let r = Math.max(0, row - 1); r <= Math.min(8, row + 1); r++) {
    const seeds = berryRows[r];
    const cell = Math.round((a * seeds.length) / TAU - r * 0.394);
    for (let i = cell - 1; i <= cell + 1; i++) {
      const seedAt = seeds[THREE.MathUtils.euclideanModulo(i, seeds.length)];
      const delta = THREE.MathUtils.euclideanModulo(a - seedAt.a + Math.PI, TAU) - Math.PI;
      const span = delta * Math.max(0.2, berryRadius(t)) * 31;
      const drop = (t - seedAt.t) * 40;
      pit = Math.max(pit, Math.exp(-(span * span + drop * drop)));
    }
  }
  const ripple = 1 + 0.03 * Math.cos(a * 2 - t * 3) + 0.02 * Math.sin(a * 5 + t * 19);
  return [Math.max(0, berryRadius(t) * ripple - 0.019 * pit), pit];
}

function tint(geometry, colorAt) {
  const { uv } = geometry.attributes;
  const channels = [];
  for (let i = 0; i < uv.count; i++) channels.push(...colorAt(uv.getX(i), uv.getY(i)));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(channels, 3));
}

function strawberry(group, variant) {
  const fruit = new THREE.Group();
  const angle = u => TAU*u;
  fruit.rotation.set(
      0.51 + 0.17 * Math.cos(variant * 3),
      0.07 + 0.16 * Math.sin(variant),
      1.15 + 0.25 * Math.cos(variant * 2.3),
    );
  group.add(fruit);
  const shell = patch(108, 60, (u, t) => {
    const a = angle(u);
    const [r] = strawberrySkin(a, t);
    const [x, z] = fruitSway(t);
    return [x + Math.sin(a) * r, 1.044 * t, z + Math.cos(a) * r];
  });
  tint(shell, (u, t) => {
    const a = angle(u);
    const [, pit] = strawberrySkin(a, t);
    const variegation = Math.sin(a * 5 + t * 11) * 0.038 + Math.cos(a * 13 - t * 14) * 0.027;
    const greenShoulder = 0.16 * Math.max(0, (t - 0.77) / 0.23) ** 1.4;
    const shade = 0.94 + variegation - pit * 0.18;
    return [
      shade * (1 - greenShoulder * 0.33),
      shade * (0.87 + greenShoulder),
      shade * (0.8 + greenShoulder * 0.32),
    ];
  });
  mesh(fruit, shell, berryRed[variant % berryRed.length]);
  const seeds = berryRows.flatMap((row, rowNumber) =>
    row.map(({ a, t, seedSize }, i) => {
      const [skin] = strawberrySkin(a, t);
      const [x, z] = fruitSway(t);
      const r = skin + 0.011;
      return {
        position: [x + Math.sin(a) * r, 1.044 * t, z + Math.cos(a) * r],
        scale: [0.013 * seedSize, 0.019 * seedSize, 0.011],
        angle: a,
        color: seedTones[(i + rowNumber * 3 + variant) % seedTones.length],
      };
    }),
  );
  ellipsoids(fruit, seeds, seed);

  for (let i = 0; i < 8; i++) {

    const length = i < 5 ? 0.405 + 0.077 * Math.cos(i * 2.5 + variant) : 0.29;
    const curl = 0.15 * Math.cos(i * 2.4 + variant) + 0.147;
    const sepal = patch(12, 18, (u, t) => {
      const side = u * 2 - 1;
      const width = 0.109 * Math.sin(Math.PI * t) ** 0.85 * (1 + 0.13 * Math.sin(t * 47));
      const edgeFold = side ** 2 * width * (0.24 + 0.16 * Math.cos(t * 18 + i));
      return [
        side * width + 0.046 * Math.sin(i * 1.4) * t ** 2,
        1.055 + 0.045 * Math.sin(Math.PI * t) - 0.066 * t ** 1.3 + curl * t ** 3 + edgeFold,
        0.02 + length * t,
      ];
    });
    tint(sepal, (u, t) => {
      const rib = Math.exp(-(((u - 0.5) * 19) ** 2));
      const vein = Math.max(0, Math.cos(t * 32 - Math.abs(u - 0.5) * 11)) ** 9;
      const n = 0.64 + 0.22 * rib + 0.14 * vein + 0.065 * Math.sin(i * 2 + t * 27 + u * 12);
      return [n * 1.03, n, n * 0.74];
    });
    mesh(fruit, sepal, leafGreen).rotation.y = (i * TAU) / 8 + 0.17 * Math.sin(i * 2.4);
  }
  strand(
    fruit,
    [
      new THREE.Vector3(0, 0.995, 0),
      new THREE.Vector3(0.011, 1.093, -0.022),
      new THREE.Vector3(0.042, 1.14, -0.064),
    ],
    0.031,
    fruitStem,
  );
}

const blueberrySkin = ['#45516d', '#536183'].map((color) =>
  physical(color, {
    roughness: 0.73,
    vertexColors: true,
    bumpMap: grain,
    bumpScale: 0.0013,
  }),
);
const blueberryCrown = physical('#343d56', { side: THREE.DoubleSide, vertexColors: true });

function blueberry(group, variant) {
  const berry = patch(48, 28, (u, t) => {
    const a = TAU * u;
    const r = 0.48 * Math.sin(Math.PI * t) ** 0.83 * (1 + 0.018 * Math.cos(a * 5));
    const crown = 0.17 * Math.max(0, (t - 0.79) / 0.21) ** 2;
    return [Math.sin(a) * r, 0.96 * t - crown, Math.cos(a) * r];
  });
  tint(berry, (u, t) => {
    const a = TAU * u;
    const cloudy =
      0.48 +
      0.18 * Math.sin(a * 2 + t * 14) +
      0.16 * Math.cos(a * 11 + t * 15) +
      0.12 * Math.sin(a * 17 - t * 22) * Math.cos(a * 7 + t * 38);
    const shade = 0.56 + 0.38 * cloudy;
    return [shade * (0.82 + 0.15 * cloudy), shade * (0.9 + 0.13 * cloudy), shade * 1.11];
  });
  const berryRoot = new THREE.Group();
  berryRoot.rotation.set(
    0.23 + 0.57 * Math.sin(variant * 2.39),
    0.26 * variant,
    0.45 * Math.cos(variant * 2.83),
  );
  group.add(berryRoot);
  mesh(berryRoot, berry, blueberrySkin[variant % 2]);
  const blossom = patch(40, 6, (u, t) => {
    const a = TAU * u;
    const cups = Math.cos(a * 5 + 0.17 * Math.sin(a * 3));
    const point = cups * (0.5 + 0.5 * cups);
    const r = t * (0.157 + 0.048 * point);
    return [
      Math.sin(a) * r,
      0.801 + 0.045 * Math.sin(Math.PI * t) + 0.034 * t ** 3 * point,
      Math.cos(a) * r,
    ];
  });
  tint(blossom, (u, t) => {
    const shade = 0.57 + t * 0.38 + 0.14 * Math.cos(u * TAU * 5) * t;
    return [shade * 0.91, shade, shade * 0.86];
  });
  mesh(berryRoot, blossom, blueberryCrown);
}

const rubyDrupelets = ['#ad1e45', '#b7264c', '#c43453', '#d13f5d', '#9f2348'].map(
  (hex) => new THREE.Color(hex),
);
const raspberrySkin = physical('#ffffff', {
  roughness: 0.54,
  sheen: 0.22,
  clearcoat: 0.17,
  clearcoatRoughness: 0.46,
  bumpMap: grain,
  bumpScale: 0.0016,
});
function raspberry(group, variant) {
  const fruit = [];
  for (const [ring, [count, radius, y]] of [
    [5, 0.17, 0.12],
    [9, 0.32, 0.24],
    [11, 0.375, 0.39],
    [12, 0.385, 0.55],
    [10, 0.327, 0.68],
    [8, 0.232, 0.686],
  ].entries()) {
    for (let i = 0; i < count; i++) {
      const a = (TAU * (i + ring * 0.47 + 0.13 * Math.cos(i * 6.4 + ring))) / count;
      const w = 0.111 + Math.sin(i * 5.46 + ring * 2.3) * 0.017;
      const lean = radius * (0.97 + 0.07 * Math.sin(i * 4.4 + ring) + 0.06 * Math.cos(a * 2));
      fruit.push({
        position: [lean * Math.sin(a), y + 0.019 * Math.sin(i * 5.4), lean * Math.cos(a)],
        scale: [w, 0.112 + 0.012 * Math.cos(i * 7.6 + ring), w * 1.04],
        angle: a,
        color: rubyDrupelets[(i * 3 + ring + variant) % rubyDrupelets.length],
      });
    }
  }
  const basket = new THREE.Group();
  basket.rotation.set(0.36 * Math.sin(variant * 2.35), 0.23, 0.45 * Math.cos(variant * 2.21));
  group.add(basket);
  ellipsoids(basket, fruit, raspberrySkin);
}

const bananaPulp = new THREE.MeshStandardMaterial({
  color: '#fff0b2',
  vertexColors: true,
  roughness: 0.48,
  bumpMap: grain,
  bumpScale: 0.002,
  side: THREE.DoubleSide,
});
const bananaCore = physical('#957344');
function banana(group, variant) {
  const rows = 38,
    columns = 82;
  const slice = new THREE.Group();
  slice.rotation.set(0.06 * Math.sin(variant * 4), 0.27, 0.091 * Math.cos(variant * 3.6));
  group.add(slice);
  const geometry = patch(columns, rows, (u, t) => {
    const a = TAU * u;
    const r =
      0.49 *
      Math.min(1, Math.min(t, 1 - t) * 2.58) ** 0.91 *
      (1 + 0.041 * Math.cos(a * 5) + 0.013 * Math.sin(3 * a));
    const height = 0.192 * THREE.MathUtils.smoothstep(t, 0.29, 0.71);
    const grain = 0.0034 * Math.cos(a * 23 + Math.sin(t * 16)) * r;
    return [Math.sin(a) * r * 0.82, height + grain + 0.003 * Math.cos(a * 3) * r, Math.cos(a) * r];
  });
  tint(geometry, (u, t) => {
    const a = TAU * u;
    const dist = Math.min(1, (1 - t) * 2.58);
    const fiber = 0.043 * Math.cos(a * 29 + t * 10) + 0.05 * Math.cos(a * 5);
    const lobe = Math.max(0, Math.cos(3 * a + 0.16 * Math.sin(t * 29))) ** 7;
    const center = Math.exp(-((dist / (0.21 + lobe * 0.26)) ** 2)) * 0.34;
    const shade = 0.96 + fiber * dist - center - 0.15 * dist ** 10;
    return [shade, shade * (0.971 - center * 0.55), shade * (0.942 - center * 1.91)];
  });
  mesh(slice, geometry, bananaPulp);
  ellipsoids(
    slice,
    Array.from({ length: 9 }, (_, i) => {
      const a = (Math.floor(i / 3) * TAU) / 3 + 0.19 * ((i % 3) - 1);
      const r = 0.055 + 0.019 * (i % 3);
      return {
        position: [Math.sin(a) * r * 0.82, 0.192, Math.cos(a) * r],
        scale: [0.009, 0.005, 0.015],
        angle: a,
      };
    }),
    bananaCore,
  );
}

function curl(group, variant) {
  const ribbon = patch(68, 18, (u, cross) => {
    const a = u * TAU * 1.29 + 0.38;
    const v = Math.sin(TAU * cross);
    const thickness = Math.cos(TAU * cross) * 0.011 * (1 - 0.73 * v ** 4);
    const edge = 0.018 * Math.sin(u * 74 + v * 9) * Math.abs(v) ** 5;
    const r = 0.093 + 0.371 * u + thickness + 0.009 * Math.sin(v * 17 + u * 8);
    return [
      Math.sin(a) * r,
      0.47 + Math.cos(a) * r + v * 0.061,
      v * (0.267 - 0.064 * u ** 5 + edge) + 0.132 * u + 0.022 * Math.sin(a * 0.8),
    ];
  });
  tint(ribbon, (u, cross) => {
    const shave = 0.92 + 0.05 * Math.cos(cross * 68 + 0.7 * Math.sin(u * 72));
    const shade = shave + 0.04 * Math.cos(cross * TAU);
    return [shade, shade * 0.95, shade * 0.91];
  });
  const material = chocolate[variant % chocolate.length].clone();
  material.side = THREE.DoubleSide;
  material.vertexColors = true;
  mesh(group, ribbon, material).rotation.y = 0.38;
}

function chip(group, variant) {
  const drop = patch(44, 26, (u, t) => {
    const a = TAU * u;
    const shoulder = Math.min(1, 0.84 + t * 2.4);
    const rim = 0.012 * Math.sin(a * 3 + 1.7 * t) * (1 - t);
    const radius = 0.47 * (1 - t) ** 0.94 * shoulder + rim;
    return [
      Math.sin(a) * radius + (0.13 + 0.055 * Math.sin(variant * 1.92)) * t ** 4,
      (0.54 + 0.04 * Math.cos(variant * 2.39)) * t,
      Math.cos(a) * radius * (1 + 0.035 * Math.sin(a * 5 + t * 11)),
    ];
  });
  mesh(group, drop, chocolate[variant % chocolate.length]);
}

function chocolatePiece(group, variant) {
  const profile = new THREE.Shape();
  profile.moveTo(-0.41, 0);
  profile.lineTo(0.4, 0);
  profile.lineTo(0.42, 0.59);
  profile.lineTo(0.27, 0.64);
  profile.lineTo(0.15, 0.57);
  profile.lineTo(0.049, 0.63);
  profile.lineTo(-0.076, 0.585);
  profile.lineTo(-0.19, 0.659);
  profile.lineTo(-0.41, 0.62);
  profile.closePath();
  const piece = new THREE.Group();
  piece.rotation.x = -0.45 - 0.23 * Math.sin(variant * 1.5);
  piece.rotation.z = 0.21 * Math.sin(variant * 1.79 + 0.5);
  group.add(piece);
  const geometry = new THREE.ExtrudeGeometry(profile, {
    depth: 0.115,
    steps: 1,
    bevelSize: 0.03,
    bevelThickness: 0.025,
    bevelSegments: 3,
  });
  const slab = chocolate[variant % chocolate.length].clone();
  slab.roughness = 0.33;
  const edgeFinish = slab.clone();
  edgeFinish.roughness = 0.66;
  edgeFinish.bumpScale = 0.0028;
  mesh(piece, geometry, [slab, edgeFinish]);
  // A scored tablet is split through the mould. Keep the fracture satin.
  const raised = new THREE.Shape();
  raised.moveTo(-0.14, -0.212);
  raised.lineTo(0.145, -0.212);
  raised.lineTo(0.145, 0.212);
  raised.lineTo(-0.14, 0.212);
  raised.closePath();
  const mould = new THREE.ExtrudeGeometry(raised, {
    depth: 0.029,
    bevelSize: 0.027,
    bevelThickness: 0.031,
    bevelSegments: 4,
  });
  for (const sign of [-1, 1]) mesh(piece, mould, slab, sign * 0.19, 0.272, 0.153);
}

const pearlescent = [
  physical('#fff4e1', {
    roughness: 0.34,
    sheen: 0.19,
    clearcoat: 0.21,
    iridescence: 0.11,
    iridescenceThicknessMinimum: 110,
    iridescenceThicknessMaximum: 205,
    bumpMap: grain,
    bumpScale: 0.00035,
  }),
  physical('#f0dcca', {
    roughness: 0.42,
    sheen: 0.15,
    iridescence: 0.1,
    iridescenceThicknessMinimum: 110,
    iridescenceThicknessMaximum: 220,
    bumpMap: grain,
    bumpScale: 0.00035,
  }),
];
function pearl(group, variant) {
  const piece = mesh(group, globe, pearlescent[variant % pearlescent.length], 0, 0.48);
  piece.scale.set(0.5, 0.48, 0.49);
}

function meringue(group, variant) {
  const kiss = patch(68, 34, (u, t) => {
    const a = TAU * u;
    const twist = 9*a + t*6.2 + .23*Math.sin(4*a-7*t);
    const fluting = 1 + (.12*Math.cos(twist) - .035*Math.cos(2*twist))*(1-t**3);
    // A rounded foot, broad piped shoulder and tapered, bent peak.
    const r = .42 * (1-t*t)**1.65 * fluting * (.68+.32*Math.sqrt(1-(1-Math.min(1,t*6))**2));
    return [
      Math.sin(a) * r + .165 * t ** 5,
      .76*t + .036 * Math.sin(3*a+variant) * t * (1-t),
      Math.cos(a) * r + .05*Math.sin(variant*2)*t**4,
    ];
  });
  tint(kiss, (u, t) => {
    const baked = 0.07 * (1 - t) ** 9 + 0.052 * t ** 13;
    const shadow = (1 + Math.cos(u * TAU * 9 + t * 6.2)) * 0.023;
    const shade = 0.96 - baked + shadow + 0.013 * Math.cos(37 * u + 51 * t);
    return [shade, shade * (1 - baked * 0.29), shade * (1 - baked * 0.49)];
  });
  mesh(group, kiss, meringues[variant % meringues.length]);
}

function goldStar(group, variant) {
  const star = createTopper(3, 1, 1, variant);
  const finishes = new Map();
  star.traverse((node) => {
    if (!node.isMesh || !node.geometry.attributes.uv) return;
    const source = node.material;
    if (!finishes.has(source)) {
      const finish = source.clone();
      finish.roughness = 0.32;
      finish.metalness = 0.69;
      finish.bumpMap = grain;
      finish.bumpScale = 0.0008;
      finishes.set(source, finish);
    }
    node.material = finishes.get(source);
  });
  group.add(star);
}

function truffle(group,variant){
  mesh(group,globe,physical('#4b2115',{roughness:.31})).scale.set(1,.94,1);
  const crumbs=[];
  for(let i=0;i<96;i++){
    const y=1-1.75*i/96,a=i*2.39996+variant,r=Math.sqrt(1-y*y);
    const g=new THREE.DodecahedronGeometry(.09+.055*Math.sin(7*i)**2);
    g.scale(.66,.55,1.22).rotateX(i).rotateY(a).translate(r*Math.cos(a),y*.94,r*Math.sin(a));
    const tint=new THREE.Color(['#a4ad42','#d2c674','#779038','#c19a57'][i%4]);
    const c=[];for(let j=0;j<g.attributes.position.count;j++)c.push(tint.r,tint.g,tint.b);
    g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));crumbs.push(g);
  }
  mesh(group,mergeGeometries(crumbs),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82}));
}

const drizzleChocolate = physical('#4a251b', {
  roughness: 0.3,
  clearcoat: 0.34,
  clearcoatRoughness: 0.37,
  side: THREE.DoubleSide,
});

// Clip each pass to the same footprint used by the cake and leave room for the border.
export function drizzle(shape, radius, items = [], border = 0) {
  const group = new THREE.Group();
  const parts = [];
  const edge = outline(shape, radius);
  const angle = 0.34;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const scale = Math.min(0.87, 1 - (border ? 0.209 : 0.079) / radius / (shape === 0 ? 1 : 0.61));
  const boundary = Array.from({ length: 120 }, (_, i) => {
    const { x, z } = edge.point(i / 120);
    return [(x * cosine - z * sine) * scale, (x * sine + z * cosine) * scale];
  });
  const near = Math.min(...boundary.map(([, z]) => z));
  const far = Math.max(...boundary.map(([, z]) => z));
  for (const [lane, offset] of [0.28, 0.369, 0.456, 0.553, 0.652, 0.76].entries()) {
    const line = THREE.MathUtils.lerp(near, far, offset);
    const intersections = [];
    for (let i = 0; i < boundary.length; i++) {
      const [x1, z1] = boundary[i];
      const [x2, z2] = boundary[(i + 1) % boundary.length];
      if (z1 < line === z2 < line) continue;
      intersections.push(THREE.MathUtils.lerp(x1, x2, (line - z1) / (z2 - z1)));
    }
    intersections.sort((a, b) => a - b);
    let left = 0;
    let right = 0;
    for (let i = 0; i + 1 < intersections.length; i += 2) {
      if (intersections[i + 1] - intersections[i] > right - left) {
        [left, right] = intersections.slice(i, i + 2);
      }
    }
    const width = right - left;
    const shorten = (0.026 + 0.029 * Math.sin(1.7 * lane) ** 2) * width;
    function path(t) {
      const x = THREE.MathUtils.lerp(left + shorten, right - shorten * 1.2, t);
      const z = line + Math.sin(t * 7.2 + lane * 0.3) * radius * 0.025;
      return [x * cosine + z * sine, -x * sine + z * cosine];
    }
    // Stop at each garnish, leaving a slightly larger bead as the bag is lifted.
    let start = -1;
    const samples = Math.ceil(width * 95);
    for (let j = 0; j <= samples + 1; j++) {
      const [x, z] = path(j / samples);
      const blocked =
        j > samples ||
        items.some((p) => {
          const r = p.id >= 12 ? 0.045 : diameters[p.id] * 0.43;
          return (p.x - x) ** 2 + (p.z - z) ** 2 < (r + 0.009) ** 2;
        });
      if (!blocked) {
        if (start < 0) start = j;
        continue;
      }
      if (start < 0) continue;
      const first = start,
        last = j - 1;
      start = -1;
      if (last - first < 5) continue;
      const ribbon = patch(Math.max(12, Math.ceil((last - first) * 0.43)), 10, (t, v) => {
        const round = TAU * v;
        const taper = Math.sin(Math.PI * t) ** 0.25;
        const bead = 0.016 * Math.exp(-(((t - 0.09) / 0.09) ** 2));
        const diameter = (0.024 + bead + 0.0045 * Math.sin(t * 15 + lane)) * taper;
        const [xx, zz] = path(THREE.MathUtils.lerp(first, last, t) / samples);
        const side = Math.cos(round) * diameter * 0.53;
        return [xx + side * sine, (1 + Math.sin(round)) * diameter * 0.4, zz + side * cosine];
      });
      parts.push(ribbon);
    }
  }
  if (parts.length) mesh(group, mergeGeometries(parts), drizzleChocolate);
  return group;
}

const recipes = [
  strawberry,
  blueberry,
  raspberry,
  banana,
  curl,
  chip,
  chocolatePiece,
  pearl,
  meringue,
  goldStar,
  truffle,
];
const prototypes = new Map();

function measure(group) {
  group.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  const coordinates = [];
  const point = new THREE.Vector3();
  function visit(points, transform) {
    for (let i = 0; i < points.count; i++) {
      point.fromBufferAttribute(points, i).applyMatrix4(transform);
      bounds.expandByPoint(point);
      coordinates.push(point.x, point.z);
    }
  }
  group.traverse((object) => {
    if (!object.isMesh) return;
    const points = object.geometry.attributes.position;
    if (object.isInstancedMesh) {
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, matrix);
        visit(points, matrix.premultiply(object.matrixWorld));
      }
    } else visit(points, object.matrixWorld);
  });
  const center = bounds.getCenter(new THREE.Vector3());
  let radius = 0;
  for (let i = 0; i < coordinates.length; i += 2) {
    radius = Math.max(radius, Math.hypot(coordinates[i] - center.x, coordinates[i + 1] - center.z));
  }
  return { center, bottom: bounds.min.y, radius };
}

export function ornament(id, variant = 0) {
  if (id === 11) return drizzle(0, 0.41);
  const make = recipes[id];
  if (!make) return new THREE.Group();
  const tone = Math.max(0, Math.floor(variant)) % 6 || 0;
  const key = id * 6 + tone;
  if (!prototypes.has(key)) {
    const object = new THREE.Group();
    make(object, tone);
    const { center, bottom, radius } = measure(object);
    const factor = diameters[id] / (2 * radius);
    object.position.set(-center.x * factor, -bottom * factor, -center.z * factor);
    object.scale.setScalar(factor);
    const root = new THREE.Group();
    root.add(object);
    root.traverse((node) => {
      if (node.isMesh) node.userData.pooled = true;
    });
    prototypes.set(key, root);
  }
  return prototypes.get(key).clone(true);
}
