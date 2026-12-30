import * as THREE from 'three';
import { makeTier, contact } from './cake.js';
import { createSection } from './layers.js';
import { createUncoatedTier } from './filling.js';
import { ornament, drizzle, diameters } from './party.js';
import { createBox, baseDepth, innerWidth } from './packaging.js';
import { hasCoating, hex } from './product.js';

function shadow(size, item, id) {
  // Project the actual silhouette onto the icing. A berry casts a wider contact
  // than a topper on a pick; use a short, offset penumbra under each.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=80;
  const brush=canvas.getContext('2d');
  brush.translate(40,40);
  const unit=80/(size*1.34);
  const projected=[];
  const p=new THREE.Vector3();
  const m=new THREE.Matrix4();
  item.updateMatrixWorld(true);
  function sample(pos, matrix){
    for(let i=0; i<pos.count; i+=Math.max(1,Math.floor(pos.count/190))){
      p.fromBufferAttribute(pos,i).applyMatrix4(matrix);
      if(p.y<=size*.5) projected.push([p.x*unit,p.z*unit]);
    }
  }
  item.traverse(child=>{
    if(!child.isMesh)return;
    const pos=child.geometry.attributes.position;
    if(child.isInstancedMesh){
      for(let i=0;i<child.count;i++){
        child.getMatrixAt(i,m);
        sample(pos,m.premultiply(child.matrixWorld));
      }
    }else sample(pos,child.matrixWorld);
  });
  projected.sort((a,b)=>Math.atan2(a[1],a[0])-Math.atan2(b[1],b[0]));
  brush.beginPath();
  if(projected.length>5&&id<12) for(const v of projected)brush.lineTo(...v);
  else brush.arc(0,0,id>=14?3:17,0,2*Math.PI);
  brush.closePath();
  brush.filter='blur(6px)';
  brush.fillStyle='rgba(77,30,18,.48)';
  brush.fill();
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 1.34, size * 1.34),
    new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}),
  );
  mesh.name='contact';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.002;
  return mesh;
}

const tint = value => hex[value] ?? value;

export function compose(d, page, old, previewCoating) {
  const dimensions = d.info.dimensions.map((t) => ({ ...t, height: t.height / 10 }));
  if (page === 1) return createSection(d.shape, d.base, d.recipe, [dimensions[0]]);
  const root = new THREE.Group();
  const reuse = new Map(old?.children.map((obj) => [obj.name, obj]));
  let y = 0;
  for (const [i, { radius, height }] of dimensions.entries()) {
    const spec = {
      shape: d.shape,
      radius,
      height,
      color: tint(d.colors[i]),
      finish: d.finishes[i],
      border: d.borders[i],
      borderColor:tint(d.borderColors?.[i]??d.colors[i]),
      pipes: d.pipes?.[i],
      pipeColors: d.pipeColors?.[i].map(c=>tint(c??d.borderColors[i])),
      base: d.flavors?.[i]?.base ?? d.base,
      cream: d.flavors?.[i]?.cream ?? d.cream,
      recipe: d.recipe,
    };
    const bare = page === 2 && !hasCoating(d, i) &&
      previewCoating !== null && previewCoating !== i;
    const key = 'tier' + i + (bare ? '/bare' : '') + JSON.stringify(spec);
    const tier = reuse.get(key) ?? (bare ? createUncoatedTier(spec) : makeTier(spec));
    if (!reuse.has(key)) tier.add(contact(radius, d.shape));
    tier.name = key;
    tier.userData.tier = i;
    tier.position.y = y;
    root.add(tier);
    y += height;
  }
  if (d.drizzle) {
    const sauce = drizzle(d.shape, dimensions.at(-1).radius,
      d.items.filter(p => (p.tier ?? d.tiers-1) === d.tiers-1),d.pipes?.[d.tiers-1]?.[0] || d.borders[d.tiers-1]);
    sauce.position.y = y;
    root.add(sauce);
  }
  const tops = dimensions.map((_, i) => dimensions.slice(0, i + 1).reduce((h,t) => h+t.height,0));
  const counts = [];
  for (const [index, { id, x, z, tier=d.tiers-1, scale=1 }] of d.items.entries()) {
    // Variant and orientation stay with each sweet while it is dragged.
    const ordinal = counts[id] ?? 0;
    counts[id] = ordinal + 1;
    const seed = 23 + ordinal * 31 + id * 103;
    const key = [id, seed, id >= 12 && page === 4,id===16?d.digit:''].join('/');
    const obj = reuse.get(key) ?? ornament(id, id===0?[1,2,5,4,0,3][ordinal%6]:seed, false,d.digit);
    if (!reuse.has(key)) obj.add(shadow(diameters[id],obj,id));
    obj.userData.arriving=!reuse.has(key);
    obj.userData.item=id;
    obj.userData.index = index;
    obj.userData.tier = tier;
    obj.scale.setScalar(scale*(id<8?.956+.043*Math.cos(seed*.7):1));
    obj.position.set(x, tops[tier], z);
    obj.rotation.y = Math.sin(seed) * (id >= 14 ? 0.24 : Math.PI);
    obj.name = key;
    root.add(obj);
  }
  root.traverse((m) => {
    if (m.isMesh && !m.material.transparent) m.castShadow = m.receiveShadow = true;
  });
  if (page === 4) {
    const scale = d.info.side / (10 * innerWidth);
    const box = createBox(d.info.clearance / (10 * scale), d.box);
    box.scale.setScalar(scale);
    root.add(box);
    root.position.y = baseDepth * scale;
    root.userData.openAt = box.userData.openAt;
    root.userData.wrapAt = box.userData.wrapAt;
  }
  return root;
}
