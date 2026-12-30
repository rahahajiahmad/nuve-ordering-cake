import * as THREE from 'three';

const TAU = 2 * Math.PI;

function randomSequence(initial) {
  let seed = initial;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

export function drip(edge, height, color = '#ed7396') {
  const group = new THREE.Group();
  const random = randomSequence(32641 + Math.round(edge.length * 100));
  const count = Math.max(8, Math.round(edge.length / 0.61));
  const segments = 288;
  const drips = Array.from({ length: count }, (_, index) => ({
    center: (index + 0.13 + 0.56 * random()) / count,
    width: 0.16 + 0.12 * random(),
    depth: 0.12 + 0.39 * random() ** 1.5,
  }));
  const rows = [
    [0.083, 0.05, 0],
    [0.045, 0.049, 0],
    [0.01, 0.038, 0],
    [-0.018, 0.012, 0],
    [-0.028, -0.015, 0.045],
    [-0.031, -0.026, 0.16],
    [-0.031, -0.029, 0.44],
    [-0.03, -0.03, 0.72],
    [-0.027, -0.03, 0.9],
    [-0.019, -0.029, 0.97],
    [-0.006, -0.027, 1],
    [0.007, -0.023, 0.994],
  ];
  const points = [];
  const vertices = [];
  const indices = [];
  const bottomAt = Array.from({ length: segments }, (_, column) => {
    const t = column / segments;
    const shoulder = 0.072 + 0.017 * Math.cos(TAU * t * 7) + 0.012 * Math.sin(TAU * t * 11);
    let hanging = 0;
    for (const { center, width, depth } of drips) {
      const delta = Math.abs(t - center);
      const side = (Math.min(delta, 1 - delta) * count) / width;
      if (side < 1) {
        const stem = 1 / (1 + (side / 0.52) ** 9);
        const tip = Math.sqrt(Math.max(0, 1 - (side / 0.63) ** 2));
        hanging = Math.max(hanging, depth * (0.72 * stem + 0.19 * tip + 0.09 * (1 - side)));
      }
    }
    return shoulder + height * hanging;
  });
  for (let row = 0; row < rows.length; row++) {
    const [inset, rise, travel] = rows[row];
    for (let column = 0; column < segments; column++) {
      const t = column / segments;
      const ripple = Math.sin(TAU * (13 * t + travel * 0.18)) * 0.0021;
      const pos = edge.point(t, inset + ripple);
      vertices.push(pos.x, height + rise - bottomAt[column] * travel, pos.z);
      if (row === 0) points.push(new THREE.Vector2(pos.x, pos.z));
      else {
        const a = (row - 1) * segments + column;
        const b = (row - 1) * segments + ((column + 1) % segments);
        indices.push(a, a + segments, b, b, a + segments, b + segments);
      }
    }
  }
  const capStart = vertices.length / 3;
  for (const point of points) vertices.push(point.x, height + rows[0][1], point.y);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(points, [])) {
    indices.push(capStart + c, capStart + b, capStart + a);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const glaze = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.31,
    clearcoat: 0.63,
    clearcoatRoughness: 0.26,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(geometry, glaze));
  return group;
}

const pearlGeometry = new THREE.SphereGeometry(1, 12, 8);
const pearlMaterial = new THREE.MeshStandardMaterial({ roughness: 0.55 });
const pearlColors = ['#ec5385', '#f4b637', '#a15aca', '#42acd1', '#fa7442', '#fff1ca', '#dd3962'].map(
  (color) => new THREE.Color(color),
);

export function sprinkles(edge, height, amount = 1, topRise = 0) {
  const group = new THREE.Group();
  const intensity = THREE.MathUtils.clamp(Math.round(amount), 1, 3);
  const sideCount = Math.round(edge.length * (2.8 + 2.3 * intensity));
  const topCount = 12 + 10 * intensity;
  const pearls = new THREE.InstancedMesh(pearlGeometry, pearlMaterial, sideCount + topCount);
  const random = randomSequence(28253);
  const transform = new THREE.Object3D();
  for (let i = 0; i < pearls.count; i++) {
    const top = i >= sideCount;
    const column = top ? (i - sideCount) / topCount : i / sideCount;
    const t = column + (random() - 0.5) * 0.052;
    const radius = 0.015 + random() ** 1.52 * 0.034;
    const pos = edge.point(t, top ? 0.085 : -radius * 0.35);
    if (top) pos.multiplyScalar(0.55 + random() * 0.45);
    transform.position.set(
      pos.x,
      top ? height + topRise + radius * 0.61 : height * (0.13 + random() * 0.74),
      pos.z,
    );
    transform.scale.set(radius, radius * (0.89 + 0.2 * random()), radius);
    transform.updateMatrix();
    pearls.setMatrixAt(i, transform.matrix);
    pearls.setColorAt(i, pearlColors[Math.floor(random() * pearlColors.length)]);
  }
  group.add(pearls);
  return group;
}
