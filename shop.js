import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function put(group, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function material(color, roughness, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

// Bake the plaster, tile and shelf shadows once in wall-space units.
function wallFinish() {
  const sheet = document.createElement('canvas');
  sheet.width = 2048;
  sheet.height = 1024;
  const ctx = sheet.getContext('2d');
  ctx.scale(128, 128);
  ctx.translate(8, 0);
  function gradient(x, y, dx, dy, stops) {
    const fill = ctx.createLinearGradient(x, y, x + dx, y + dy);
    for (const [position, color] of stops) fill.addColorStop(position, color);
    return fill;
  }
  ctx.fillStyle = gradient(0, 3, 0, 5, [[0,'#eadbc0'],[.55,'#fff2d8'],[1,'#bb9365']]);
  ctx.fillRect(-8, 0, 16, 8);
  // Small glazed fingers below the chair rail.
  for (let i = -45; i < 45; i++) {
    const x = i * .18;
    ctx.fillStyle = gradient(x,0,.18,0,[
      [0,'#bb986f'],[.12,'#efd5ad'],[.28,'#fff3d5'],[.65,'#f5dfbb'],[1,'#d4b188']
    ]);
    ctx.fillRect(x,6.53,.178,1.47);
  }
  ctx.fillStyle = gradient(0,6.47,0,.4,[[0,'#643217ab'],[1,'#84543800']]);
  ctx.fillRect(-8,6.47,16,.4);
  ctx.fillStyle = '#a3301d';
  ctx.fillRect(-8,6.43,16,.065);
  ctx.fillRect(-8,6.36,16,.018);

  // Soft shadows cast by the shelf and tins on the plaster.
  ctx.shadowColor = '#55301de0';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 20;
  ctx.shadowOffsetX = 15;
  ctx.fillStyle = '#6c3826';
  ctx.fillRect(-7.25,5.8,5.96,.06);
  for (let i=0;i<7;i++) {
    const height = i<2 ? .65 : .87;
    ctx.fillRect(-1.96-.63*i,5.78-height,.44,height);
  }
  const texture = new THREE.CanvasTexture(sheet);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function addTileWall(shop, chrome) {
  const wall = new THREE.MeshBasicMaterial({map:wallFinish()});
  put(shop, new THREE.PlaneGeometry(16,8), wall, 0,4,-4.45);
  put(shop, new RoundedBoxGeometry(16,.04,.07,2,.016), chrome, 0,1.47,-4.41);
  const shelf = new RoundedBoxGeometry(6, 0.095, 0.82, 2, 0.03);
  const lacquer = material('#a8261c', 0.26);
  const cream = material('#fff3da', 0.45);
  put(shop, shelf, lacquer, -4.25, 2.18, -4.0);
  put(shop, new THREE.BoxGeometry(6, 0.023, 0.03), chrome, -4.25, 2.18, -3.59);
  const tin = new THREE.CylinderGeometry(.255,.255,1,32);
  for (let i = 0; i < 7; i++) {
    const x = -1.7 - .63*i;
    const height = i < 2 ? .68 : .91;
    put(shop, tin, i % 3 ? cream : lacquer, x, 2.23+height/2, -3.98).scale.y = height;
    put(shop, tin, lacquer, x, 2.23+height, -3.98).scale.set(1.06,.09,1.06);
    put(shop, tin, chrome, x, 2.28, -3.98).scale.set(1.02,.032,1.02);
    put(shop, tin, i % 3 ? lacquer : cream, x, 2.23+height*.53, -3.98).scale.set(1.01,.12,1.01);
  }
}

function addPastryBoxes(shop) {
  const card = material('#e9d6af', 0.77);
  const lid = material('#f3e6c9', 0.74);
  const ink = material('#a53d33', 0.62);
  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = 256;
  textureCanvas.height = 64;
  const context = textureCanvas.getContext('2d');
  context.fillStyle = '#f3e6c9';
  context.fillRect(0, 0, 256, 64);
  context.fillStyle = '#a53d33';
  for (let stripe = 2; stripe < 256; stripe += 18) {
    context.fillRect(stripe, 0, 6, 64);
  }
  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const striped = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.74 });
  const lidMaterials = [striped, striped, lid, card, striped, striped];

  let base = 0;
  const stack = new THREE.Group();
  stack.position.set(-2.55, 0, -2.35);
  stack.scale.setScalar(1.24);
  shop.add(stack);
  const boxes = [
    { width: 1.36, depth: 0.97, height: 0.23, offset: 0, angle: -0.09 },
    { width: 1.22, depth: 0.87, height: 0.20, offset: 0.04, angle: 0.05 },
    { width: 1.04, depth: 0.73, height: 0.17, offset: -0.055, angle: -0.19 },
  ];
  for (const { width, depth, height, offset, angle } of boxes) {
    const box = new THREE.Group();
    box.position.set(offset, base, 0);
    box.rotation.y = angle;
    stack.add(box);
    put(box, new RoundedBoxGeometry(width, height, depth, 2, 0.012), card, 0, height / 2, 0);
    put(box, new THREE.BoxGeometry(width + 0.042, 0.078, depth + 0.042),
      lidMaterials, 0, height - 0.025, 0);
    base += height + 0.014;
  }
  const top = stack.children.at(-1);
  put(top, new THREE.BoxGeometry(0.145, 0.004, 0.774), ink, -0.12, 0.185, 0);
  put(top, new THREE.BoxGeometry(0.145, 0.181, 0.004), ink, -0.12, 0.09, 0.388);
}

function addUtensils(shop, chrome) {
  const holder = new THREE.Group();
  holder.position.set(1.91, 0, -2.65);
  holder.scale.setScalar(1.36);
  shop.add(holder);
  const ceramic = new THREE.MeshPhysicalMaterial({
    color: '#c45a4b',
    roughness: 0.27,
    clearcoat: 0.6,
  });
  const profile = [
    [0, 0.006], [0.18, 0.006], [0.205, 0.014], [0.217, 0.035],
    [0.225, 0.12], [0.232, 0.44], [0.227, 0.475], [0.208, 0.479],
    [0.193, 0.46], [0.182, 0.065], [0, 0.065],
  ].map(([radius, height]) => new THREE.Vector2(radius, height));
  put(holder, new THREE.LatheGeometry(profile, 48), ceramic, 0, 0, 0);

  const whiskWire = material('#b1adaa', 0.22, 0.84);
  const placements = [
    { x: -0.08, z: -0.035, tiltX: 0.10, tiltZ: 0.23, scale: 0.91 },
    { x: 0.08, z: 0.04, tiltX: -0.09, tiltZ: -0.25, scale: 1.08 },
  ];
  for (const { x, z, tiltX, tiltZ, scale } of placements) {
    const whisk = new THREE.Group();
    whisk.position.set(x, 0.16, z);
    whisk.rotation.set(tiltX, 0, tiltZ);
    whisk.scale.setScalar(scale);
    holder.add(whisk);
    put(whisk, new THREE.CylinderGeometry(0.031, 0.03, 0.54, 16), chrome, 0, 0.27, 0);
    const profileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.007, 0.5, 0),
      new THREE.Vector3(0.062, 0.62, 0),
      new THREE.Vector3(0.101, 0.76, 0),
      new THREE.Vector3(0.074, 0.86, 0),
      new THREE.Vector3(0, 0.9, 0),
      new THREE.Vector3(-0.074, 0.86, 0),
      new THREE.Vector3(-0.101, 0.76, 0),
      new THREE.Vector3(-0.062, 0.62, 0),
      new THREE.Vector3(-0.007, 0.5, 0),
    ]);
    const loop = new THREE.TubeGeometry(profileCurve, 28, 0.0044, 5, false);
    for (let index = 0; index < 4; index++) {
      put(whisk, loop, whiskWire, 0, 0, 0).rotation.y = index * Math.PI / 4;
    }
  }
}

export function createShop() {
  const shop = new THREE.Group();
  shop.name = 'Dolce Disco backdrop';
  const chrome = material('#c3bebb', 0.22, 0.86);
  addTileWall(shop, chrome);
  addPastryBoxes(shop);
  addUtensils(shop, chrome);
  return shop;
}
