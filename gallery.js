import * as THREE from 'three';
import { catalog, modelFor, quantities } from './models.js';
import './gallery.css';
import {toolIcon} from './icons.js';

import { release, stepper } from './preview.js';
export async function gallery(renderer, scene) {
  document.title = 'گالری کیک‌های Nuvé';
  document.body.className = 'gallery';
  const main = document.createElement('main');
  document.body.append(main);
  main.innerHTML =
    '<header><h1><bdi>Nuvé</bdi> گالری کیک</h1><a href="?demo=studio">طراحی کیک</a></header>';
  toolIcon(main.querySelector('header a'),'left');
  const saved=new URLSearchParams(location.search).get('design');
  if(saved)main.querySelector('header a').href='?demo=studio&design='+encodeURIComponent(saved);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 60);
  renderer.setSize(432, 336, false);
  const items = [];
  for (const [key, title, names] of catalog) {
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = title;
    section.id = key;
    section.append(heading);
    main.append(section);
    for (const [index, name] of names.entries()) {
      if (key === 'tiers' && index > 0) continue;
      const link = document.createElement('a');
      link.href = '?demo=' + key + '&option=' + index;
      const image = document.createElement('img');
      image.alt = '';
      link.append(image, key === 'tiers' ? 'تعداد طبقات' : name);
      const card = document.createElement('article');
      card.append(link);
      section.append(card);
      items.push({ key, index, image, card, link, name });
    }
  }

  // A single WebGL context renders each preview once, retaining just the thumbnail.
  function paint({ key, index, image }, count) {
    const object = modelFor(key, index, count);
    scene.add(object);
    const center = new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3());
    camera.position.set(2.6, key === 'shape' ? 11 : 5.5, 10);
    if (key === 'flavors') camera.position.set(0.4, 3.6, 10);
    if (key === 'box') camera.position.set(3.5, 2.6, 10);
    if (key === 'topper') camera.position.set(1.4, 7, 10);
    camera.position.add(center);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    const extent = new THREE.Box3();
    const vertex = new THREE.Vector3();
    object.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const matrix = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
      if (mesh.isInstancedMesh) {
        mesh.computeBoundingBox();
        extent.union(mesh.boundingBox.clone().applyMatrix4(matrix));
        return;
      }
      const position = mesh.geometry.attributes.position;
      for (let i = 0; i < position.count; i++)
        extent.expandByPoint(vertex.fromBufferAttribute(position, i).applyMatrix4(matrix));
    });
    const size = extent.getSize(new THREE.Vector3());
    const focus = extent.getCenter(new THREE.Vector3());
    const half = Math.max((size.x * 7) / 9, size.y) * 0.57;
    camera.left = focus.x - (half * 9) / 7;
    camera.right = focus.x + (half * 9) / 7;
    camera.top = focus.y + half;
    camera.bottom = focus.y - half;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    image.src = renderer.domElement.toDataURL('image/webp', 0.94);
    scene.remove(object);
    release(object);
  }
  for (const item of items) {
    paint(item);
    const { key, index, name, link, card } = item;
    const limits = quantities(key, index);
    if (limits)
      card.append(
        stepper(name, limits, limits[1], (count) => {
          paint(item, count);
          link.href = '?demo=' + key + '&option=' + index + '&count=' + count;
        }),
      );
    await new Promise(requestAnimationFrame);
  }
}
