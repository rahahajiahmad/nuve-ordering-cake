import * as THREE from 'three';

const recipes = [
  { sponge: 'vanilla', cream: 'vanilla', filling: [] },
  { sponge: 'vanilla', cream: 'vanilla', filling: ['banana'] },
  { sponge: 'vanilla', cream: 'vanilla', filling: ['banana', 'walnut'] },
  { sponge: 'vanilla', cream: 'berry', filling: ['berry'] },
  { sponge: 'cocoa', cream: 'cocoa', filling: [] },
  { sponge: 'cocoa', cream: 'vanilla', filling: ['banana'] },
];

const materials = new Map();
const cakes = new Map();

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function spongeTexture(chocolate) {
  const random = seededRandom(8167);
  return canvasTexture(1024, 256, (ctx, width, height) => {
    const color = chocolate ? [101, 52, 34] : [204, 147, 78];
    const pixels = ctx.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const broad = 9 * Math.sin(x * 0.032 + 0.9 * Math.cos(y * 0.025));
        const noise = broad + 22 * (random() - 0.5);
        pixels.data.set([color[0] + noise, color[1] + noise, color[2] + noise * 0.8, 255], i);
      }
    }
    ctx.putImageData(pixels, 0, 0);
    for (let i = 0; i < 2240; i++) {
      const x = random() * width;
      const y = random() * height;
      const radius = 0.45 + 15 * random() ** 5;
      const opacity = 0.27 + 0.46 * random();
      const squash = 0.45 + 0.6 * random();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(random() * Math.PI);
      ctx.scale(1, squash);
      const shade = ctx.createRadialGradient(-radius * 0.35, -radius * 0.35, 0, 0, 0, radius * 1.15);
      const dark = chocolate ? '37,14,10' : '111,56,22';
      const light = chocolate ? '185,110,69' : '255,223,157';
      shade.addColorStop(0, 'rgba(' + dark + ',' + opacity + ')');
      shade.addColorStop(0.64, 'rgba(' + dark + ',' + opacity * 0.8 + ')');
      shade.addColorStop(0.83, 'rgba(' + light + ',.56)');
      shade.addColorStop(1, 'rgba(' + light + ',0)');
      ctx.fillStyle = shade;
      ctx.beginPath();
      for (let point = 0; point < 11; point++) {
        const angle = (point * Math.PI * 2) / 11;
        const edge = radius * (1 + 0.3 * random());
        ctx.lineTo(Math.cos(angle) * edge, Math.sin(angle) * edge);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const crust = ctx.createLinearGradient(0, 0, 0, height);
    const dark = chocolate ? '#3c1b14' : '#a75625';
    const clear = dark + '00';
    crust.addColorStop(0, dark);
    crust.addColorStop(chocolate ? 0.085 : 0.12, clear);
    crust.addColorStop(chocolate ? 0.915 : 0.88, clear);
    crust.addColorStop(1, dark);
    ctx.fillStyle = crust;
    ctx.fillRect(0, 0, width, height);
  });
}

function creamTexture(kind) {
  const random = seededRandom(3411);
  return canvasTexture(512, 128, (ctx, width, height) => {
    const shades = {
      cocoa: ['#4f241b', '#a16c50', '#764330'],
      berry: ['#a84e54', '#ffd6c4', '#e7a69f'],
      vanilla: ['#c69665', '#fff4d8', '#f4dbad'],
    }[kind];
    const edge = ctx.createLinearGradient(0, 0, 0, height);
    edge.addColorStop(0, shades[0]);
    edge.addColorStop(0.12, shades[2]);
    edge.addColorStop(0.34, shades[1]);
    edge.addColorStop(0.78, shades[1]);
    edge.addColorStop(1, shades[2]);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 480; i++) {
      const x = random() * width;
      const y = random() * height;
      const dy = 1 + 2 * random();
      ctx.globalAlpha = 0.08 + 0.18 * random();
      ctx.fillStyle = i % 2 ? shades[0] : '#fff9eb';
      ctx.beginPath();
      ctx.ellipse(x, y, dy * (1 + 2 * random()), dy * 0.4, 0.25 * (random() - 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function cakeMaterial(kind) {
  if (!materials.has(kind)) {
    const isSponge = kind === 'vanilla' || kind === 'cocoa';
    const map = isSponge ? spongeTexture(kind === 'cocoa') : creamTexture(kind.split('-')[1]);
    materials.set(
      kind,
      new THREE.MeshStandardMaterial({
        map,
        roughness: isSponge ? 0.94 : 0.68,
        side: THREE.DoubleSide,
      }),
    );
  }
  return materials.get(kind);
}

function plainMaterial(kind, color, roughness) {
  if (!materials.has(kind)) {
    materials.set(kind, new THREE.MeshStandardMaterial({ color, roughness }));
  }
  return materials.get(kind);
}

const front = [-1.08, 0.41];
const crustStart = [1.0, 0.69];
const crustEnd = [0.73, -0.92];

function cutEdge(start, end, count) {
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = index / count;
    return [THREE.MathUtils.lerp(start[0], end[0], t), THREE.MathUtils.lerp(start[1], end[1], t)];
  });
}

const sides = [
  cutEdge(front, crustStart, 28),
  Array.from({ length: 28 }, (_, i) => {
    const t = i / 27;
    const x = (1 - t) ** 2 * crustStart[0] + 2 * t * (1 - t) * 1.53 + t * t * crustEnd[0];
    const z = THREE.MathUtils.lerp(crustStart[1], crustEnd[1], t);
    return [x, z];
  }),
  cutEdge(crustEnd, front, 22),
];

function cakeEdge(x, z, y) {
  const ripple = Math.sin(15 * x + 8 * y) * Math.cos(11 * z - 18 * y);
  return [
    x * (1 + 0.007 * ripple),
    y + 0.012 * Math.sin(9 * x + 17 * y) * Math.cos(12 * z) + 0.004 * Math.cos(31 * x + 23 * z),
    z * (1 + 0.015 * ripple),
  ];
}

function putLayer(slice, low, high, cutMaterial, outerMaterial, capMaterial) {
  for (const [side, edge] of sides.entries()) {
    const positions = [];
    const uv = [];
    const indices = [];
    for (const [i, [x, z]] of edge.entries()) {
      const bottom = cakeEdge(x, z, low);
      const top = cakeEdge(x, z, high);
      bottom[1] = Math.max(0, bottom[1]);
      positions.push(...bottom, ...top);
      const u = i / (edge.length - 1);
      uv.push(u, 0, u, 1);
      if (i === 0) continue;
      const b = 2 * i;
      indices.push(b - 2, b, b - 1, b - 1, b, b + 1);
    }
    const strip = new THREE.BufferGeometry();
    strip.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    strip.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    strip.setIndex(indices);
    strip.computeVertexNormals();
    slice.add(new THREE.Mesh(strip, side === 1 ? outerMaterial : cutMaterial));
  }
  if (!capMaterial) return;

  const outline = sides.flatMap((edge) => edge.slice(0, -1));
  const positions = [0.08, high, 0.04];
  const uv = [0.5, 0.5];
  const indices = [];
  for (const [index, [x, z]] of outline.entries()) {
    positions.push(...cakeEdge(x, z, high));
    uv.push((x + 1.2) / 2.5, (z + 1) / 1.85);
    indices.push(0, index + 1, ((index + 1) % outline.length) + 1);
  }
  const lid = new THREE.BufferGeometry();
  lid.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  lid.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  lid.setIndex(indices);
  lid.computeVertexNormals();
  slice.add(new THREE.Mesh(lid, capMaterial));
}

function fruitMaterial(kind) {
  if (materials.has(kind)) return materials.get(kind);
  const berry = kind === 'berry';
  const map = canvasTexture(192, 192, (ctx, width, height) => {
    const r = width / 2;
    const shade = ctx.createRadialGradient(r, r * 0.87, 6, r, r, r);
    shade.addColorStop(0, berry ? '#ffd5a1' : '#ab7940');
    shade.addColorStop(0.43, berry ? '#ff9b78' : '#ffe29e');
    shade.addColorStop(0.82, berry ? '#d73130' : '#f9d988');
    shade.addColorStop(1, berry ? '#8c2629' : '#a37b34');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
    const random = seededRandom(berry ? 417 : 9181);
    for (let i = 0; i < 105; i++) {
      const angle = random() * Math.PI * 2;
      const end = berry ? r * (0.35 + 0.61 * random()) : r * (0.16 + 0.68 * random());
      const start = berry ? end - (2 + 6 * random()) : end - (2 + 13 * random());
      ctx.beginPath();
      ctx.moveTo(r + Math.cos(angle) * start, r + Math.sin(angle) * start);
      ctx.lineTo(r + Math.cos(angle) * end, r + Math.sin(angle) * end);
      ctx.lineWidth = 0.65 + random() * 1.7;
      ctx.strokeStyle = berry ? '#ffd2a074' : '#f9fde17a';
      ctx.stroke();
    }
    if (!berry) {
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(r, r);
        ctx.quadraticCurveTo(
          r + 7 * Math.cos(angle + 0.4),
          r + 7 * Math.sin(angle + 0.4),
          r + 15 * Math.cos(angle),
          r + 15 * Math.sin(angle),
        );
        ctx.strokeStyle = '#754827ad';
        ctx.lineWidth = 2.1;
        ctx.stroke();
      }
    }
  });
  const material = new THREE.MeshStandardMaterial({ map, roughness: berry ? 0.33 : 0.54 });
  materials.set(kind, material);
  return material;
}

function fillingPiece(kind, seed) {
  const random = seededRandom(seed);
  if (kind === 'chocolate') {
    const shard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09),
      plainMaterial('chopped chocolate', '#401e16', 0.47));
    shard.scale.set(1, 0.76, 0.44);
    return shard;
  }
  if (kind === 'walnut') {
    const nut = new THREE.Group();
    const geometry = new THREE.IcosahedronGeometry(1, 1);
    const material = plainMaterial('walnut', '#965625', 0.83);
    const ridge = plainMaterial('walnut-ridge', '#ba7d43', 0.83);
    for (let i = 0; i < 7; i++) {
      const lobe = new THREE.Mesh(geometry, i % 3 ? material : ridge);
      lobe.position.set(((i % 4) - 1.5) * 0.027, (i < 4 ? 1 : -1) * 0.022, 0.012 + random() * 0.019);
      lobe.scale.set(0.03 + random() * 0.015, 0.021 + random() * 0.014, 0.014 + random() * 0.021);
      lobe.rotation.z = random() - 0.5;
      nut.add(lobe);
    }
    return nut;
  }
  const geometry = new THREE.SphereGeometry(1, 20, 12);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const angle = Math.atan2(y, x);
    const shape = 1 + 0.055 * Math.sin((kind === 'berry' ? 5 : 3) * angle);
    const taper = kind === 'berry' ? 0.84 + 0.22 * y : 1;
    position.setXYZ(i, x * shape * taper, y * shape, z);
    uv.setXY(i, 0.5 + x * 0.49, 0.5 + y * 0.49);
  }
  geometry.computeVertexNormals();
  const fruit = new THREE.Mesh(geometry, fruitMaterial(kind));
  fruit.scale.set(kind === 'berry' ? 0.173 : 0.137, kind === 'berry' ? 0.172 : 0.126, 0.043);
  return fruit;
}

function addFillings(slice, recipe) {
  const random = seededRandom(419);
  for (const [band, center] of [0.373, 0.817].entries()) {
    if (recipe.amounts) {
      addCustomFillingBand(slice, recipe.filling, center, band, random);
      continue;
    }
    const count = recipe.filling[0] === 'berry' ? (band ? 4 : 5) : 6;
    for (let i = 0; i < count && recipe.filling.length; i++) {
      const x = -0.82 + (1.53 / (count - 1)) * i + 0.049 * random() + (band ? 0.05 : 0);
      const t = (x - front[0]) / (crustStart[0] - front[0]);
      const z = THREE.MathUtils.lerp(front[1], crustStart[1], t);
      const kind = recipe.filling[(band + i) % recipe.filling.length];
      const piece = fillingPiece(kind, 981 + 2 * i);
      piece.scale.multiplyScalar((kind === 'walnut' ? 1.12 : 0.82) + 0.26 * random());
      piece.position.set(x, center + 0.033 * (random() - 0.5), z - 0.023);
      piece.rotation.set(0.14 * (random() - 0.5), 0.1 * (random() - 0.5), 0.7 * (random() - 0.5));
      slice.add(piece);
    }
  }
}

function addCustomFillingBand(slice, filling, center, band, random) {
  const scale = Math.min(1.06, 7.2 / filling.length);
  for (let i = 0; i < filling.length; i++) {
    const kind = filling[(i + band) % filling.length];
    const x = -0.82 + 1.65 * (i + 0.5) / filling.length + 0.045 * (random() - 0.5);
    const t = (x - front[0]) / (crustStart[0] - front[0]);
    const z = THREE.MathUtils.lerp(front[1], crustStart[1], t);
    const piece = fillingPiece(kind, 311 + i * 29);
    piece.scale.multiplyScalar((kind === 'walnut' ? 1.37 : 1) * scale * (0.94 + 0.16 * random()));
    piece.position.set(x, center + 0.058 * (random() - 0.5), z - 0.012);
    piece.rotation.set(0.1 * (random() - 0.5), 0.18 * (random() - 0.5), 0.7 * (random() - 0.5));
    slice.add(piece);
  }
}

function toppingSwirl(material) {
  const path = [];
  for (let step = 0; step <= 42; step++) {
    const t = step / 42;
    const radius = 0.128 * (1 - t) ** 0.85;
    const turn = t * Math.PI * 4.4;
    path.push(new THREE.Vector3(Math.cos(turn) * radius, 0.042 + 0.205 * t, Math.sin(turn) * radius));
  }
  const positions = [];
  const indices = [];
  const frames = new THREE.CatmullRomCurve3(path).computeFrenetFrames(42);
  for (let ring = 0; ring <= 42; ring++) {
    const center = path[ring];
    const normal = frames.normals[ring];
    const binormal = frames.binormals[ring];
    const radius = 0.075 * (1 - (ring / 42) ** 2) + 0.002;
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      const piping = radius * (1 + 0.12 * Math.cos(5 * angle));
      const vertex = center
        .clone()
        .addScaledVector(normal, piping * Math.cos(angle))
        .addScaledVector(binormal, piping * Math.sin(angle));
      positions.push(vertex.x, vertex.y, vertex.z);
      if (ring === 0) continue;
      const a = ring * 16 + i;
      const b = ring * 16 + ((i + 1) % 16);
      indices.push(a - 16, b, a, b, a - 16, b - 16);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function oval(group, position, scale, material) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  group.add(mesh);
  return mesh;
}

export function garnishBerry() {
  const berry = new THREE.Group();
  const profile = [
    [0, 0],
    [0.036, 0.02],
    [0.073, 0.06],
    [0.116, 0.12],
    [0.147, 0.185],
    [0.153, 0.238],
    [0.14, 0.285],
    [0.109, 0.312],
    [0.066, 0.323],
    [0, 0.32],
  ];
  const outside = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    36,
  );
  berry.add(new THREE.Mesh(outside, plainMaterial('berry-skin', '#c52126', 0.27)));

  const seeds = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 6),
    plainMaterial('berry-seeds', '#e5a34d', 0.56),
    60,
  );
  const position = new THREE.Object3D();
  for (let i = 0; i < seeds.count; i++) {
    const section = Math.floor(i / 10) + 2;
    const [lowR, lowY] = profile[section];
    const [highR, highY] = profile[section + 1];
    const angle = i * 2.39996;
    const radius = (lowR + highR) * 0.5;
    position.position.set(Math.cos(angle) * radius, (lowY + highY) * 0.5, Math.sin(angle) * radius);
    position.rotation.set(0, -angle, 0);
    position.scale.set(0.0035, 0.009, 0.004);
    position.updateMatrix();
    seeds.setMatrixAt(i, position.matrix);
  }
  berry.add(seeds);
  const green = plainMaterial('berry-leaves', '#496928', 0.68);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    const leaf = oval(
      berry,
      [0.084 * Math.cos(a), 0.317, 0.084 * Math.sin(a)],
      [0.112, 0.012, 0.027],
      green,
    );
    leaf.rotation.set(0.11, -a, -0.13);
  }
  oval(berry, [0, 0.35, 0], [0.012, 0.047, 0.012], green);
  berry.rotation.set(0.29, -0.17, -0.13);
  return berry;
}

function chocolateCurl(length, thickness, turns, color) {
  const positions = [];
  const triangles = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const angle = turns * t * Math.PI * 2;
    const radius = 0.095 - 0.055 * t;
    for (let edge = 0; edge < 2; edge++) {
      positions.push(
        t * length + edge * thickness * (0.62 + 0.35 * Math.sin(8 * t + edge)),
        0.11 + Math.sin(angle) * radius,
        Math.cos(angle) * radius,
      );
    }
    if (i > 0) triangles.push(2 * i - 2, 2 * i, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i - 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness: 0.36, side: THREE.DoubleSide }),
  );
}

function vanillaBloom(group) {
  const petals = plainMaterial('vanilla-petals', '#fbecb6', 0.68);
  const core = plainMaterial('vanilla-core', '#dca343', 0.62);
  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    const petal = oval(
      group,
      [0.2 + 0.093 * Math.cos(angle), 0.096, 0.15 + 0.093 * Math.sin(angle)],
      [0.118, 0.027, 0.063],
      petals,
    );
    petal.rotation.set(0.18, -angle, 0.18);
  }
  oval(group, [0.2, 0.12, 0.15], [0.057, 0.036, 0.054], core);
  const wood = plainMaterial('vanilla-pod', '#462219', 0.59);
  for (const sign of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.37, 0.028, 0.05 * sign),
      new THREE.Vector3(-0.12, 0.055, -0.021 * sign),
      new THREE.Vector3(0.11, 0.035, -0.1 * sign),
      new THREE.Vector3(0.29, 0.041, -0.17 * sign),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.017, 8, false), wood));
  }
}

function addGarnish(slice, recipe, icing) {
  const garnish = new THREE.Group();
  garnish.position.set(0.42, 1.247, -0.038);
  slice.add(garnish);
  const swirl = toppingSwirl(icing);
  swirl.position.set(0.27, -0.016, -0.25);
  swirl.scale.setScalar(1.19);
  garnish.add(swirl);
  const filling = recipe.filling[0];
  if (!filling && recipe.sponge === 'vanilla') vanillaBloom(garnish);
  if (filling === 'berry') {
    const berry = garnishBerry();
    berry.position.set(0.015, -0.018, 0.12);
    berry.scale.setScalar(1.33);
    garnish.add(berry);
    const half = fillingPiece('berry', 417);
    half.position.set(-0.27, 0.081, 0.21);
    half.rotation.set(-1.08, -0.24, -0.27);
    garnish.add(half);
  }
  if (filling === 'banana') {
    for (let i = 0; i < 3; i++) {
      const piece = fillingPiece('banana', 81 + i);
      piece.rotation.set(-0.75 - 0.15 * i, -0.22 + 0.13 * i, -0.44 + 0.42 * i);
      piece.scale.multiplyScalar(1.27);
      piece.position.set(-0.24 + 0.155 * i, 0.089 + 0.038 * i, 0.23 - 0.114 * i);
      garnish.add(piece);
    }
    if (recipe.filling.includes('walnut')) {
      for (let i = 0; i < 2; i++) {
        const walnut = fillingPiece('walnut', 218 + i);
        walnut.scale.setScalar(1.72);
        walnut.position.set(0.13 + 0.155 * i, 0.066, 0.24 - 0.04 * i);
        walnut.rotation.set(-1.12, 0.11, -0.15 + 0.75 * i);
        garnish.add(walnut);
      }
    }
  }
  if (recipe.sponge === 'cocoa') {
    for (let i = 0; i < 3; i++) {
      const curl = chocolateCurl(0.26 + 0.023 * i, 0.103, 1.7 + 0.29 * i, i % 2 ? '#7a402e' : '#4f231c');
      curl.position.set(-0.16 + 0.13 * i, 0.028 + 0.022 * i, 0.01 - 0.107 * i);
      curl.rotation.set(-0.07, -0.35 + 0.55 * i, 0.09 + 0.14 * i);
      garnish.add(curl);
    }
  }
}

function addCustomGarnish(slice, recipe) {
  const { berry: berries, banana: bananas, walnut: walnuts, chocolate } = recipe.amounts;
  const garnish = new THREE.Group();
  garnish.position.y = 1.241;
  slice.add(garnish);

  for (let i = 0; i < bananas; i++) {
    const piece = fillingPiece('banana', i);
    piece.scale.multiplyScalar(0.84);
    piece.position.set(-0.59 + 0.119 * i, 0.063 + 0.017 * i, 0.34 - 0.05 * i);
    piece.rotation.set(-1.06 + 0.1 * i, -0.4, -0.24 + 0.2 * i);
    garnish.add(piece);
  }
  for (let i = 0; i < berries; i++) {
    const berry = i === 0 ? garnishBerry() : fillingPiece('berry', i);
    berry.scale.multiplyScalar(i === 0 ? 0.94 : 0.71);
    berry.position.set(-0.05 + 0.204 * i, i === 0 ? -0.008 : 0.061, 0.17 - 0.108 * i);
    if (i > 0) berry.rotation.set(-1.03, 0.12, 0.28);
    garnish.add(berry);
  }
  for (let i = 0; i < walnuts; i++) {
    const nut = fillingPiece('walnut', i * 11);
    nut.scale.multiplyScalar(1.28);
    nut.position.set(0.45 + 0.18 * i, 0.042, 0.44 - 0.059 * i);
    nut.rotation.set(-1.18, 0.05, -0.38 + 0.43 * i);
    garnish.add(nut);
  }
  for (let i = 0; i < chocolate; i++) {
    const curl = chocolateCurl(0.15 + 0.03 * i, 0.078, 1.35 + 0.23 * i, i % 2 ? '#753e2e' : '#4c251b');
    curl.position.set(0.46 + 0.149 * i, 0.012, -0.19 - 0.117 * i);
    curl.rotation.set(0.03, -0.26 + 0.36 * i, 0.04 + 0.16 * i);
    garnish.add(curl);
  }
}

function buildSlice(recipe) {
  const chocolate = recipe.sponge === 'cocoa';
  const slice = new THREE.Group();
  const sponge = cakeMaterial(recipe.sponge);
  const cream = cakeMaterial('cream-' + recipe.cream);
  const icing = plainMaterial(
    chocolate ? 'ganache' : 'buttercream',
    chocolate ? '#76452e' : '#eddbb8',
    chocolate ? 0.39 : 0.57,
  );
  for (const [low, high] of [
    [0.008, 0.248],
    [0.448, 0.703],
    [0.903, 1.165],
  ]) {
    putLayer(slice, low, high, sponge, icing);
  }
  for (const [low, high] of [
    [0.248, 0.448],
    [0.703, 0.903],
  ]) {
    putLayer(slice, low, high, cream, icing);
  }
  putLayer(slice, 1.165, 1.24, cream, icing, icing);
  addFillings(slice, recipe);
  if (recipe.amounts && recipe.filling.length) addCustomGarnish(slice, recipe);
  else addGarnish(slice, recipe, icing);
  // Fine crumbs caught along the outer arc of buttercream.
  const random = seededRandom(91);
  const crumbs = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    plainMaterial(
      chocolate ? 'cocoa crumbs' : 'toasted crumbs',
      chocolate ? '#3e1e14' : '#c58643',
      0.85,
    ),
    180,
  );
  const crumb = new THREE.Object3D();
  for (let i = 0; i < crumbs.count; i++) {
    const [x, z] = sides[1][1 + Math.floor(random() * 26)];
    const r = 0.004 + random() ** 3 * 0.019;
    crumb.position.set(x - 0.02 - random() ** 2 * 0.14, 1.243, z);
    crumb.scale.set(r, r * 0.7, r * 1.4);
    crumb.rotation.set(random() * 3, random() * 3, random() * 3);
    crumb.updateMatrix();
    crumbs.setMatrixAt(i, crumb.matrix);
  }
  slice.add(crumbs);
  slice.rotation.y = -0.15;
  return slice;
}

export function createSlice(index = 0) {
  if (!recipes[index]) index = 0;
  if (!cakes.has(index)) cakes.set(index, buildSlice(recipes[index]));
  return cakes.get(index).clone();
}

export function customSlice(base = 0, ingredients = {}) {
  const baseRecipe = recipes[base === 1 ? 4 : 0];
  const amounts = Object.fromEntries(['banana', 'walnut', 'berry', 'chocolate'].map(kind =>
    [kind, Math.min(3, Math.max(0, Math.floor(Number(ingredients[kind]) || 0)))],
  ));
  const filling = [];
  for (let serving = 0; serving < 3; serving++) {
    for (const [kind, amount] of Object.entries(amounts)) {
      if (amount > serving) filling.push(kind);
    }
  }
  return buildSlice({ ...baseRecipe, filling, amounts });
}
