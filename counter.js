import * as THREE from 'three';

function laminate() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  let seed = 895;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  ctx.fillStyle = '#e9decb';
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 41000; i++) {
    ctx.fillStyle = random() < 0.5 ? '#876a512e' : '#ffffff70';
    ctx.beginPath();
    ctx.ellipse(random()*1024, random()*1024, 0.4 + random()**6 * 3, 0.6 + random(), random()*Math.PI, 0, 2*Math.PI);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(7, 3);
  texture.anisotropy = 4;
  return texture;
}

export function createCounter() {
  const counter = new THREE.Group();
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(28, 12),
    new THREE.MeshStandardMaterial({ map: laminate(), roughness: 0.54 }));
  surface.rotation.x = -Math.PI/2;
  surface.position.z = 1.5;
  counter.add(surface);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.translate(512, 512);
  ctx.scale(128, 128);
  function shade(x, z, radius, stops) {
    const gradient = ctx.createRadialGradient(x,z,0,x,z,radius);
    for (const [offset, alpha] of stops) {
      gradient.addColorStop(offset, 'rgba(53, 22, 16, '+alpha+')');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(-4,-4,8,8);
  }
  shade(0.68,-0.4,2.18, [[0,.42],[.56,.36],[.78,.19],[1,0]]);
  shade(0,0,1.56, [[0,.7],[.48,.52],[.63,.2],[1,0]]);
  shade(0,0,.97, [[0,1],[.84,.96],[.9,.32],[1,0]]);
  shade(-2.46,-2.42,1.25, [[0,.77],[.55,.43],[1,0]]);
  shade(1.91,-2.65,.58, [[0,.85],[.48,.64],[1,0]]);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(8,8),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas), transparent:true, depthWrite:false}));
  shadow.rotation.x = -Math.PI/2;
  shadow.position.y = 0.001;
  counter.add(shadow);
  return counter;
}
