import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const innerWidth = 3.16;
const halfWidth = innerWidth / 2;
const shellWidth = 3.33;
const capDepth = 0.3;
const ribbonOffset = -1.23;
const ribbonWidth = 0.19;
export const baseDepth = 0.24;

function addMesh(group, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function addGroup(parent, name) {
  const group = new THREE.Group();
  group.name = name;
  parent.add(group);
  return group;
}

function createPanelMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = 'rgba(232,244,249,0.05)';
  context.fillRect(0, 0, 256, 256);

  const reflection = context.createLinearGradient(0, 24, 190, 174);
  reflection.addColorStop(0, '#fff4df00');
  reflection.addColorStop(0.13, '#fff7e810');
  reflection.addColorStop(0.24, '#fff7e85a');
  reflection.addColorStop(0.38, '#fff7e84a');
  reflection.addColorStop(0.45, '#fff7e806');
  reflection.addColorStop(0.65, '#fff7e800');
  reflection.addColorStop(0.69, '#fff2d51d');
  reflection.addColorStop(0.77, '#fff2d505');
  reflection.addColorStop(1, '#fff2d500');
  context.fillStyle = reflection;
  context.fillRect(0, 0, 256, 256);
  const edge = context.createLinearGradient(0, 0, 256, 0);
  for (const [p, c] of [
    [0, '#72544172'],
    [0.008, '#fffafaeb'],
    [0.021, '#fffafa42'],
    [0.055, '#ffffff00'],
    [0.913, '#ffffff00'],
    [0.978, '#fffafa61'],
    [0.99, '#61412d80'],
    [1, '#fffafaef'],
  ])
    edge.addColorStop(p, c);
  context.fillStyle = edge;
  context.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function capLettering() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  context.font = '116px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.fillStyle = '#b83227';
  context.fillText('Nuv\u00e9', 256, 101);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createWordmark(height) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 1024;
  const context = canvas.getContext('2d');
  const ribbon = context.createLinearGradient(0, 0, canvas.width, 0);
  ribbon.addColorStop(0, '#94291f');
  ribbon.addColorStop(0.48, '#b83227');
  ribbon.addColorStop(1, '#94291f');
  context.fillStyle = ribbon;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#f4d76a';
  context.fillRect(3, 0, 1.5, canvas.height);
  context.fillRect(canvas.width - 4.5, 0, 1.5, canvas.height);

  const pixelsPerUnit = canvas.height / height;
  context.font = `italic ${Math.round(canvas.width * 0.65)}px Georgia, serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#eae5db';
  const marks = Math.max(1,Math.round(height/1.7));
  context.translate(canvas.width/2,canvas.height/(2*marks));
  context.rotate(-Math.PI/2);
  for(let i=0;i<marks;i++){
    context.fillText('Nuvé',-i*canvas.height/marks,0,Math.min(pixelsPerUnit*.56,.78*canvas.height/marks));
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function ribbonSurface(points, baseWidth, axis, { closed = false, twists = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    closed,
  );
  const across = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const segments = 52;
  const strips = 14;
  const positions = [];
  const uvs=[];
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    across.copy(axis).addScaledVector(tangent, -axis.dot(tangent)).normalize();
    across.applyAxisAngle(tangent, twists * Math.sin(t * Math.PI * 2));
    normal.crossVectors(tangent, across).normalize();
    const width =
      baseWidth *
      (closed ? 0.48 + 0.52 * Math.sin(Math.PI * t) ** 0.53 : 0.53 + 0.47 * Math.sin((t * Math.PI) / 2));
    for (let j = 0; j <= strips; j++) {
      const u = Math.sin((j / strips - .5) * Math.PI);
      const hem=.0038*Math.exp(-Math.pow((Math.abs(u)-.962)/.035,2));
      const vertex = point
        .clone()
        .addScaledVector(across, (u * width) / 2)
        .addScaledVector(normal, hem + 0.023 * (1 - u * u)+.012*Math.cos(u*7+t*3)*(1-Math.sin(Math.PI*t)));
      if (i === segments && !closed) vertex.addScaledVector(tangent, -0.075 * (1 - Math.abs(u)));
      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push((u+1)*.5,t);
      if (i === 0 || j === 0) continue;
      const k = i * (strips + 1) + j;
      indices.push(k - strips - 2, k - strips - 1, k, k - strips - 2, k, k - 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addBow(box, height, satin) {
  const bow = addGroup(box, 'bow');
  bow.position.set(ribbonOffset+.06, height + capDepth + 0.014, 0.23);
  const loopPairs = [
    [
      [0, 0.1, 0],
      [-0.28, 0.28, -0.12],
      [-0.48, 0.43, -0.15],
      [-0.61, 0.22, -0.19],
      [-0.35, 0.085, -0.08],
    ],
    [
      [0, 0.1, 0],
      [0.32, 0.32, -0.04],
      [0.63, 0.38, 0.11],
      [0.71, 0.2, 0.145],
      [0.45, 0.076, 0.058],
    ],
  ];
  for (const path of loopPairs) {
    addMesh(
      bow,
      ribbonSurface(path, 0.34, new THREE.Vector3(0, 0, 1), { closed: true, twists: 0.62 }),
      satin,
    );
  }
  const tails = [
    [
      [-0.04, 0.095, 0.005],
      [-0.15, 0.08, 0.29],
      [-0.3, 0.038, 0.59],
      [-0.33, 0.12, 1.01],
      [-0.26, 0.046, 1.37],
      [-0.29, -0.08, 1.48],
    ],
    [
      [0.04, 0.095, 0.005],
      [0.18, 0.12, 0.17],
      [0.4, 0.046, 0.36],
      [0.69, 0.045, 0.49],
      [0.91, 0.14, 0.74],
      [1.1, 0.038, 1.04],
    ],
  ];
  for (const path of tails) {
    addMesh(bow, ribbonSurface(path, 0.235, new THREE.Vector3(1, 0, 0), { twists: 0.38 }), satin);
  }
  const knot = addMesh(bow, new RoundedBoxGeometry(0.21, 0.188, 0.31, 3, 0.074), satin, 0, 0.112, 0.026);
  knot.rotation.z = -0.16;
  knot.rotation.y = 0.12;
  const cord=addMesh(bow,new RoundedBoxGeometry(.113,.207,.324,3,.047),satin,0,.114,.027);
  cord.rotation.z=.17;
}

function windowFrame(height) {
  const extent = innerWidth / 2;
  const radius = Math.min(height * 0.16, 0.22);
  const sill = Math.min(height * 0.17, 0.19);
  const left = -extent + 0.16;
  const right = extent - 0.16;
  const top = height - sill;
  const shape = new THREE.Shape();
  shape.moveTo(-extent, 0);
  shape.lineTo(extent, 0);
  shape.lineTo(extent, height);
  shape.lineTo(-extent, height);
  shape.closePath();
  const opening = new THREE.Path();
  opening.moveTo(left + radius, sill);
  opening.quadraticCurveTo(left, sill, left, sill + radius);
  opening.lineTo(left, top - radius);
  opening.quadraticCurveTo(left, top, left + radius, top);
  opening.lineTo(right - radius, top);
  opening.quadraticCurveTo(right, top, right, top - radius);
  opening.lineTo(right, sill + radius);
  opening.quadraticCurveTo(right, sill, right - radius, sill);
  opening.closePath();
  shape.holes.push(opening);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.017,
    bevelEnabled: true,
    bevelSize: 0.007,
    bevelThickness: 0.004,
    bevelSegments: 1,
    curveSegments: 6,
  });
}

function fibreMap(){
  const pixels=new Uint8Array(128*128);
  let seed=371;
  for(let i=0;i<pixels.length;i++){
    seed=seed*48271%2147483647;
    pixels[i]=125+(i%2 ? 24 : -24)+17*Math.cos(i*.31)+(seed%21);
  }
  const tex=new THREE.DataTexture(pixels,128,128,THREE.RedFormat);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;
  tex.generateMipmaps=true;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.needsUpdate=true;
  return tex;
}
export function createBox(height, design = 0) {
  const box = new THREE.Group();
  box.name = 'gift box';
  const windowBox = design === 0;
  const seam = new THREE.MeshBasicMaterial({
    color: 0xfff7ed,
    transparent: true,
    opacity: 0.29,
    depthWrite: false,
  });
  const film = new THREE.MeshPhysicalMaterial({
    map: createPanelMap(),
    roughness:.16,
    clearcoat:.95,
    clearcoatRoughness:.09,
    envMapIntensity:1.6,
    specularIntensity:1,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  // PET reflections increase at grazing angles, even on a transparent panel.
  film.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float fresnelFilm=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
      diffuseColor.a=clamp(diffuseColor.a+.26*fresnelFilm,0.,.57);
      outgoingLight += vec3(.17,.155,.13)*fresnelFilm;
      #include <opaque_fragment>`);
  };
  film.forceSinglePass=true;
  const weave=fibreMap();
  const satin = new THREE.MeshPhysicalMaterial({
    color: 0xb83227,
    roughness: 0.47,
    sheen: 0.43,
    sheenColor: 0xffb484,
    sheenRoughness: 0.47,
    anisotropy: 0.58,
    anisotropyRotation: Math.PI / 2,
    clearcoat: 0.045,
    bumpMap:weave,
    bumpScale:.0018,
    side: THREE.DoubleSide,
  });
  const board = new THREE.MeshStandardMaterial({ color: 0xeae5db, roughness: 0.7,bumpMap:weave,bumpScale:.002 });
  const foil = new THREE.MeshStandardMaterial({ color: 0xf4d76a, roughness: 0.38, metalness: 0.18 });
  addMesh(
    box,
    new RoundedBoxGeometry(shellWidth, baseDepth, shellWidth, 3, 0.038),
    board,
    0,
    -baseDepth / 2,
  );
  addMesh(
    box,
    new RoundedBoxGeometry(shellWidth + 0.002, 0.013, shellWidth + 0.002, 3, 0.006),
    foil,
    0,
    -0.181,
  );

  const walls = addGroup(box, 'walls');
  const foldWidth = 0.038;
  const wallFace = new THREE.PlaneGeometry(innerWidth - foldWidth, height);
  const foldFace = new THREE.PlaneGeometry(foldWidth * Math.SQRT2, height);
  const fineSeam = new THREE.PlaneGeometry(0.013, height);
  const frame = windowBox ? windowFrame(height) : null;
  const crease=new THREE.MeshStandardMaterial({color:0xc5ae90,roughness:.92});
  const welt=new THREE.BoxGeometry(.009,height,.008);
  const fillet=new RoundedBoxGeometry(innerWidth-.06,.017,.016,1,.005);
  for (const [index, name] of ['front', 'right', 'back', 'left'].entries()) {
    const wall = addGroup(walls, name);
    wall.rotation.y = (index * Math.PI) / 2;
    addMesh(wall, wallFace, film, 0, height / 2, halfWidth);
    const fold = addMesh(wall, foldFace, film, halfWidth - 0.01, height / 2, halfWidth - 0.012);
    fold.rotation.y = Math.PI / 4;
    addMesh(wall, fineSeam, seam, halfWidth - 0.026, height / 2, halfWidth + 0.001);
    if (frame) {
      addMesh(wall, frame, board, 0, 0, halfWidth + 0.015);
      for(const sign of [-1,1])addMesh(wall,welt,crease,sign*(halfWidth-.073),height/2,halfWidth+.033);
      addMesh(wall,fillet,foil,0,.064,halfWidth+.034);
      if(index===2){
        const tab=addMesh(wall,new RoundedBoxGeometry(.65,.21,.024,2,.01),board,0,height-.081,halfWidth+.041);
        tab.rotation.x=-.04;
      }
    }else{
      addMesh(wall,fillet,foil,0,.016,halfWidth+.01);
    }
  }

  const lid = addGroup(box, 'lid');
  lid.position.y = height;
  const lacquer = new THREE.MeshStandardMaterial({color:0xb83227,roughness:.43});
  if (windowBox) {
    const rim = windowFrame(innerWidth);
    const top = addMesh(lid,rim,board,0,capDepth,halfWidth);
    top.rotation.x=-Math.PI/2;
    const pane=addMesh(lid,new THREE.PlaneGeometry(innerWidth,innerWidth),film,0,capDepth-.008);
    pane.rotation.x=-Math.PI/2;
    for(let i=0;i<4;i++){
      const panel=addGroup(lid,'paper edge');panel.rotation.y=i*Math.PI/2;
      addMesh(panel,new RoundedBoxGeometry(shellWidth,capDepth,.105,2,.014),board,0,capDepth/2,shellWidth/2-.052);
      addMesh(panel,new THREE.BoxGeometry(shellWidth,.019,.009),lacquer,0,.04,shellWidth/2+.002);
    }
    addMesh(lid,new RoundedBoxGeometry(shellWidth-.04,.042,.20,2,.01),board,0,capDepth+.018,0);
    const grip=new THREE.Shape();
    grip.moveTo(-.53,0);grip.bezierCurveTo(-.51,.44,.51,.44,.53,0);
    grip.lineTo(.36,0);grip.bezierCurveTo(.32,.225,-.32,.225,-.36,0);grip.closePath();
    addMesh(lid,new THREE.ExtrudeGeometry(grip,{depth:.035,bevelThickness:.005,bevelSize:.005,bevelSegments:2}),lacquer,0,capDepth,-.01);
  } else {
    const clearTop = addMesh(lid, new THREE.PlaneGeometry(shellWidth, shellWidth), film, 0, capDepth);
    clearTop.rotation.x = -Math.PI / 2;
    const lip = new RoundedBoxGeometry(shellWidth, 0.096, 0.057, 2, 0.019);
    const upperWall = new THREE.PlaneGeometry(shellWidth - 0.05, capDepth);
    for (let i = 0; i < 4; i++) {
      const side = addGroup(lid, 'clear cap edge');
      side.rotation.y = (Math.PI / 2) * i;
      addMesh(side, lip, board, 0, 0.053, shellWidth / 2 - 0.025);
      addMesh(side, upperWall, film, 0, capDepth / 2, shellWidth / 2 - 0.018);
      addMesh(
        side,
        new THREE.BoxGeometry(shellWidth, 0.012, 0.035),
        lacquer,
        0,
        capDepth,
        shellWidth / 2 - 0.017,
      );
    }
    addMesh(
      lid,
      new RoundedBoxGeometry(0.96, 0.204, 0.067, 3, 0.031),
      board,
      0,
      0.137,
      shellWidth / 2 - 0.031,
    );
  }
  const print = new THREE.MeshBasicMaterial({ map: capLettering(), transparent: true });
  addMesh(
    lid,
    new THREE.PlaneGeometry(0.75, 0.188),
    print,
    0,
    windowBox ? 0.173 : 0.146,
    shellWidth / 2 + 0.006,
  );

  const ribbons = addGroup(box, 'ribbons');
  const front = satin.clone();
  front.roughness=.55;
  front.sheen=.22;
  front.specularIntensity=.42;
  front.color.set(0xffffff);
  front.map = createWordmark(height);
  const runs = [
    [-baseDepth + 0.014, 0.006],
    [-0.03, 0.013],
    [0.08, -0.011],
    [height - 0.1, -0.024],
    [height + 0.023, 0.009],
    [height + capDepth - 0.018, 0.009],
  ];
  const verticalRibbon = new THREE.PlaneGeometry(ribbonWidth, 1, 6, 46);
  const vertices = verticalRibbon.getAttribute('position');
  const uv = verticalRibbon.getAttribute('uv');
  const ribbonSteps=47;
  for (let row = 0; row < ribbonSteps; row++) {
    const y=THREE.MathUtils.lerp(runs.at(-1)[0],runs[0][0],row/(ribbonSteps-1));
    const i=Math.max(1,runs.findIndex(p=>p[0]>=y-.0001));
    const offset=THREE.MathUtils.lerp(runs[i-1][1],runs[i][1],(y-runs[i-1][0])/(runs[i][0]-runs[i-1][0]));
    for (let column = 0; column < 7; column++) {
      const index = row * 7 + column;
      vertices.setY(index, y);
      vertices.setZ(index, offset + 0.012 * Math.sin((Math.PI * column) / 6));
      uv.setY(index, (y + baseDepth) / (height + baseDepth + capDepth));
    }
  }
  verticalRibbon.computeVertexNormals();
  const frontRibbon = addMesh(ribbons, verticalRibbon, front, ribbonOffset, 0, shellWidth / 2);
  const backRibbon = addMesh(ribbons, verticalRibbon.clone(), satin, ribbonOffset, 0, -shellWidth / 2);
  backRibbon.rotation.y = Math.PI;
  const topRibbon = addMesh(
    lid,
    new THREE.PlaneGeometry(ribbonWidth, shellWidth + 0.015),
    satin,
    ribbonOffset,
    capDepth + 0.009,
  );
  topRibbon.rotation.x = -Math.PI / 2;
  addBow(lid, 0, satin);
  if(windowBox){
    ribbons.visible=topRibbon.visible=lid.getObjectByName('bow').visible=false;
  }else{
    const seal=addMesh(lid,new THREE.CylinderGeometry(.132,.132,.04,40),foil,ribbonOffset,.14,shellWidth/2+.045);
    seal.rotation.x=Math.PI/2;
    const ring=addMesh(lid,new THREE.TorusGeometry(.109,.006,6,40),board,ribbonOffset,.14,shellWidth/2+.068);
  }
  const original=vertices.array.slice();
  const curveRibbon=(ribbon,amount)=>{
    const attribute=ribbon.geometry.attributes.position;
    let y=-baseDepth+.018,z=.009,x=0;
    const spacing=(height+capDepth+baseDepth-.032)/(ribbonSteps-1);
    for(let row=ribbonSteps-1;row>=0;row--){
      const t=1-row/(ribbonSteps-1);
      // Successive segments follow a travelling bend, keeping the fabric anchored to the board.
      const flex=THREE.MathUtils.smoothstep(amount*1.45+t*.45-.45,0,1);
      const pitch=flex*(Math.PI*.5-.04*Math.sin(3*t*Math.PI));
      const turn=flex*(.65+1.22*THREE.MathUtils.smoothstep(t,.08,.68)-.91*THREE.MathUtils.smoothstep(t,.72,1));
      if(row<ribbonSteps-1){
        y+=Math.cos(pitch)*spacing;
        // Turn the free end across the counter, keeping the strip's arc length.
        z+=Math.sin(pitch)*spacing*Math.cos(turn);
        x+=Math.sin(pitch)*spacing*Math.sin(turn);
      }
      for(let column=0;column<7;column++){
        const k=row*7+column;
        attribute.setXYZ(k,original[3*k]*Math.cos(turn)+x,
          THREE.MathUtils.lerp(original[3*k+1],y,Math.min(1,amount*6)),
          z-original[3*k]*Math.sin(turn)+original[3*k+2]*(1-flex)+.009*Math.cos(column*1.08)*flex);
      }
    }
    attribute.needsUpdate=true;
    ribbon.geometry.computeVertexNormals();
    ribbon.geometry.computeBoundingSphere();
  };

  box.userData.openAt = (progress) => {
    const t = THREE.MathUtils.clamp(progress, 0, 1);
    const relax = THREE.MathUtils.smoothstep(t, 0, 0.45);
    const travel = THREE.MathUtils.smoothstep(t, 0.14, 0.77);
    const setDown = THREE.MathUtils.smoothstep(t, 0.72, 1);
    const lift = THREE.MathUtils.smoothstep(t, 0.12, 0.41);
    lid.position.set(
      -3.69 * travel,
      THREE.MathUtils.lerp(height + 0.32 * lift, -baseDepth, setDown),
      -0.76 * travel,
    );
    lid.rotation.x = -0.12 * Math.sin(travel * Math.PI);
    lid.rotation.y = -0.14 * travel;
    curveRibbon(frontRibbon,relax);
    curveRibbon(backRibbon,relax);
  };
  // Lower the sleeve over the board, seat the cap, then draw the ribbon taut.
  box.userData.wrapAt = (t) => {
    const ease = THREE.MathUtils.smoothstep;
    const sleeve = ease(t, 0.08, 0.5),
      cap = ease(t, 0.43, 0.82);
    walls.position.y = (height + 3) * (1 - sleeve);
    const relax = 1 - ease(t, 0.72, 0.99);
    curveRibbon(frontRibbon,relax);
    curveRibbon(backRibbon,relax);
    lid.position.y = height + (height + 3.8) * (1 - cap);
    const bow = lid.getObjectByName('bow');
    const pull=ease(t,.76,.965);
    const spring=Math.sin(Math.PI*ease(t,.875,1));
    bow.scale.set(pull*(1+.052*spring),Math.sqrt(pull)*(1+.16*spring),pull);
    bow.rotation.y=.38*(1-pull)-.04*spring;
    lid.position.y-=.027*Math.sin(Math.PI*ease(t,.815,.88));
  };
  return box;
}
