import * as T from 'three';
import { diameters as edible, ornament as food } from './ornaments.js';
export { drizzle } from './ornaments.js';
export const diameters = [...edible.slice(0, 11), 0, 0.15, 0.14, 0.36, 0.43, 0.4];
diameters[3]=.265;
diameters[7]=.29;
export const heights = [0.74, 0.83, 0.69, 0.65, 0.82];
const tau = Math.PI * 2;
const material = (color, extras = {}) =>
  new T.MeshStandardMaterial({ color, roughness: 0.42, ...extras });
function mesh(group, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}
function skin(steps, sides, point) {
  const pos = [],
    idx = [];
  for (let i = 0; i <= steps; i++)
    for (let j = 0; j <= sides; j++) {
      pos.push(...point(i / steps, j / sides));
      if (i && j) {
        const a = i * (sides + 1) + j;
        idx.push(a - sides - 2, a - 1, a, a - sides - 2, a, a - sides - 1);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function candle(group, gold, lit) {
  const h = gold ? 0.75 : 0.66,
    r = gold ? 0.039 : 0.045;
  const wax = material(gold ? '#eab452' : '#ca3527', {
    metalness: gold ? 0.79 : 0,
    roughness: gold ? 0.25 : 0.42,
    side: T.DoubleSide,
  });
  const turns = gold ? 6 : 4;
  function spiral(t, u) {
    const a = u * tau,
      groove = gold ? Math.sin(2 * a - turns * t * tau) * 0.16 : Math.sin(a - turns * t * tau) * 0.035;
    const rad = r * (1 + groove) * (1 - 0.72 * Math.max(0, (t - 0.936) / 0.064));
    return [rad * Math.cos(a), h * t, rad * Math.sin(a)];
  }
  mesh(group, skin(110, 28, spiral), wax);
  if (!gold)
    mesh(
      group,
      skin(104, 12, (t, u) => {
        const [x, y, z] = spiral(t, t * turns + u * 0.4);
        return [x * 1.019, y, z * 1.019];
      }),
      material('#fff3df', { side: T.DoubleSide }),
    );
  mesh(group, new T.CylinderGeometry(0.013, 0.014, 0.01, 18), wax, 0, h - 0.004);
  mesh(group, new T.CylinderGeometry(0.057, 0.049, 0.035, 24), material('#f1dfbe'), 0, 0.0175);
  socket(group, h, lit);
}

function socket(group, h, lit, x = 0) {
  mesh(
    group,
    new T.CylinderGeometry(0.005, 0.006, 0.056, 9),
    material('#442b23'),
    x,
    h + 0.024,
  ).rotation.z = -0.12;
  if (!lit) return;
  const flame = mesh(
    group,
    skin(22, 16, (t, u) => {
      const width = 0.043 * Math.sin(t * Math.PI) ** 0.69 * (1.35 - t);
      return [width * Math.cos(u * tau) + 0.022 * t * t, t * 0.163, width * Math.sin(u * tau)];
    }),
    new T.MeshBasicMaterial({ color: '#ffad30', side: T.DoubleSide, toneMapped: false }),
    x,
    h + 0.025,
  );
  const colors = [];
  for (let i = 0; i < flame.geometry.attributes.position.count; i++) {
    const t = flame.geometry.attributes.position.getY(i) / 0.163;
    colors.push(1, 0.44 + 0.56 * Math.sin(t * Math.PI), 0.12 + 0.64 * Math.sin(t * Math.PI) ** 2);
  }
  flame.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  flame.material.vertexColors = true;
  flame.material.color.set(0xffffff);
  flame.name = 'candle-flame';
  flame.renderOrder = 2;
  // The shared radial falloff softens the very bright core without a postprocess pass.
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map: glow(),
      color: 0xffad47,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      opacity: 0.55,
      toneMapped: false,
    }),
  );
  halo.position.y = 0.063;
  halo.scale.set(0.41, 0.43, 1);
  flame.add(halo);
}
function glow() {
  const bytes = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const radius = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32;
    bytes.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - radius) ** 3)], 4 * i);
  }
  const map = new T.DataTexture(bytes, 64, 64);
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// One local light per cake. Position follows the luminous centre of all wicks.
export function tickParty(root, seconds = 0) {
  let active = 0,
    total = 0;
  const center = new T.Vector3();
  root.traverse((item) => {
    if (item.name !== 'candle-flame') return;
    const stem = item.parent;
    const phase = stem.position.x * 7.3 + stem.position.z * 19.2;
    const pulse = Math.sin(seconds * 6.8 + phase) + 0.4 * Math.sin(seconds * 12.3 + 2 * phase);
    item.rotation.z = 0.087 * pulse;
    item.scale.set(1 - 0.042 * pulse, 1 + 0.074 * pulse, 1);
    item.children[0].material.opacity = 0.51 + 0.06 * pulse;
    center.add(root.worldToLocal(item.getWorldPosition(new T.Vector3())));
    total += 0.108 + 0.009 * pulse;
    active++;
  });
  let light = root.getObjectByName('wick-bounce');
  if (active) {
    if (!light) {
      light = new T.PointLight(0xffac56, 0, 1.75, 2);
      light.name = 'wick-bounce';
      root.add(light);
    }
    light.position.copy(center.multiplyScalar(1 / active));
    light.intensity = Math.min(0.28, total);
  } else if (light) root.remove(light);
  return active > 0;
}

// Hand-drawn paths in the plane of the wax; a raised rose stripe follows the mould.
const glyphs = [
  [
    [
      [0, 1],
      [0.36, 0.89],
      [0.48, 0.54],
      [0.39, 0.15],
      [0, 0],
      [-0.39, 0.15],
      [-0.48, 0.54],
      [-0.36, 0.89],
      [0, 1],
    ],
  ],
  [
    [
      [-0.3, 0.82],
      [0, 1],
      [0, 0],
    ],
    [
      [-0.31, 0],
      [0.31, 0],
    ],
  ],
  [
    [
      [-0.42, 0.8],
      [-0.25, 0.97],
      [0.15, 1],
      [0.4, 0.83],
      [0.27, 0.59],
      [-0.25, 0.24],
      [-0.42, 0.01],
      [0.43, 0.01],
    ],
  ],
  [
    [
      [-0.4, 0.88],
      [0, 1],
      [0.39, 0.86],
      [0.28, 0.6],
      [-0.08, 0.53],
      [0.3, 0.46],
      [0.42, 0.21],
      [0.14, 0.01],
      [-0.23, 0.02],
      [-0.43, 0.14],
    ],
  ],
  [
    [
      [0.25, 0],
      [0.25, 1],
      [-0.44, 0.32],
      [0.49, 0.32],
    ],
  ],
  [
    [
      [0.39, 1],
      [-0.33, 1],
      [-0.41, 0.54],
      [0.03, 0.6],
      [0.37, 0.48],
      [0.41, 0.22],
      [0.17, 0.02],
      [-0.23, 0.02],
      [-0.39, 0.12],
    ],
  ],
  [
    [
      [0.32, 0.93],
      [0.05, 1],
      [-0.34, 0.79],
      [-0.43, 0.39],
      [-0.31, 0.1],
      [0.02, 0],
      [0.37, 0.12],
      [0.39, 0.4],
      [0.12, 0.57],
      [-0.17, 0.54],
      [-0.4, 0.42],
    ],
  ],
  [
    [
      [-0.41, 1],
      [0.42, 1],
      [-0.18, 0],
    ],
  ],
  [
    [
      [0, 0.54],
      [0.36, 0.75],
      [0.24, 0.95],
      [0, 1],
      [-0.26, 0.95],
      [-0.35, 0.74],
      [0, 0.54],
      [0.4, 0.32],
      [0.34, 0.09],
      [0, 0],
      [-0.36, 0.09],
      [-0.4, 0.32],
      [0, 0.54],
    ],
  ],
  [
    [
      [-0.35, 0.06],
      [-0.02, 0],
      [0.31, 0.19],
      [0.43, 0.6],
      [0.27, 0.92],
      [-0.03, 1],
      [-0.36, 0.86],
      [-0.4, 0.58],
      [-0.15, 0.43],
      [0.11, 0.44],
      [0.36, 0.55],
    ],
  ],
];
function numeral(group, digit, lit) {
  const wax = material('#fff1d9', { roughness: 0.43 });
  const enamel = material('#b63120', { roughness: 0.29 });
  let upper = -1,
    lower = 1,
    wick = 0,
    base = 0;
  for (const path of glyphs[digit] ?? glyphs[0]) {
    const points = path.map(([x, y]) => new T.Vector3(0.274 * x, 0.179 + 0.44 * y, 0));
    const curve = new T.CatmullRomCurve3(
      points,
      false,
      'catmullrom',
      [1, 4, 7].includes(digit) ? 0.025 : 0.42,
    );
    for (const point of curve.getPoints(70)) {
      if (point.y > upper) {
        upper = point.y;
        wick = point.x;
      }
      if (point.y < lower) {
        lower = point.y;
        base = point.x;
      }
    }
    for (const [radius, z, mat] of [
      [0.043, 0, wax],
      [0.024, 0.027, enamel],
    ]) {
      const tube = new T.TubeGeometry(curve, 72, radius, 16);
      mesh(group, tube, mat, 0, 0, z);
      for (const p of [points[0], points.at(-1)])
        mesh(group, new T.SphereGeometry(radius, 14, 10), mat, p.x, p.y, z);
    }
  }
  mesh(group, new T.CylinderGeometry(0.022, 0.028, lower, 20), wax, base, lower / 2);
  mesh(group, new T.CylinderGeometry(0.054, 0.049, 0.035, 24), wax, base, 0.0175);
  socket(group, upper + 0.041, lit, wick);
}
function pick(group, bow) {
  mesh(group, new T.CylinderGeometry(0.009, 0.011, 0.47, 12), material('#dbad68'), 0, 0.235);
  if (!bow) {
    const s = new T.Shape();
    s.moveTo(0, -0.15);
    s.bezierCurveTo(0.055, -0.09, 0.16, -0.012, 0.15, 0.07);
    s.bezierCurveTo(0.145, 0.166, 0.052, 0.18, 0, 0.09);
    s.bezierCurveTo(-0.052, 0.18, -0.145, 0.166, -0.15, 0.07);
    s.bezierCurveTo(-0.16, -0.012, -0.055, -0.09, 0, -0.15);
    const heart = mesh(
      group,
      new T.ExtrudeGeometry(s, {
        depth: 0.017,
        bevelSegments: 5,
        bevelThickness: 0.007,
        bevelSize: 0.007,
        curveSegments: 24,
      }),
      new T.MeshPhysicalMaterial({
        color: '#b6203c',
        metalness: 0.19,
        roughness: 0.36,
        clearcoat: 0.55,
        clearcoatRoughness: 0.15,
      }),
      0,
      0.512,
      -0.009,
    );
    // Slightly crowned lacquer helps the silhouette read against pink cream.
    const points = heart.geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i),
        y = points.getY(i);
      const crown = 0.028 * (1 - (x * x + y * y) * 26);
      points.setZ(i, points.getZ(i) + crown);
    }
    const normals = heart.geometry.attributes.normal;
    const normal = new T.Vector3();
    for (let i = 0; i < points.count; i++) {
      normal.fromBufferAttribute(normals, i);
      normal.x += 1.456 * points.getX(i) * normal.z;
      normal.y += 1.456 * points.getY(i) * normal.z;
      normal.normalize();
      normals.setXYZ(i, normal.x, normal.y, normal.z);
    }
    heart.rotation.y = 0.22;
    heart.rotation.z = -0.11;
    return;
  }
  const satin = new T.MeshPhysicalMaterial({
    color: '#cc547b',
    side: T.DoubleSide,
    sheen: 1,
    sheenColor: '#ffbcca',
    sheenRoughness: 0.44,
    roughness: 0.36,
  });
  for (const sign of [-1, 1]) {
    mesh(
      group,
      skin(44, 10, (t, v) => {
        const a = t * tau,
          w = (v - 0.5) * (0.062 + 0.046 * Math.sin(a / 2));
        const pleat = 0.009 * Math.sin(v * tau * 2 + 0.21) * Math.cos(a / 2) ** 4;
        return [
          sign * (0.012 + 0.081 * (1 - Math.cos(a)) + w * 0.43 * Math.sin(a)),
          0.512 + 0.051 * Math.sin(a / 2) + w + 0.03 * Math.sin(a) + 0.011 * sign * Math.sin(a / 2),
          0.056 * Math.sin(a) + 0.012 * Math.sin(v * Math.PI) + pleat,
        ];
      }),
      satin,
    );
    mesh(
      group,
      skin(24, 8, (t, v) => [
        sign * (0.012 + 0.104 * t + 0.019 * Math.sin(t * 5.6) + 0.069 * (v - 0.5) * Math.cos(t * 1.25)),
        0.514 - (0.182 + 0.018 * sign) * t + 0.035 * t ** 10 * (1 - Math.abs(v * 2 - 1)),
        0.024 * Math.sin(6 * t + sign * 0.3) +
          0.015 * Math.sin(v * 3) +
          0.069 * (v - 0.5) * Math.sin(1.25 * t),
      ]),
      satin,
    );
  }
  const knot = mesh(group, new T.SphereGeometry(0.041, 24, 18), satin, 0, 0.514, 0.022);
  knot.scale.set(0.86, 1.12, 0.89);
}
function cherry(root,variant){
  const geo=new T.SphereGeometry(1,40,28),v=geo.attributes.position,colors=[];
  const red=new T.Color(variant%2?'#bb1517':'#981021');
  for(let i=0;i<v.count;i++){
    const x=v.getX(i), y=v.getY(i), z=v.getZ(i),r=Math.hypot(x,z);
    const groove=Math.exp(-x*x*20);
    const k=.113*(1+.095*y+.035*x-.051*groove);
    v.setXYZ(i,x*k,.107+.106*y-.049*Math.max(0,y)**12-.008*groove,z*k);
    const shade=.84+.2*y+.18*x-.18*groove+.04*Math.cos(7*z+4*x);
    colors.push(red.r*shade,red.g*shade,red.b*(.98+.4*shade));
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  mesh(root,geo,new T.MeshPhysicalMaterial({vertexColors:true,roughness:.31,clearcoat:.44,clearcoatRoughness:.27}));
  const drift=.063+.035*Math.cos(variant*2),top=.36+.04*Math.cos(variant);
  const stem=new T.CatmullRomCurve3([new T.Vector3(0,.144,0),new T.Vector3(.012,.22,0),new T.Vector3(drift*.44,.3,.013),new T.Vector3(drift,top,.031)]);
  mesh(root,new T.TubeGeometry(stem,18,.0056,8),material('#61712d'));
  mesh(root,new T.SphereGeometry(.008,9,7),material('#5f4126'),drift,top,.031);
}

function macaron(root,variant){
  const tone=['#d88878','#abc583','#c4a5cb','#e7af68'][variant%4];
  const mat=material(tone,{roughness:.81,vertexColors:true});
  const filling=material('#fae2c0',{roughness:.52});
  mesh(root,new T.CylinderGeometry(.131,.13,.041,48),filling,0,.087);
  for(const sign of [-1,1]){
    const shell=new T.SphereGeometry(1,72,34),v=shell.attributes.position,colors=[];
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),y=v.getY(i)*sign,z=v.getZ(i),a=Math.atan2(z,x);
      const foot=Math.exp(-((y+.46)**2)*24);
      const grain=Math.sin(27*a+14*y)*.5+Math.sin(17*a-21*y)*.34+Math.cos(41*a)*.16;
      const r=.139*(1+foot*(.07+.054*grain)+.007*Math.sin(a*7)+.012*Math.sin(a*3));
      const h=.047+.04*y+.003*grain*foot;
      v.setXYZ(i,r*x,.087+sign*h,z*r);
      const shade=.96+grain*(.027+.13*foot)-foot*.15;
      colors.push(shade,shade,shade);
    }
    shell.computeVertexNormals();
    shell.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    mesh(root,shell,mat);
  }
}

export function ornament(id, variant = 0, lit = false, digit = 0) {
  const root = new T.Group();
  if(id===3)cherry(root,variant);
  else if(id===7)macaron(root,variant);
  else if(id<12)return food(id,variant);
  else if(id===16&&digit>=10&&digit<=99){
    for(const i of [0,1]){
      const part=new T.Group();
      numeral(part,Number(String(digit)[i]),lit);
      part.position.x=(i-.5)*.203;
      part.scale.set(.53,.78,.78);
      root.add(part);
    }
  }
  else if (id === 16) numeral(root, digit, lit);
  else if (id < 14) candle(root, id === 13, lit);
  else pick(root, id === 15);
  return root;
}
