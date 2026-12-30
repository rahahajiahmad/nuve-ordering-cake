import {pipeRose} from './rose.js';
import * as THREE from 'three';
import { drip, sprinkles } from './drizzle.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const colors = [
  '#fff1dc',
  '#f9a8b7',
  '#bf163b',
  '#bf9ee8',
  '#93b590',
  '#80c9ec',
  '#773f30',
  '#172955',
];
const tau = 2 * Math.PI;

export function outline(shape, radius) {
  const path = new THREE.Shape();
  if (shape === 2) {
    path.moveTo(0, -0.54);
    path.bezierCurveTo(.066,-.54,.18,-.77,.465,-.77);
    path.bezierCurveTo(.984,-.77,1.112,.067,.4,.61);
    path.bezierCurveTo(.19,.77,.084,.89,0,.89);
    path.bezierCurveTo(-.084,.89,-.19,.77,-.4,.61);
    path.bezierCurveTo(-1.112,.067,-.984,-.77,-.465,-.77);
    path.bezierCurveTo(-.18,-.77,-.066,-.54,0,-.54);
  } else if (shape === 3) {
    path.moveTo(-0.78, -0.62);
    path.lineTo(0.78, -0.62);
    path.quadraticCurveTo(0.92, -0.62, 0.92, -0.48);
    path.lineTo(0.92, 0.48);
    path.quadraticCurveTo(0.92, 0.62, 0.78, 0.62);
    path.lineTo(-0.78, 0.62);
    path.quadraticCurveTo(-0.92, 0.62, -0.92, 0.48);
    path.lineTo(-0.92, -0.48);
    path.quadraticCurveTo(-0.92, -0.62, -0.78, -0.62);
  } else {
    path.absellipse(0, 0, shape ? 1.1 : 1, shape ? 0.72 : 1, 0, tau);
  }
  const length = path.getLength() * radius;
  function point(u, inset = 0) {
    const t = ((u % 1) + 1) % 1;
    const p = path.getPointAt(t).multiplyScalar(radius);
    const tangent = path.getTangentAt(t);
    return new THREE.Vector3(p.x - tangent.y * inset, 0, p.y + tangent.x * inset);
  }
  return { length, point };
}

function bladeMarks(count, seed, strength) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => ({
    u: random(),
    v: 0.1 + 0.8 * random(),
    reach: 0.045 + 0.17 * random(),
    width: 0.026 + 0.026 * random(),
    slope: 0.12 + 0.62 * random(),
    pressure: strength * (0.48 + 0.52 * random()),
  }));
}

const smoothMarks = bladeMarks(12, 6041, 0.003);
const broadStrokes = bladeMarks(49, 33561, 0.016);

// The heel of the palette knife leaves a broad depression and a raised lip.
// Each pass fades across its own local patch instead of circling the cake.
function paletteKnife(u, v, marks) {
  let relief = 0;
  for (const stroke of marks) {
    const along = ((u - stroke.u + 1.5) % 1) - 0.5;
    const end = Math.abs(along / stroke.reach);
    if (end >= 1) continue;
    const center = stroke.v + stroke.slope * along + 2.1 * along ** 2;
    const across = (v - center) / stroke.width;
    if (Math.abs(across) >= 2.5) continue;
    const swipe = Math.exp(-(across ** 2) / 1.45) -
      0.68 * Math.exp(-((across - 0.94) ** 2) * 3.2);
    relief += stroke.pressure * (1 - end * end) ** 2 * swipe;
  }
  return relief;
}

function creamRelief(top) {
  const size = 512;
  let seed = 7861;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pixels = new Uint8Array(size * size);
  for (let i = 0; i < pixels.length; i++) {
    const x = (i % size) / size;
    const y = Math.floor(i / size) / size;
    const radial = Math.hypot(x - 0.54, y - 0.48);
    const theta = Math.atan2(y - .48, x - .54);
    const stroke = top
      ? (.65 * Math.sin(radial * 64 + theta + Math.sin(theta*4)*.3) +
        .36 * Math.sin(radial * 157 - theta + Math.sin(theta*6)*.4)) *
        Math.exp(-((radial - .31) ** 2) * 19) * (.54+.43*Math.sin(theta*3+radial*4))
      : paletteKnife(x, y, smoothMarks) * 360;
    const sweep = top ? radial + theta*.004 : y+.07*Math.sin(tau*x);
    const arc= Math.hypot(x-.21,y-1.23);
    const blend= Math.exp(-((x-.53)**2)*7);
    const finish=top?blend*(17*Math.exp(-((arc-.82)**2)*7000)-
      12*Math.exp(-((arc-.845)**2)*1200)+8*Math.exp(-((arc-.625)**2)*6600)-
      6*Math.exp(-((arc-.64)**2)*1700)):0;
    pixels[i] = 154 + finish + 9 * stroke + 11 * (random()-.36)
      + 2.9*Math.sin(sweep*421+Math.sin(x*36)*2)*Math.sin(y*21+x*6);
  }
  // Tiny collapsed air pockets have a lip instead of single-pixel speckling.
  for (let i = 0; i < 360; i++) {
    const centerX = Math.floor(random() * size);
    const centerY = Math.floor(random() * size);
    const radius = 0.65 + 1.6 * random() ** 3;
    const aspect = (top ? .65 : 1.85) + random() * .7;
    const depth = 14 + random() * 32;
    for (let dy = -10; dy <= 10; dy++) {
      for (let dx = -5; dx <= 5; dx++) {
        const distance = Math.hypot(dx, dy / aspect) / radius;
        if (distance > 1.65) continue;
        const cavity = Math.exp(-distance * distance * 3);
        const lip = Math.exp(-((distance - 1.03) ** 2) * 19);
        const index = ((centerY + dy + size) % size) * size + (centerX + dx + size) % size;
        pixels[index] = Math.max(0, pixels[index] + depth * (lip * 0.16 - cavity));
      }
    }
  }
  return pixels;
}

const reliefPixels = new Map();
function buttercreamGrain(top = false) {
  if (!reliefPixels.has(top)) reliefPixels.set(top, creamRelief(top));
  const size = 512;
  const grain = new THREE.DataTexture(reliefPixels.get(top), size, size, THREE.RedFormat);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipMapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return grain;
}

const scrapeWidth = 512;
const scrapeHeight = 256;
let scrapePixels;
function creamCoverage() {
  const width = scrapeWidth;
  const height = scrapeHeight;
  const pixels = new Float32Array(width * height * 4);
  const smooth = THREE.MathUtils.smoothstep;
  let seed = 2399;
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const a = x * tau / width;
      const ridge = 0.012 * Math.sin(a * 2 - v) + 0.004 * Math.sin(a * 11 + v * 16);
      const seam = Math.min(Math.abs(v - 0.291 + ridge), Math.abs(v - 0.652 + ridge));
      const layer = 1 - smooth(seam, 0.058, 0.083);
      const scrape = paletteKnife(x / width, v, smoothMarks) * 270;
      const patch = 0.34 * Math.sin(a * 2 - v * 11) +
        0.23 * Math.sin(a * 5 - v * 14 + Math.cos(a * 3)) +
        0.18 * Math.cos(a * 11 + v * 33) +
        0.08 * Math.sin(a * 24 + v * 71) - scrape;
      const cap = Math.max(1 - smooth(v + ridge, 0.024, 0.16), smooth(v + ridge, 0.83, 0.99));
      const coverage = Math.max(cap, 0.15 + 0.85 * smooth(patch, -0.23, 0.51));
      seed = (seed * 16807) % 2147483647;
      const grit = seed / 2147483647;
      const pore = 0.5 * Math.sin(a * 89 + 2 * Math.sin(v * 69)) +
        0.33 * Math.cos(v * 293 + 2 * Math.cos(a * 26)) + 0.17 * Math.sin(a * 157 + v * 318);
      const crust = Math.exp(-((seam - 0.085) ** 2) * 2750) * (1 - layer);
      const texture = 1 + (grit - 0.46) * 0.27 - 0.42 * smooth(pore+grit*.18, 0.5, 0.86) - 0.13 * crust;
      const offset = (y * width + x) * 4;
      pixels[offset] = layer;
      pixels[offset + 1] = coverage;
      pixels[offset + 2] = texture;
      pixels[offset + 3] = 0.994 - 0.018 * scrape;
    }
  }
  return pixels;
}

function scrapedCream(base, recipe, creamId) {
  scrapePixels ??= creamCoverage();
  const textureColor = (value) => new THREE.Color(value).convertLinearToSRGB().toArray();
  const crumb = textureColor(['#ce995d', '#693d2b', '#992f37', '#a09952'][base]);
  const filling = textureColor(['#f4deb8', '#593028', '#a5ae6a', '#e7a4a4', '#bb7846'][creamId>=0 ? creamId : recipe % 2]);
  const { clamp, lerp } = THREE.MathUtils;
  const pixels = new Uint8Array(scrapePixels.length);
  for (let offset = 0; offset < pixels.length; offset += 4) {
    const layer = scrapePixels[offset];
    const coverage = scrapePixels[offset + 1];
    const crumbShade = scrapePixels[offset + 2];
    const creamShade = scrapePixels[offset + 3];
    for (let channel = 0; channel < 3; channel++) {
      const cake = crumbShade * lerp(crumb[channel], filling[channel], layer);
      pixels[offset + channel] = 255 * clamp(cake, 0, 1);
    }
    pixels[offset + 3] = 255 * clamp(coverage * creamShade,0,1);
  }
  const texture = new THREE.DataTexture(pixels, scrapeWidth, scrapeHeight);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipMapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// Soft edges and local palette-knife marks catch the light on each tier.
function frosting(edge, height, color, { finish = 0, base = 0, recipe = 0, cream } = {}) {
  const geometry = new THREE.BufferGeometry();
  const vertices = [],
    shades = [],
    indices = [],
    uvs = [];
  const grooves = Math.round(edge.length / .163);
  const segments = finish === 3 ? grooves * 7 : 160;
  const stride = segments + 1;
  const rows = finish === 2 ? 68 : 38;
  const top = [];
  // Compute the real perimeter and its inward normal once per spoke.
  // The same projected contour is shared by all rows, even on the heart.
  const spokes = Array.from({ length: stride }, (_, i) => {
    const p = edge.point(i / segments);
    return { p, normal: edge.point(i / segments, 1).sub(p) };
  });
  const rim = [];
  for (let row = 0; row <= rows; row++) {
    const f = .5 - .5*Math.cos(Math.PI*row/rows);
    const y = f * height;
    const end = Math.min(y, height - y);
    for (let i = 0; i <= segments; i++) {
      const angle = (tau * i) / segments;
      const bevelRadius =
        (f > .5 ? .037 : .016) + .005 * Math.sin(angle * 5 + 1.4) + .0028 * Math.cos(angle * 9 - .3);
      const bevel = bevelRadius - Math.sqrt(bevelRadius ** 2 - Math.max(0, bevelRadius - end) ** 2);
      const natural = .0045 * Math.sin(4 * angle + y * 3) + .0014 * Math.cos(19 * angle - y * 6);
      const fade = THREE.MathUtils.smoothstep(end, 0.02, 0.13);
      const marks = paletteKnife(i / segments, f, finish === 1 ? broadStrokes : smoothMarks);
      const foot = Math.exp(-((y-.034)**2)*290);
      const ripple = tau * f * Math.round(height / .16) + .93*Math.sin(angle*4+f*.7) + .31*Math.cos(angle*7);
      const flute = angle * grooves + .11*Math.sin(12*angle+y*3);
      const style = finish === 2 ? .023*Math.sin(ripple) + .007*Math.sin(2*ripple+.6)
        : finish === 3 ? .026*(.85*Math.cos(flute) + .18*Math.cos(2*flute)) : 0;
      const offset = natural + fade * (marks + style) - .011 * foot +
        .0026*Math.cos(angle*7+f*4) + .0019*Math.cos(angle*28-y*7);
      const lip = (.009 + .0052*Math.cos(angle*7) + .004*Math.sin(angle*11+2) +
        .0026*Math.sin(angle*31)) * (finish===1?1.22:1);
      const {p,normal}=spokes[i];
      const pos = p.clone().addScaledVector(normal, bevel + offset);
      vertices.push(pos.x, y+lip*THREE.MathUtils.smoothstep(f,.91,1), pos.z);
      uvs.push(i / segments, f);
      const shade = .985 - .23 * Math.exp(-y * 24) - 1.4 * marks - 1.15 * style*fade + .042*foot;
      const warmth = fade * (.005 * Math.sin(angle * 4 + y * 8) + .004);
      shades.push(shade, shade - warmth, shade - warmth * 1.35);
      if (i === segments) continue;
      if (row === rows) {
        top.push(new THREE.Vector2(pos.x, pos.z));
        rim.push(lip);
      }
      else {
        const a = row * stride + i;
        const b = a + 1;
        indices.push(a, a + stride, b, b, a + stride, b + stride);
      }
    }
  }
  const sideIndexCount = indices.length;
  let topStart;
  const span = Math.max(...top.map(p=>p.length()));
  // A small rolled lip fades inward; the central support surface stays level.
  for (const [ring,scale] of [1,.983,.951,.925].entries()) {
    topStart = vertices.length/3;
    for (const [i,point] of top.entries()) {
      const x=point.x*scale, z=point.y*scale;
      vertices.push(x, height+rim[i]*[1,.8,.15,0][ring], z);
      uvs.push(x*.47/span+.5,z*.47/span+.5);
      const tone=[.995,1,.986,.985][ring];
      shades.push(tone,tone-.003,tone-.007);
      if (ring) {
        const a=topStart+i, b=topStart+(i+1)%segments;
        indices.push(a-segments,a,b-segments,b-segments,a,b);
      }
    }
  }
  for (const face of THREE.ShapeUtils.triangulateShape(top, [])) {
    indices.push(...face.reverse().map((i) => i + topStart));
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  const normal = new THREE.Vector3();
  const adjacent = new THREE.Vector3();
  for (let row = 0; row < rows; row++) {
    const a = row * stride;
    const b = a + segments;
    normal.fromBufferAttribute(normals, a).add(adjacent.fromBufferAttribute(normals, b)).normalize();
    normals.setXYZ(a, normal.x, normal.y, normal.z);
    normals.setXYZ(b, normal.x, normal.y, normal.z);
  }
  for (let i = topStart; i < normals.count; i++) normals.setXYZ(i, 0, 1, 0);
  const properties = {
    color,
    vertexColors: true,
    roughness: finish === 0 ? .52 : .56,
    sheen: .23,
    sheenColor: 0xffefe0,
    sheenRoughness: .76,
    specularIntensity: .44,
  };
  const material = new THREE.MeshPhysicalMaterial({
    ...properties,
    bumpMap: buttercreamGrain(true),
    bumpScale: .026,
  });
  geometry.addGroup(0, sideIndexCount, 0);
  geometry.addGroup(sideIndexCount, indices.length - sideIndexCount, 1);
  const side = new THREE.MeshPhysicalMaterial({
    ...properties,
    map: finish === 4 ? scrapedCream(base, recipe, cream) : null,
    roughness: finish === 4 ? .68 : properties.roughness,
    bumpMap: buttercreamGrain(),
    bumpScale: finish === 4 ? .025 : .014,
  });
  // The pores and strokes also hold a little shade at grazing angles.
  for(const coating of [side,material]){
    coating.onBeforeCompile=shader=>{
      // Coverage in alpha lets the user tint only the buttercream in real time.
      // The sponge and filling keep their own colours.
      if(coating.map) shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>', `
        vec4 exposedCrumb = texture2D(map, vMapUv);
        diffuseColor.rgb = mix(exposedCrumb.rgb, diffuseColor.rgb, exposedCrumb.a);
      `);
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float tooth=texture2D(bumpMap,vBumpMapUv).r;
        float grain=clamp((tooth-.61)*.56,-.085,.059);
        diffuseColor.rgb*=1.+grain;
      `);
      // Cream diffuses light through the outer few millimetres of the coating.
      // A low-energy, warm grazing term is cheap enough for the mobile shader.
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
        float grazing = pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.5);
        outgoingLight += diffuseColor.rgb*vec3(.98,.77,.56)*(.023+.15*grazing);
        #include <opaque_fragment>
      `);
    };
  }
  return new THREE.Mesh(geometry, [side, material]);
}

function piping(edge, height, type, color, amount, topOnly = false) {
  const parts = [];
  const { length, point } = edge;
  // Vary both pressure and nozzle ridges along a piped curve.
  function pipe(sample, pressure, steps, ridges = 0) {
    const curve = new THREE.CatmullRomCurve3(
      Array.from({ length: steps + 1 }, (_, i) => sample(i / steps)),
    );
    const sides = ridges ? 30 : 8;
    const tube = new THREE.TubeGeometry(curve, steps, 1, sides);
    const positions = tube.attributes.position;
    const position = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const center = curve.getPointAt(t);
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j;
        const nozzle = (ridges * tau * j) / sides + t * 3.8;
        const radius = pressure(t) * (1 + .224 * Math.cos(nozzle) + .043 * Math.cos(nozzle * 2));
        position.fromBufferAttribute(positions, k).sub(center).multiplyScalar(radius).add(center);
        positions.setXYZ(k, position.x, position.y, position.z);
      }
    }
    tube.computeVertexNormals();
    parts.push(tube);
  }
  const count = amount ?? Math.round(length / [1, 0.138, 0.26, 0.8, 0.17, 0.51][type]);
  for (let i = 0; i < count; i++) {
    const u = i / count;
    if (type === 1 || type === 3) {
      for (const y of type === 1 ? [0.062, height] : [height - 0.095]) {
        const pos = point(u, y === height ? 0.044 : -0.014);
        const size = 0.068 + 0.005 * Math.sin(i * 23);
        parts.push(new THREE.SphereGeometry(size, 12, 8).translate(pos.x, y, pos.z));
      }
    }
    if (type === 2) {
      for (const y of topOnly ? [height + 0.012] : [0.06, height + 0.012]) {
        const pressureVariation = .98 + .05 * Math.sin(i * 2.73) + .022 * Math.cos(i * 5.19);
        pipe(
          (t) => {
            const reach = topOnly ? 1.39 : 1.19;
            const curl = topOnly ? .012 * Math.sin(Math.PI * t) - .026 * t : 0;
            const p = point(u + (t * reach) / count, (topOnly ? 0.086 : y > height ? 0.063 : -0.009) + curl);
            p.y = y + (topOnly
              ? 0.035 * Math.sin(Math.PI * t ** 0.63) - 0.009 * t
              : 0.04 * Math.sin(Math.PI * t));
            return p;
          },
          (t) => 0.008 + (topOnly
            ? .068 * pressureVariation * THREE.MathUtils.smoothstep(t, 0, .22) *
              (1 - THREE.MathUtils.smoothstep(t, .22, 1)) ** .58
            : .109 * Math.sin(Math.PI * t) ** .47 * (1.26 - .94 * t)),
          16,
          6,
        );
      }
    }
    if (type === 3) {
      for (const drop of [0.21, 0.33, 0.405]) {
        pipe(
          (t) => {
            const p = point(u + t / count, -0.01);
            p.y = height - 0.09 - drop * Math.sin(Math.PI * t) ** 0.77;
            return p;
          },
          () => (drop === 0.33 ? 0.038 : 0.018),
          22,
        );
      }
    }
    if (type === 5) {
      const center = point(u, 0.19);
      pipe(
        (t) => {
          const a = t * tau * 2.35 + i;
          const r = 0.18 * (1 - t);
          return new THREE.Vector3(
            center.x + r * Math.cos(a),
            height + 0.032 + 0.168 * t + 0.035 * Math.sin(5 * a),
            center.z + r * Math.sin(a),
          );
        },
        (t) => 0.071 * (1 - t ** 9) + 0.004,
        62,
        4,
      );
    }
  }
  if (type === 4) {
    for (let row = 0; row < 4; row++) {
      pipe(
        (t) => {
          const wave = tau * t * count + row * 0.38;
          const p = point(t, -0.047 - 0.046 * Math.sin(wave));
          p.y = 0.09 + row * 0.113 + 0.045 * Math.cos(wave);
          return p;
        },
        () => 0.061,
        count * 8,
      );
    }
  }
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return new THREE.Mesh(
    geometry,
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: type === 1 ? 0.28 : 0.56,
      specularIntensity: .31,
      sheen: .2,
      sheenColor: 0xffefe0,
      sheenRoughness: .73,
    }),
  );
}

// Build all cream strokes in a single buffer. Coordinates are measured along
// the contour, across the supporting surface and out of it respectively.
function pastryBorder(edge, height, styles, color, finish, site) {
  const xyz = [], rgb = [], index = [];
  const { length } = edge;
  const resolution = 320;
  const contour = Array.from({length:resolution}, (_,i) => {
    const p = edge.point(i/resolution);
    return { p, inward:edge.point(i/resolution,1).sub(p) };
  });
  const up = new THREE.Vector3(0,1,0);
  for (const [place, style] of styles.entries()) {
    if (!style || place !== site) continue;
    const top = place === 0, wall = place === 2, joint = place === 3;
    const scale = Math.min(1, .61 + length*.062) * (joint ? .77 : 1);
    const count = Math.round(length / (scale * [0,.182,.282,.109,.119,.79,.172,.151][style]));
    const spacing = length/count;
    const inset = top ? [0,.075,.125,.054,.074,.097,.077,.076][style] * scale : 0;
    const y = top ? height : wall ? height * (finish===5 ? .42 : .60)
      : joint && styles[1] ? .16 : scale * [0,.067,.114,.05,.071,.09,.066,.072][style];
    function frame(distance, cross, lift) {
      const step = (distance / length % 1 + 1) % 1 * resolution;
      const i = Math.floor(step), a=contour[i % resolution], b=contour[(i+1)%resolution];
      const n = a.inward.clone().lerp(b.inward,step-i).normalize();
      const p = a.p.clone().lerp(b.p,step-i);
      p.addScaledVector(n,top ? inset+cross : -lift);
      p.y=y + (top ? lift : cross);
      const tangent = new THREE.Vector3(n.z,0,-n.x);
      return {p, guide:top ? up : n.negate(), tangent};
    }
    // The nozzle rotates along the deposited strand; scallops are actual folds,
    // with softer highlights on the ridges and occlusion in the troughs.
    function stroke(steps, lobes, path, width, twist=0, upright=false, flatten=1) {
      const section = lobes ? lobes*3 : 9;
      const points = Array.from({length:steps+1},(_,k)=>path(k/steps));
      const axis = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
      const v = new THREE.Vector3();
      for (let k=0;k<=steps;k++) {
        const t = k/steps, {p,guide,tangent}=points[k];
        axis.subVectors(points[Math.min(steps,k+1)].p,points[Math.max(0,k-1)].p).normalize();
        a.crossVectors(axis,upright ? tangent : guide).normalize();
        b.crossVectors(axis,a);
        const start=xyz.length/3;
        for(let j=0;j<section;j++){
          const phi=tau*j/section;
          const crease=lobes ? Math.cos(phi*lobes+twist*t) : 0;
          const size=width(t) * (1+.185*crease);
          v.copy(p).addScaledVector(a,size*Math.cos(phi)).addScaledVector(b,size*Math.sin(phi)*flatten);
          xyz.push(v.x,v.y,v.z);
          const shade=.969+.055*crease-.045*Math.sin(phi);
          rgb.push(shade,shade*.995,shade*.985);
          if(k>0) {
            const left=start+j, right=start+(j+1)%section;
            index.push(left-section,right-section,left, left,right-section,right);
          }
        }
      }
    }
    for(let i=0;i<count;i++) {
      const s=spacing*(i+(style===2 ? .5 : 0)), size=scale*(1+.042*Math.sin(i*2.41));
      const local=(x,c,l)=>frame(s+x*size,c*size,l*size);
      if(style===1) {
        // Broad shoulder tapering under the following shell.
        stroke(14,7,t=>frame(s+spacing*(1.27*t-.18),size*.013*Math.sin(t*4),
          size*(.012+.022*Math.sin(Math.PI*t**.64))),
          t=>size*(.002+.086*Math.sin(Math.PI*t**.58)**.62*(1-.58*t)),2.8);
      } else if(style===2) {
        // A rose retains a round footprint even beside a heart's inward cusp.
        const center = local(0,0,0);
        const across = top ? new THREE.Vector3(-center.tangent.z,0,center.tangent.x) : up;
        const vertex=new THREE.Vector3();
        pipeRose(xyz,rgb,index,(x,z,h)=>{
          vertex.copy(center.p).addScaledVector(center.tangent,x*size)
            .addScaledVector(across,z*size).addScaledVector(center.guide,h*size);
          xyz.push(vertex.x,vertex.y,vertex.z);
        },i);
      } else if(style===3) {
        stroke(9,0,t=>local(0,0,-.025+.106*t),t=>size*(.001+.055*Math.sin(Math.PI*t)**.56),0,true);
      } else if(style===4) {
        // One uninterrupted folded ribbon; its narrower edge sits in the cream.
        if(i) continue;
        for (const row of [-1,1]) {
          stroke(count*10,0,t=>frame(length*t,scale*(.025*row+.011*Math.sin(t*tau*count)),
            scale*(.034+.036*Math.cos(t*tau*count+.41*row)+row*.009)),()=>scale*.048,0,false,.44);
        }
      } else if(style===5) {
        for(const [row,width] of [[0,.014],[1,.026],[2,.012]]){
          const depth=top ? .047+.041*row : wall ? height*(.105+.072*row) : .032+.046*row;
          stroke(24,0,t=>frame(s+spacing*t,
            (wall ? -1 : 1)*depth*Math.sin(Math.PI*t)**.81,.009),
            ()=>size*width);
        }
        stroke(10,6,t=>local(0,0,-.018+t*.125),t=>size*(.002+.071*Math.sin(Math.PI*t**.67)**.69),2,true);
      } else if(style===6) {
        if(i) continue;
        for(const sign of [-1,1]){
          stroke(count*12,4,t=>frame(t*length,sign*scale*.033*Math.sin(t*tau*count),
            scale*(.034+sign*.028*Math.cos(t*tau*count))),()=>scale*.042,count*2);
        }
      } else {
        stroke(12,7,t=>local(.035*t**3,.012*t**2,-.022+.169*t),
          t=>size*(.001+.073*Math.sin(Math.PI*t**.48)**.76),5.7,true);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,vertexColors:true,roughness:.56,side:THREE.DoubleSide}));
}

export function makeTier({ shape, radius, height, color, borderColor = color, finish = 0, border = 0, pipes = [border], pipeColors, base = 0, recipe = 0, cream }) {
  const tier = new THREE.Group();
  const edge = outline(shape, radius);
  const icingHeight=finish===5 ? height-.05 : height;
  const coating=frosting(edge, icingHeight, color, { finish, base, recipe, cream });
  coating.userData.tint='body';
  tier.add(coating);
  if(finish===5){
    const glaze=drip(edge,icingHeight,borderColor);
    glaze.traverse(node=>{if(node.isMesh)node.userData.tint='glaze'});
    tier.add(glaze);
  }
  tier.userData.pipes=[...pipes];
  const borders=[];
  pipes.forEach((style,site)=>{
    if(!style)return;
    const strand=pastryBorder(edge,height,pipes,pipeColors?.[site]??borderColor,finish,site);
    strand.userData.tint='pipe-'+site;
    borders.push({site,style,geometry:strand.geometry});
    tier.add(strand);
  });
  // Triangle order follows the actual piping path. Reveal one complete face
  // at a time without reallocating the mesh or rebuilding previous strands.
  tier.userData.pipeAt=(t,previous=[])=>{
    const progress=THREE.MathUtils.smoothstep(t,0,1);
    for(const {site,style,geometry} of borders){
      const fraction=previous?.[site]===style ? 1 : progress;
      geometry.setDrawRange(0,3*Math.floor(geometry.index.count/3*fraction));
    }
  };
  return tier;
}

export function contact(radius, shape = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.filter = 'blur(4px)';
  ctx.fillStyle = 'rgba(0,0,0,.36)';
  const edge = outline(shape, 97);
  ctx.beginPath();
  for (let i = 0; i < 120; i++) {
    const p = edge.point(i / 120);
    ctx.lineTo(128 + p.x, 128 + p.z);
  }
  ctx.fill();
  ctx.filter = 'blur(9px)';
  ctx.translate(3,-2);
  ctx.fillStyle = 'rgba(0,0,0,.10)';
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  const size = (radius * 256) / 97;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.006;
  return mesh;
}

export function createCake({
  shape = 0,
  tiers = 1,
  colors: palette = [0],
  styles = [0],
  accents = [],
  counts = [],
} = {}) {
  const cake = new THREE.Group();
  const height = tiers === 1 ? 1.02 : tiers === 2 ? 0.81 : 0.68;
  let radius;
  for (let i = 0; i < tiers; i++) {
    radius = 1.18 - i * 0.287;
    const tier = new THREE.Group();
    tier.position.y = i * height;
    const edge = outline(shape, radius);
    const color = colors[palette[i] ?? 0];
    const style = styles[i] ?? 0;
    tier.add(frosting(edge, height, color), contact(radius, shape));
    const selected = Array.isArray(style) ? style : [style];
    const glazed = selected.includes(6);
    if (glazed) tier.add(drip(edge, height, accents[i] ?? '#f48e98'));
    if (selected.includes(7)) tier.add(sprinkles(edge, height, 2, glazed ? 0.05 : 0));
    for (const kind of selected) {
      if (kind > 0 && kind < 6)
        tier.add(
          piping(
            edge,
            kind===3 && glazed ? height*.73 : height + (glazed ? 0.04 : 0),
            kind,
            kind === 5 ? '#de4967' : glazed ? '#fff4d9' : (accents[i] ?? '#fff1db'),
            counts[i],
          ),
        );
    }
    cake.add(tier);
  }
  return { cake, height: height * tiers, radius };
}
