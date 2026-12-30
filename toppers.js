import { garnishBerry } from './slices.js';
import * as THREE from 'three';

const { PI } = Math;
const TAU = 2 * PI;
const surface = (color, roughness = 0.65) =>
  new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide });

const ivory = surface('#fff0d1');
const wax = ['#d43b51', '#f3ad32', '#8751a3'].map((color) => surface(color, 0.44));
const pink = new THREE.MeshPhysicalMaterial({
  color: '#ac2047',
  roughness: 0.39,
  clearcoat: 0.22,
  sheen: 0.35,
  sheenColor: '#ed7491',
  side: THREE.DoubleSide,
});
const crease = surface('#771533', 0.56);
const darkChocolate = surface('#472017', 0.48);
const chocolate = surface('#743b25', 0.54);
const gold = surface('#cb9649', 0.67);
const foliage = surface('#8f9c60');
const florets = ['#e05579', '#fff0c6', '#a568ba'].map((color) => surface(color, 0.71));
const innerFlorets = ['#bc2856', '#efbf63', '#88459e'].map((color) => surface(color, 0.73));
const wick = surface('#402622');
const flame = new THREE.MeshBasicMaterial({ color: '#ffbd56' });
const flameCore = new THREE.MeshBasicMaterial({ color: '#fff1b4' });
flame.userData.flame = true;
flameCore.userData.flame = true;
const ball = new THREE.SphereGeometry(1, 18, 12);

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function ellipsoid(parent, material, position, size) {
  const object = mesh(parent, ball, material, ...position);
  object.scale.set(...size);
  return object;
}

function curvedSurface(columns, rows, point) {
  const positions = [];
  const indices = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      positions.push(...point(column / columns, row / rows));
      if (row && column) {
        const corner = row * (columns + 1) + column;
        indices.push(
          corner - columns - 2,
          corner - columns - 1,
          corner,
          corner - columns - 2,
          corner,
          corner - 1,
        );
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function tube(parent, points, radius, material) {
  const path = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  return mesh(parent, new THREE.TubeGeometry(path, points.length * 2, radius, 6, false), material);
}

function layout(amount, distance, size) {
  if (amount === 1) return [[0, 0, size]];
  if (amount === 2)
    return [
      [-distance * 0.77, -0.035, size],
      [distance * 0.77, 0.055, size * 0.94],
    ];
  const center = amount >= 5 ? 1 : 0;
  return Array.from({ length: amount }, (_, index) => {
    if (index === 0 && center) return [0, -0.08, size];
    const angle = ((index - center) * TAU) / (amount - center) + PI / 2;
    const ring = distance * (amount >= 5 ? 1 : 0.81);
    return [
      Math.cos(angle) * ring,
      Math.sin(angle) * ring * 0.83,
      size * (0.91 + 0.09 * Math.sin(index * 1.47)),
    ];
  });
}

function addCandles(group, amount, variant) {
  const candleBody = new THREE.CylinderGeometry(0.043, 0.051, 1, 16, 1);
  const wickGeometry = new THREE.CylinderGeometry(0.0045, 0.006, 0.035, 6);
  const flameGeometry = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.015, 0.009],
      [0.023, 0.028],
      [0.019, 0.055],
      [0.012, 0.077],
      [0.004, 0.096],
      [0, 0.108],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    16,
  );
  const placements = layout(amount, 0.48, 1.04);
  for (const [index, [x, z, height]] of placements.entries()) {
    const candle = new THREE.Group();
    candle.position.set(x, 0, z);
    candle.rotation.z = 0.045 * Math.cos(index * 2.4);
    group.add(candle);
    mesh(candle, candleBody, wax[(index + variant) % wax.length], 0, height / 2, 0).scale.y = height;
    const spiral = [];
    for (let i = 0; i <= 64; i++) {
      const t = i / 64;
      const angle = 4.6 * TAU * t + index;
      const radius = THREE.MathUtils.lerp(0.051, 0.043, t);
      spiral.push([radius * Math.cos(angle), height * (0.02 + 0.95 * t), radius * Math.sin(angle)]);
    }
    tube(candle, spiral, 0.008, ivory);
    mesh(candle, wickGeometry, wick, 0, height + 0.013, 0);
    mesh(candle, flameGeometry, flame, 0, height + 0.023, 0).rotation.z = 0.08 * Math.sin(index * 1.8);
    ellipsoid(candle, flameCore, [0, height + 0.052, 0.017], [0.01, 0.025, 0.006]);
  }
}

function addBow(group) {
  group.rotation.y = -0.13;
  for (const side of [-1, 1]) {
    const loop = curvedSurface(38, 16, (u, v) => {
      const angle = TAU * u + PI;
      const section = TAU * v;
      const spread = 0.5 + 0.5 * Math.cos(angle);
      const rim = (0.011 + 0.02 * spread) * Math.cos(section);
      const fold = Math.sin(section) * (0.041 + spread * 0.057);
      return [
        side * (0.243 + (0.214 + rim) * Math.cos(angle)),
        0.148 + 0.103 * spread + Math.sin(angle) * (0.074 + 0.065 * spread + rim),
        fold - 0.037 * spread + 0.021 * Math.sin(angle),
      ];
    });
    mesh(group, loop, pink);
    const tail = curvedSurface(20, 10, (u, v) => {
      const edge = v * 2 - 1;
      const scallop = 0.065 * (1 - Math.abs(edge)) * u ** 6;
      return [
        side * (0.032 + 0.32 * u + edge * (0.028 + 0.065 * u) - scallop),
        0.008 + 0.118 * (1 - u) ** 2 + 0.026 * Math.sin(PI * u) * Math.cos(PI * edge),
        0.055 + 0.3 * u - edge * (0.026 + 0.07 * u) - scallop,
      ];
    });
    mesh(group, tail, pink);
  }
  ellipsoid(group, crease, [0, 0.105, 0], [0.105, 0.104, 0.098]);
  ellipsoid(group, pink, [0.001, 0.15, 0.038], [0.082, 0.082, 0.077]);
}

function addBows(group, amount) {
  for (const [index, [x, z, size]] of layout(amount, 0.41, amount === 1 ? 1.3 : 0.73).entries()) {
    const bow = new THREE.Group();
    bow.position.set(x, 0, z);
    bow.scale.setScalar(size);
    addBow(bow);
    bow.rotation.y += 0.32 * Math.sin(index * 2.4);
    group.add(bow);
  }
}

function starShape() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = PI / 2 + (i * PI) / 5;
    const radius = i % 2 ? 0.115 : 0.246;
    const point = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    if (i === 0) shape.moveTo(...point);
    else shape.lineTo(...point);
  }
  shape.closePath();
  return shape;
}

const lacqueredGold = new THREE.MeshPhysicalMaterial({
  color: '#f0b850',
  metalness: 0.72,
  roughness: 0.28,
  clearcoat: 0.35,
});
const paleGold = new THREE.MeshStandardMaterial({
  color: '#ffd17a',
  metalness: 0.61,
  roughness: 0.32,
});
const sugarPetal = curvedSurface(16, 20, (u, v) => {
  const edge = u * 2 - 1;
  const width = Math.sin(PI * v) ** 0.76;
  const curl = v ** 2.6 * (0.53 + 0.44 * edge ** 2);
  const wave = 0.12 * Math.cos(4.8 * edge + 8 * v) * v ** 3;
  return [width * edge, curl + wave + 0.23 * edge ** 2 * width, 2 * v - 1];
});

function addStars(group, amount) {
  const shape = starShape();
  const star = new THREE.ExtrudeGeometry(shape, {
    depth: 0.023,
    bevelThickness: 0.013,
    bevelSize: 0.011,
    bevelSegments: 3,
    steps: 1,
  });
  const line = shape.getPoints().map(({ x, y }) => [x * 0.84, y * 0.84, 0.031]);
  for (const [index, [x, z, size]] of layout(amount, 0.42, amount <= 3 ? 1.35 : 0.99).entries()) {
    const height = 0.53 + 0.15 * (0.5 + 0.5 * Math.sin(2.6 * index + 0.9));
    const tilt = 0.1 * Math.sin(2.05 * index + 0.4);
    tube(
      group,
      [
        [x, 0, z],
        [x + tilt * 0.48, height * 0.41, z],
        [x + tilt, height - 0.102 * size, z],
      ],
      0.0105,
      paleGold,
    );
    const piece = mesh(group, star, lacqueredGold, x + tilt, height, z);
    piece.rotation.set(-0.1, -0.25 * Math.sin(index * 2 + 0.7), -0.17 + 0.32 * Math.sin(index * 2.4));
    piece.scale.setScalar(size);
    tube(piece, line, 0.0031, paleGold);
    for (let i = 0; i < 8; i++) {
      const dustX = Math.sin(i * 24.5) * 0.077;
      const dustY = Math.sin(i * 17.3) * 0.086;
      ellipsoid(piece, paleGold, [dustX, dustY, 0.025], [0.006, 0.004, 0.002]);
    }
  }
}

function addFlowers(group, amount) {
  for (const [index, [x, z, size]] of layout(amount, 0.44, amount === 1 ? 2.03 : 1.46).entries()) {
    const color = index % florets.length;
    const tilt = 0.34 * Math.sin(index * 1.8);
    const blossom = new THREE.Group();
    const lifted = index === 0;
    blossom.position.set(x, (lifted ? 0.11 : 0.065) * size, z);
    blossom.rotation.set(0.3, index * 1.11, tilt);
    blossom.scale.setScalar(size);
    group.add(blossom);
    const calyxHeight = (lifted ? 0.074 : 0.048) * size;
    ellipsoid(group, foliage, [x, calyxHeight, z], [0.071 * size, calyxHeight, 0.067 * size]);
    for (let ring = 0; ring < 3; ring++) {
      const count = 7 - ring;
      for (let i = 0; i < count; i++) {
        const angle = (TAU * i) / count + ring * 0.52;
        const variation = 1 + Math.sin(i * 7.6 + index * 2.9) * 0.11;
        const distance = 0.101 - ring * 0.033;
        const petal = mesh(
          blossom,
          sugarPetal,
          ring === 2 ? innerFlorets[color] : florets[color],
          Math.sin(angle) * distance,
          0.018 + ring * 0.027,
          Math.cos(angle) * distance,
        );
        petal.scale.set(0.065 - ring * 0.014, 0.057, (0.099 - ring * 0.024) * variation);
        petal.rotation.set(-0.22 - ring * 0.34, angle, 0.06 * Math.sin(i * 4.7), 'YXZ');
      }
    }
    ellipsoid(blossom, gold, [0, 0.089, 0], [0.029, 0.021, 0.028]);
    for (let i = 0; i < 8; i++) {
      const angle = (i * TAU) / 8;
      ellipsoid(
        blossom,
        ivory,
        [Math.sin(angle) * 0.025, 0.102, Math.cos(angle) * 0.025],
        [0.006, 0.009, 0.006],
      );
    }
    const leaf = ellipsoid(
      group,
      foliage,
      [x + size * 0.066, 0.037 * size, z + size * 0.08],
      [0.054 * size, 0.019 * size, 0.133 * size],
    );
    leaf.rotation.set(-0.16, 0.6, 0.04);
  }
}

const shellColors = ['#d85986', '#91a94f', '#9c71bb', '#c58953', '#eabd61'].map(
  (color) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.74,
      vertexColors: true,
      side: THREE.DoubleSide,
    }),
);
const jamColors = ['#a52758', '#a78342', '#63316d', '#9a4b2d', '#b67424'].map((color) =>
  surface(color, 0.4),
);

const shell = curvedSurface(120, 22, (u, v) => {
  const angle = TAU * u;
  const cap = Math.cos((v * PI) / 2) ** 0.6;
  const texture = Math.sin(angle * 47 + v * 138) + 0.43 * Math.sin(angle * 21 - v * 177);
  const rim = (1 - v) ** 10 * 0.008 * texture;
  const radius = 0.2 * cap + rim;
  return [
    radius * Math.cos(angle),
    0.078 * v ** 0.63 + (1 - v) ** 9 * Math.sin(angle * 39) * 0.006,
    radius * Math.sin(angle),
  ];
});
const shellShades = [];
for (let row = 0; row <= 22; row++) {
  const porousEdge = (1 - row / 22) ** 11;
  for (let column = 0; column <= 120; column++) {
    const pore = 0.5 + 0.5 * Math.sin(column * 11.7 + row * 2.88);
    const shade = 1 - porousEdge * (0.13 + 0.29 * pore ** 3);
    shellShades.push(shade, shade, shade);
  }
}
shell.setAttribute('color', new THREE.Float32BufferAttribute(shellShades, 3));
const jam = new THREE.LatheGeometry(
  [
    [0, -0.023],
    [0.169, -0.023],
    [0.186, -0.016],
    [0.191, -0.004],
    [0.188, 0.01],
    [0.18, 0.021],
    [0, 0.022],
  ].map(([x, y]) => new THREE.Vector2(x, y)),
  48,
);

function addMacarons(group, amount, variant) {
  for (const [index, [x, z, size]] of layout(amount, 0.44, amount <= 2 ? 1.56 : 1.05).entries()) {
    const cookie = new THREE.Group();
    const tilt = 0.24 + 0.24 * Math.sin((index + variant) * 1.66);
    cookie.position.set(x, 0.2 * size * Math.sin(tilt), z);
    cookie.scale.setScalar(size);
    cookie.rotation.set(tilt, 0.26 + Math.sin(index * 2.4) * 0.49, -0.23, 'YXZ');
    group.add(cookie);
    const flavor = (index + variant) % shellColors.length;
    mesh(cookie, shell, shellColors[flavor], 0, -0.019).rotation.z = PI;
    mesh(cookie, jam, jamColors[flavor]);
    mesh(cookie, shell, shellColors[flavor], 0, 0.021);
  }
}

const toast = surface('#cb8a49', 0.73);
const cookieInterior = surface('#946030', 0.83);
const whiteStripe = surface('#f6e2b6', 0.49);
const waferCookie = new THREE.LatheGeometry(
  [
    [0, 0],
    [0.064, 0],
    [0.074, 0.016],
    [0.069, 0.345],
    [0.073, 0.634],
    [0.067, 0.675],
    [0.045, 0.682],
    [0.041, 0.669],
    [0.042, 0.6],
    [0, 0.595],
  ].map(([x, y]) => new THREE.Vector2(x, y)),
  28,
);
const cigarCoat = curvedSurface(44, 32, (u, v) => {
  const angle = TAU * u;
  const edge = 0.016 * Math.sin(angle * 5) + 0.006 * Math.sin(angle * 11);
  const radius = 0.075 + Math.sin(angle * 7 + 4 * v) * 0.0016;
  return [radius * Math.cos(angle), v * (0.53 + edge), radius * Math.sin(angle)];
});
const stripedPath = Array.from({ length: 49 }, (_, index) => {
  const t = index / 48;
  const angle = t * TAU * 5.6;
  return [0.076 * Math.cos(angle), 0.026 + 0.476 * t, 0.076 * Math.sin(angle)];
});

function addCigarSticks(group, amount) {
  for (const [index, [x, z, size]] of layout(amount, 0.41, amount <= 3 ? 1.28 : 1.15).entries()) {
    const stick = new THREE.Group();
    stick.scale.setScalar(size);
    stick.rotation.set(-0.22, index * 0.43, Math.sin(index * 2.6 + 0.35) * 0.49, 'YXZ');
    stick.position.set(x, size * 0.065 * Math.sin(Math.hypot(stick.rotation.x, stick.rotation.z)), z);
    group.add(stick);
    mesh(stick, waferCookie, toast);
    mesh(stick, new THREE.CircleGeometry(0.041, 20), cookieInterior, 0, 0.602).rotation.x = -PI / 2;
    mesh(stick, cigarCoat, index % 3 ? chocolate : darkChocolate);
    tube(stick, stripedPath, 0.0061, whiteStripe);
    for (let j = 0; j < 10; j++) {
      const angle = j * 2.4;
      ellipsoid(
        stick,
        cookieInterior,
        [0.07 * Math.cos(angle), 0.552 + (0.103 * (j % 5)) / 5, 0.07 * Math.sin(angle)],
        [0.006, 0.004, 0.005],
      );
    }
  }
}

function addMeringues(group, amount) {
  const colors = ['#fff1db', '#ebbf93', '#ed7199', '#f4ce93'].map((color) => surface(color, 0.79));
  const positions = layout(amount, 0.46, amount === 1 ? 2.05 : 1.55);
  const meringue = curvedSurface(60, 25, (u, t) => {
    const angle = TAU * u;
    const flutes = Math.cos(9 * angle + t * 4.4);
    const base = 0.153 * Math.min(1, 0.69 + t * 3.9) * (1 - t) ** 0.8;
    const radius = base * (1 + 0.145 * flutes + 0.015 * Math.cos(3 * angle));
    return [radius * Math.cos(angle) + 0.042 * t ** 4, t * 0.286, radius * Math.sin(angle)];
  });
  for (const [index, [x, z, size]] of positions.entries()) {
    const kiss = mesh(group, meringue, colors[index % colors.length], x, 0, z);
    kiss.rotation.y = index * 2.1;
    kiss.scale.setScalar(size);
  }
}

const strawberrySkin = surface('#c5273f', 0.4);
const strawberrySeed = surface('#e9ba67', 0.61);
const strawberryFlesh = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.48,
  side: THREE.DoubleSide,
});
const mint = surface('#447c3a', 0.51);
const mintVein = surface('#76a454', 0.64);
const berryHeight = 0.45;
const berryRadius = (t) => 0.196 * Math.sin(PI * t) ** 0.57 * (0.47 + 0.93 * t);
const strawberryShell = curvedSurface(32, 28, (u, v) => {
  const angle = PI * u;
  const radius = berryRadius(v) * (1 + 0.042 * Math.sin(angle * 6 + v * 6));
  return [Math.cos(angle) * radius, v * berryHeight, -Math.sin(angle) * radius];
});
const strawberrySlice = curvedSurface(20, 28, (u, v) => [
  (u * 2 - 1) * berryRadius(v),
  v * berryHeight,
  0.002,
]);
const fleshColors = [];
for (let row = 0; row <= 28; row++) {
  for (let column = 0; column <= 20; column++) {
    const t = row / 28;
    const x = Math.abs(column / 10 - 1);
    const pulp = new THREE.Color('#ff8e8b').lerp(new THREE.Color('#bb3451'), x ** 2.7);
    const core = (1 - Math.min(1, x / (0.08 + 0.21 * t))) * Math.sin(PI * t) ** 0.64;
    pulp.lerp(new THREE.Color('#fff0c4'), core);
    fleshColors.push(...pulp.toArray());
  }
}
strawberrySlice.setAttribute('color', new THREE.Float32BufferAttribute(fleshColors, 3));

const mintLeaf = curvedSurface(10, 12, (u, v) => {
  const edge = u * 2 - 1;
  const serration = 0.86 + 0.14 * Math.cos(v * TAU * 5);
  return [
    edge * 0.057 * Math.sin(PI * v) ** 0.8 * serration,
    0.029 * Math.sin(PI * v) * (1 - edge * edge) + 0.028 * v,
    -0.2 * v,
  ];
});
const mintStem = new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.042, -0.1),
    new THREE.Vector3(0, 0.028, -0.2),
  ]),
  12,
  0.0026,
  5,
  false,
);

function addStrawberries(group, amount) {
  for (const [index, [x, z, size]] of layout(amount, 0.45, amount <= 3 ? 1.45 : 1.2).entries()) {
    const fruit = new THREE.Group();
    fruit.position.set(x, 0, z);
    fruit.rotation.set(-0.5, Math.sin(index * 2.4) * 0.73, Math.sin(index * 1.63) * 0.35, 'YXZ');
    fruit.scale.setScalar(size);
    group.add(fruit);
    if (index % 3 !== 1) {
      const berry = garnishBerry();
      berry.scale.setScalar(1.23);
      berry.position.y = -0.018;
      fruit.rotation.x = -0.18;
      fruit.add(berry);
    } else {
      mesh(fruit, strawberryShell, strawberrySkin);
      mesh(fruit, strawberrySlice, strawberryFlesh);
      for (let row = 0; row < 7; row++) {
        const t = 0.12 + row * 0.125;
        const count = row >= 2 && row <= 5 ? 8 : 5;
        for (let seed = 0; seed < count; seed++) {
          const angle = (PI * (seed + (row % 2 ? 0.3 : 0.7))) / count;
          const radius = berryRadius(t) * (1 + 0.042 * Math.sin(angle * 6 + t * 6));
          const fleck = ellipsoid(
            fruit,
            strawberrySeed,
            [Math.cos(angle) * radius, t * berryHeight, -Math.sin(angle) * radius],
            [0.0064, 0.01, 0.003],
          );
          fleck.rotation.y = angle - PI / 2;
        }
      }
    }
    if (index < 3) {
      for (const angle of [-0.72, 0.83]) {
        const leaf = new THREE.Group();
        leaf.position.set(x, 0.033, z + 0.015);
        leaf.scale.setScalar(1.65);
        leaf.rotation.y = angle + index * 0.77 + Math.PI;
        group.add(leaf);
        mesh(leaf, mintLeaf, mint);
        mesh(leaf, mintStem, mintVein);
      }
    }
  }
}

const toppers = [
  null,
  addCandles,
  addBows,
  addStars,
  addFlowers,
  addMacarons,
  addCigarSticks,
  addMeringues,
  addStrawberries,
];
export const topperDefaults = [0, 3, 1, 3, 5, 2, 5, 6, 3];

function batchDecorativeDetails(group) {
  const byMaterial = new Map();
  group.updateMatrixWorld(true);
  group.traverse((object) => {
    if (object.geometry === ball || object.geometry === sugarPetal) {
      const objects = byMaterial.get(object.material) ?? [];
      objects.push(object);
      byMaterial.set(object.material, objects);
    }
  });
  const inverse = group.matrixWorld.clone().invert();
  const transform = new THREE.Matrix4();
  for (const [material, objects] of byMaterial) {
    if (objects.length < 2) continue;
    const batch = new THREE.InstancedMesh(objects[0].geometry, material, objects.length);
    objects.forEach((object, index) => {
      batch.setMatrixAt(index, transform.multiplyMatrices(inverse, object.matrixWorld));
      object.removeFromParent();
    });
    group.add(batch);
  }
}

export function createTopper(index, radius, amount = topperDefaults[index], variant = 0) {
  const group = new THREE.Group();
  const count = Number.isFinite(amount) ? Math.max(1, Math.round(amount)) : 1;
  const hue = Math.max(0, Math.round(variant)) || 0;
  toppers[index]?.(group, count, hue);
  if (group.children.length > 0 && count === 1) {
    const bounds = new THREE.Box3().setFromObject(group, true);
    const center = bounds.getCenter(new THREE.Vector3());
    const offset = new THREE.Vector3(-center.x, -bounds.min.y, -center.z);
    for (const child of group.children) child.position.add(offset);
  }
  group.scale.setScalar(radius);
  batchDecorativeDetails(group);
  return group;
}
