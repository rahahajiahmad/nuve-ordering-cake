import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createShop } from './shop.js';
import { createCounter } from './counter.js';
import { createStand } from './stand.js';
import { catalog, modelFor, quantities } from './models.js';

import { pickupCounter } from './pickup.js';

import { stepper, release } from './preview.js';

const canvas = document.querySelector('canvas');
const boot = document.querySelector('#boot');
canvas.addEventListener('webglcontextcreationerror', () => {
 boot.textContent='مرورگر نتوانست نمای سه‌بعدی را اجرا کند. پشتیبانی WebGL را بررسی کنید.';
});
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 45);
camera.position.set(1.3, 2.8, 7);
camera.lookAt(0, 1.1, 0);

const room = new RoomEnvironment();
const pmrem = new THREE.PMREMGenerator(renderer);
const reflection = pmrem.fromScene(room, 0.025);
room.dispose();
pmrem.dispose();

function studio(shadows = true) {
  const scene = new THREE.Scene();
  scene.environment = reflection.texture;
  scene.environmentIntensity = 0.28;
  const key = new THREE.DirectionalLight(0xffebd5, 1.65);
  key.position.set(-5, 6, 3);
  key.castShadow = shadows;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 4, bottom: -1, near: 0.1, far: 15 });
  key.shadow.normalBias = 0.008;
  key.shadow.bias = -0.00025;
  key.shadow.radius = 4;
  key.shadow.intensity = 0.64;
  const rim = new THREE.DirectionalLight(0xd1ebff, 0.72);
  rim.position.set(4, 3, -6);
  scene.add(key, rim, new THREE.HemisphereLight(0xfff6ed, 0xffd5c4, 0.37));
  return scene;
}

const query = new URLSearchParams(location.search);
if (!query.size || query.get('demo') === 'studio' || query.get('demo') === 'weight') {
  const { openStudio } = await import('./studio.js');
  openStudio(renderer, studio(), query);
} else if (query.has('gallery')) {
  const { gallery } = await import('./gallery.js');
  boot.remove();
  await gallery(renderer, studio());
} else {
  showModel();
}

boot.remove();

function showModel() {
  const requested = query.get('demo') || 'cake';
  const demo = requested === 'shapes' ? 'shape' : requested;
  const category = catalog.find(([key]) => key === demo);
  const option = Number(query.get('option') ?? 0);
  const index = category?.[2][option] ? option : 0;
  const shop = studio(false);
  shop.background = new THREE.Color(0xeee4d7);
  const boxed = demo === 'box';
  if (boxed) shop.add(pickupCounter());
  else shop.add(createShop(), createCounter());
  const scene = studio();
  let parent = scene;
  if (!boxed) {
    const stand = createStand();
    scene.add(stand);
    parent = stand.getObjectByName('turntable');
  }
  const limits = quantities(demo, index);
  const requestedCount = Number(query.get('count'));
  const amount =
    limits &&
    Number.isInteger(requestedCount) &&
    requestedCount >= limits[0] &&
    requestedCount <= limits[2]
      ? requestedCount
      : limits?.[1];
  function place(count) {
    const object = modelFor(demo, index, count);
    if (demo === 'topper')
      object.scale.setScalar(
        1.4 / Math.max(...new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3()).toArray()),
      );
    if (!boxed) object.position.y = 0.829;
    parent.add(object);
    return object;
  }
  let model = place(amount);
  const target = new THREE.Vector3(0, 1.1, 0);
  if (demo !== 'scene') {
    const box = new THREE.Box3().setFromObject(model);
    target.y = demo === 'tiers' ? 1.43 : box.max.y * 0.5;
    if (boxed) {
      target.x = -0.14;
      camera.position.x = 2.65;
    }
    camera.position.y = target.y + (demo === 'shape' ? 6 : boxed ? 1.65 : demo === 'topper' ? 4.5 : 2.5);
    camera.lookAt(target);
    const label = category?.[2][index] ?? 'کیک Nuvé';
    canvas.setAttribute('aria-label', label);
    const back = document.createElement('a');
    back.href = '?gallery#' + demo;
    back.className = 'gallery-link';
    back.textContent = 'گالری Nuvé';
    document.body.append(back);
    if (limits) {
      const panel = document.createElement('aside');
      panel.className = 'preview-tools';
      panel.append(
        demo === 'tiers' ? 'تعداد طبقات' : label,
        stepper(label, limits, amount, (count) => {
          const next = place(count);
          parent.remove(model);
          release(model);
          model = next;
          query.set('count', count);
          history.replaceState(null, '', '?' + query);
          renderer.render(scene, camera);
        }),
      );
      document.body.append(panel);
    }
  }

  // Cache the defocused shop separately so only the turntable needs live rendering.
  const backdrop = document.createElement('canvas');
  const context = backdrop.getContext('2d');
  backdrop.style.position = 'absolute';
  backdrop.style.zIndex = '-1';
  canvas.before(backdrop);

  function renderScene() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const aspect = width / height;
    const frameHeight = demo === 'box' ? Math.max(5.55, 5.32 / aspect) : Math.max(4.1, 3.87 / aspect);
    camera.aspect = aspect;
    camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(frameHeight / (2 * camera.position.distanceTo(target))),
    );
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 1800 / Math.max(width, height)));
    renderer.setSize(width, height, false);
    renderer.render(shop, camera);
    backdrop.width = canvas.width;
    backdrop.height = canvas.height;
    const blur = Math.min(canvas.width, canvas.height) * (boxed ? 0.013 : 0.005);
    context.filter = 'blur(' + blur + 'px)';
    context.drawImage(canvas, 0, 0);
    context.filter = 'none';
    const focus = context.createLinearGradient(
      0,
      canvas.height * (0.5 + 0.44 / frameHeight),
      0,
      canvas.height * (0.5 + 0.86 / frameHeight),
    );
    focus.addColorStop(0, 'transparent');
    focus.addColorStop(1, 'black');
    context.globalCompositeOperation = 'destination-out';
    context.fillStyle = focus;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'destination-over';
    context.drawImage(canvas, 0, 0);
    context.globalCompositeOperation = 'source-over';
    const sunlight = context.createLinearGradient(0, 0, canvas.width, canvas.width * 0.38);
    for (const [stop, opacity] of [
      [0, 0.38],
      [0.22, 0.28],
      [0.27, 0],
      [0.42, 0],
      [0.45, 0.18],
      [0.48, 0],
      [0.66, 0],
      [0.74, 0.26],
      [1, 0.36],
    ]) {
      sunlight.addColorStop(stop, 'rgba(67,48,51,' + opacity + ')');
    }
    context.fillStyle = sunlight;
    context.fillRect(0, 0, canvas.width, canvas.height);
    renderer.render(scene, camera);
  }
  new ResizeObserver(renderScene).observe(canvas);
  renderer.domElement.addEventListener('webglcontextrestored', renderScene);
}
