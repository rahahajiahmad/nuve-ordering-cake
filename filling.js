import * as T from 'three';
import {footprints} from './arrange.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {outline, contact} from './cake.js';
import {ornament, diameters} from './ornaments.js';

const tau = 2 * Math.PI;
const clamp = x => Math.max(0,Math.min(1,x));
const smooth = x => clamp(x)**2 * (3 - 2*clamp(x));
function random(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}
const spongeColors = ['#f4d19a','#86503b','#ae3436','#b2bd6c'];
const creamColors = ['#fff3df','#562819','#bbca81','#f8b7b4','#cc864e'];
const mesh = (geo,opts) => new T.Mesh(geo,new T.MeshStandardMaterial(opts));

// One continuous, tileable height field. Air pockets have a crumbling rim and
// a soft floor, so they retain a highlight even in dark sponge.
let crumb;
function crumbMap(){
  if (crumb) return crumb;
  const n=512, raw=new Float32Array(n*n), pixels=new Uint8Array(n*n*4), rnd=random(7);
  for(let i=0;i<raw.length;i++) raw[i]=.84 + .25*rnd()+.14*rnd();
  for(let i=0;i<13800;i++){
    const x=rnd()*n,z=rnd()*n,rx=.64+4.6*rnd()**5,rz=rx*(.46+.66*rnd());
    const a=rnd()*tau, c=Math.cos(a),s=Math.sin(a), extent=Math.ceil(1.3*Math.max(rx,rz));
    const depth=.18+.36*rnd();
    for(let u=-extent;u<=extent;u++) for(let v=-extent;v<=extent;v++){
      const dx=Math.floor(x)+u-x,dz=Math.floor(z)+v-z;
      const d=Math.hypot((dx*c+dz*s)/rx,(dz*c-dx*s)/rz)*(.89+.25*rnd());
      const k=((Math.floor(z)+v)&511)*n+((Math.floor(x)+u)&511);
      raw[k]*=1-depth*(1-smooth((d-.15)/.74))+.135*Math.exp(-((d-.92)**2)*36);
    }
  }
  for(let i=0;i<raw.length;i++){
    const k=i*4,v=raw[i];
    pixels[k]=255*clamp(v);
    pixels[k+1]=255*clamp(v**1.17);
    pixels[k+2]=255*clamp(v**1.42);
    pixels[k+3]=255;
  }
  crumb=new T.DataTexture(pixels,n,n);
  crumb.wrapS=crumb.wrapT=T.RepeatWrapping;
  crumb.generateMipmaps=true;
  crumb.minFilter=T.LinearMipmapLinearFilter;
  crumb.magFilter=T.LinearFilter;
  crumb.anisotropy=4;
  crumb.needsUpdate=true;
  return crumb;
}

// Sweep closed rings from the middle of the upper surface down the sides.
// Each point retains its real distance along the pastry outline, including
// the cleft of the heart, during the spreading motion.
function layer(shape,radius,flavor,cream=false){
  const edge=outline(shape,radius), cols=144;
  const rings=cream?56:20, pos=[],rgb=[],uv=[],idx=[], path=[];
  const height=cream?.107:.224;
  const profiles=cream?[[.991,.95],[1,.78],[1.003,.26],[.994,-.06]]:
    [[.996,.964],[1,.91],[1.002,.61],[1,.14],[.997,.035],[.986,0]];
  for(let j=0;j<=rings+profiles.length;j++){
    const side=j>rings;
    const [r,h]=side?profiles[j-rings-1]:[j/rings*.977,1];
    for(let i=0;i<=cols;i++){
      const u=i/cols,a=tau*u;
      if(!j)path.push(edge.point(u));
      const p=path[i],turn=r*4.75-u+.023*Math.sin(a*3);
      const wobble=.006*Math.sin(a*9)+.004*Math.sin(a*21)+.002*Math.sin(a*35+h*5);
      const f=r*(1+wobble),x=p.x*f,z=p.z*f;
      const stroke=.004*Math.cos(turn*tau)+.002*Math.sin(turn*tau*2)+.00085*Math.sin(turn*tau*5);
      const relief=cream?stroke*smooth(r*6)*(1-smooth((r-.92)*16))+.002*Math.sin(9*x+6*z):
        .0026*Math.sin(14*x+8*z)+.002*Math.cos(25*z-7*x);
      pos.push(x,height*h+Math.max(0,h)*(relief+wobble*r**3*.67),z);
      const toast=cream?.02*r**5:(.23+.055*Math.sin(13*a)+.045*Math.sin(19*a))*smooth((r-.86)*8)+
        (side?.09+.04*Math.sin(a*16+h*6):0);
      rgb.push(1-toast*.66,1-toast*1.26,1-toast*1.76);
      if(side)uv.push(u*edge.length*.8,h*height*.8);
      else uv.push(x*.8,z*.8);
      if(j && i){
        const k=j*(cols+1)+i;
        idx.push(k-cols-2,k,k-1,k-cols-2,k-cols-1,k);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const texture=crumbMap().clone();
  const obj=mesh(geo,{color:(cream?creamColors:spongeColors)[flavor],vertexColors:true,
    roughness:cream?([1,4].includes(flavor)?.36:.56):.94,
    map:cream?null:texture,bumpMap:texture,bumpScale:cream?.00045:.006});
  if(cream){
    let last;
    obj.userData.spread=t=>{
      if(last===t)return;
      last=t;
      obj.visible=t>0;
      const attr=geo.attributes.position;
      for(let j=0;j<=rings+profiles.length;j++){
        const r=Math.min(1,j/rings);
        for(let i=0;i<=cols;i++){
          const k=j*(cols+1)+i,turn=r*4.75-i/cols;
          const passage=Math.floor(turn+.5)+i/cols;
          const arrival=(passage+.49*Math.abs(r*4.75-passage))*.137;
          const deposit=smooth((t-arrival)*10);
          const crest=.034*Math.exp(-((t-arrival-.112)**2)*360)*smooth(7*r);
          const y=pos[k*3+1]+(1-smooth((t-.72)*3.6))*.037*Math.cos(turn*tau)*smooth(6*r);
          attr.setY(k,-.043+(y+.043+crest)*deposit);
        }
      }
      attr.needsUpdate=true;
      geo.computeVertexNormals();
    };
  }
  return obj;
}

const widths=[.292,.235,.138,.165,.162,.085,.139,.095,.125,.144];

function strawberryCut(variant) {
  const segments = 40;
  const half = variant % 3 === 0;
  const depth = half ? .068 : .028;
  const positions = [], colors = [], indices = [];
  const core = new T.Color('#ed9c8b'), flesh = new T.Color('#d72b37');
  const edge = new T.Color('#ae1827'), skin = new T.Color('#901322');
  const color = new T.Color();
  // The cut face is flat. The outer rows curve down into the skin.
  const rings = [
    [.001, depth], [.23, depth], [.48, depth], [.76, depth],
    [.91, depth], [1, depth], [.83, depth * .36], [.43, .002], [.001, 0],
  ];
  rings.forEach(([radius, y], row) => {
    for (let j = 0; j <= segments; j++) {
      const angle = j * tau / segments;
      const taper = .78 + .30 * Math.cos(angle);
      const ripple = 1 + .025 * Math.cos(7 * angle);
      const width = half ? .108 : .089;
      const length = half ? .145 : .112;
      const x = radius * Math.sin(angle) * taper;
      const z = radius * Math.cos(angle);
      positions.push(width * x * ripple, y, length * z * ripple);
      if (row >= 6) color.copy(skin).multiplyScalar(.91 + .09 * Math.cos(angle * 13 + row));
      else if (row >= 4) color.copy(flesh).lerp(edge, row === 5 ? 1 : .64);
      else {
        const pith = 1 - smooth(Math.hypot(x / .19, (z - .11) / .49));
        const fibers = .05 * (1 + Math.cos(11 * angle + radius * 7)) * radius;
        color.copy(flesh).lerp(core, clamp(pith * .64 + fibers));
      }
      colors.push(color.r, color.g, color.b);
      if (row && j) {
        const i = row * (segments + 1) + j;
        indices.push(i - segments - 2, i - 1, i, i - segments - 2, i, i - segments - 1);
      }
    }
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(geometry, { vertexColors: true, roughness: .49 });
}

function portion(id,variant){
  if(id===0)return strawberryCut(variant);
  const kind=[-1,3,1,2,-1,5][id];
  if(kind>=0){
    const piece=ornament(kind,variant);
    const k=widths[id]/diameters[kind];
    piece.scale.set(k,k*([2,3].includes(id)?.81:1),k);
    return piece;
  }
  const rnd=random(714+variant);
  if(id===4||id===9){
    const mango=id===4;
    const geo=new RoundedBoxGeometry(.12,mango?.089:.049,.087,2,mango?.021:.006);
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      p.setXYZ(i,x+z*.24,y*(1+x*4)+.043,z*(1-y*3));
    }
    geo.computeVertexNormals();
    return mesh(geo,{color:mango?'#ffae16':'#f5dfad',roughness:mango?.31:.53});
  }
  const g=new T.Group(), nut=id===6, pistachio=id===7;
  const geo=new T.IcosahedronGeometry(1,nut?1:0);
  const mat=new T.MeshStandardMaterial({color:nut?'#b77539':pistachio?'#95ac36':'#ce8c43',roughness:.86});
  const count=nut?8:pistachio?3:6;
  const chunks=new T.InstancedMesh(geo,mat,count),part=new T.Object3D();
  for(let i=0;i<count;i++){
    const scale=.016+.015*rnd(),a=i*tau/count;
    part.position.set(.032*Math.cos(a),.013+.015*rnd(),.029*Math.sin(a));
    part.scale.set(scale*(pistachio?1.42:1),scale*(pistachio?.35:.91),scale*(pistachio?.41:1));
    part.rotation.set(.4*rnd(),a+.5*rnd(),rnd()*.4);
    part.updateMatrix();
    chunks.setMatrixAt(i,part.matrix);
    chunks.setColorAt(i,new T.Color().setScalar(.69+.66*rnd()));
  }
  g.add(chunks);
  return g;
}

export function ingredient(id){
  const sample=new T.Group(), n=id>=5?5:3;
  for(let i=0;i<n;i++){
    const part=portion(id,i);
    const a=i*tau/n, r=n===1?0:widths[id]*(n===2?.32:n===3?.45:.67);
    part.position.set(r*Math.cos(a),i*.01,r*Math.sin(a));
    part.rotation.set(.24+i*.08,a+.4,0);
    sample.add(part);
  }
  return sample;
}

// Candidates are normalized. Test the whole footprint against the nearest
// edge, including the heart's cleft, before choosing a physical piece.
const fields=new Map();
function field(shape){
  if(fields.has(shape))return fields.get(shape);
  const points=[],rnd=random(393+shape);
  for(let i=0;i<2100;i++){
    const x=(rnd()-.5)*2.22,z=(rnd()-.5)*2;
    const clearance=footprints[shape].signed(x,z);
    if(clearance>0)points.push({x,z,clearance});
  }
  fields.set(shape,points);
  return points;
}
export function distribute(ids,shape,radius,prior){
  if(!ids.length)return [];
  const R=.954*radius, area=footprints[shape].area*R*R;
  const candidates=field(shape);
  const order=[...ids].sort((a,b)=>widths[b]-widths[a]||a-b);
  const weights=ids.reduce((sum,i)=>sum+widths[i],0);
  const targets=Array(10).fill(0);
  for(const id of ids){
    const d=widths[id];
    const quota=area*.42*d/weights/(Math.PI*.25*d*d);
    // A handful of nuts covers less surface than a layer of fruit slices.
    targets[id]=Math.max(1,Math.min(Math.ceil(54/ids.length),Math.round(quota)));
  }
  if(prior?.shape===shape&&prior.radius===radius&&prior.spots&&
    prior.ids.length===ids.length&&ids.every(id=>prior.ids.includes(id)))return prior.spots;
  const list=[];
  function place(id,n){
    const rnd=random(39287*id+3017*n+975),k=.93+.14*rnd(),size=widths[id]*k;
    let spot,best=-Infinity,offset=Math.floor(candidates.length*rnd());
    const angle=rnd()*tau;
    for(let j=0;j<candidates.length;j++){
      const q=candidates[(j+offset)%candidates.length];
      const edge=q.clearance*R-size*.5;
      if(edge<.008)continue;
      const x=q.x*R,z=q.z*R;
      // Maximise empty space, counting the boundary as a mirrored neighbour.
      let gap=2*edge, same=R*2;
      for(const b of list){
        const dx=x-b.x,dz=z-b.z;
        const space=Math.sqrt(dx*dx+dz*dz)-(size+b.size)*.5;
        gap=Math.min(gap,space);
        if(gap<.003)break;
        if(b.id===id)same=Math.min(same,space);
      }
      if(gap<.003)continue;
      const score=gap+.28*Math.min(same,R/Math.sqrt(n+1));
      if(score>best){
        best=score;
        spot={id,n,x,z,size,k,angle};
      }
    }
    if(spot)list.push(spot);
    else targets[id]=n;
  }
  for(let n=0;n<Math.max(...targets);n++)for(const id of order){
    if(n<targets[id]&&!list.some(p=>p.id===id&&p.n===n))place(id,n);
  }
  return list;
}

function contactDisc(){
  const g=new T.PlaneGeometry(1,1);
  const n=48,pixels=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const r=Math.hypot(i%n-n/2,Math.floor(i/n)-n/2)/n;
    pixels[4*i+3]=78*(1-smooth((r-.16)/.34));
  }
  const map=new T.DataTexture(pixels,n,n);
  map.needsUpdate=true;
  return mesh(g,{transparent:true,depthWrite:false,map});
}

export function createFilling(d,radius=1,old){
  const root=new T.Group(),base=d.base??0,shape=d.shape??0;
  const bare=d.cream==null||d.cream<0, ids=bare?[]:[...new Set(d.mix||[])];
  const prior=old?.userData?.inside;
  const spread=!bare&&(!prior||prior.cream!==d.cream);
  if(spread)root.userData.spreadMs=ids.length?1820:1490;
  root.userData.inside={cream:d.cream,ids,shape,radius};
  const sponge=layer(shape,radius,base);
  root.add(contact(radius,shape),sponge);
  const drops=[];
  let cream, lid;
  if(!bare){
    cream=layer(shape,radius*.961,d.cream,true);
    cream.position.y=.213;
    root.add(cream);
    const spots=distribute(ids,shape,radius,prior);
    root.userData.inside.spots=spots;
    const shadow=spots.length?contactDisc():null;
    for(const spot of spots){
      const {id,n,x,z,k,size,angle}=spot;
      const item=portion(id,n%4), group=new T.Group();
      const seat=.32-[.012,.011,.028,.026,.021,.013,.008,.002,.007,.026][id];
      group.position.set(x,seat,z);
      group.rotation.y=angle;
      group.scale.setScalar(k);
      const disc=shadow.clone();
      disc.rotation.x=-Math.PI/2;
      disc.scale.setScalar(size*1.33);
      disc.position.set(x,.327,z);
      group.add(item);
      root.add(group,disc);
      const from=spread?null:prior?.spots?.find(p=>p.id===id&&p.n===n);
      drops.push({group,disc,id,n,seat,from,spot});
    }
  }
  root.traverse(o=>{ if(o.isMesh&&!o.material.transparent)o.castShadow=o.receiveShadow=true; });
  root.userData.animateAt=t=>{
    if(spread)cream.userData.spread(smooth(clamp(t*(ids.length?1.25:1))));
    for(const {group,disc,from,spot,n,seat,id} of drops){
      if(from){
        const u=smooth(t);
        for(const axis of ['x','z'])disc.position[axis]=group.position[axis]=from[axis]+(spot[axis]-from[axis])*u;
        continue;
      }
      const u=clamp(((spread?(t-.77)/.23:t)-.35*((n*.618)%1))/.65);
      group.visible=u>0;
      const roll=smooth(u);
      group.position.y=seat+(.145+.095*(id<5))*(1-roll);
      group.rotation.x=roll*.045*Math.sin(n*6.88);
      group.rotation.z=(1-u)*.6;
      disc.visible=u>.91;
    }
  };
  root.userData.closeAt=t=>{
    if(!lid){
      lid=sponge.clone();
      root.add(lid);
    }
    const settle=smooth(t);
    lid.position.y=(bare?.224:.378)+(1-settle)*.89;
    lid.rotation.z=(1-settle)*.09;
    for(const {group,disc,seat} of drops){
      group.position.y=seat-.036*smooth((settle-.9)*10);
      disc.visible=settle<.94;
    }
  };
  return root;
}

export function createUncoatedTier({shape, radius, height, base, cream}) {
  const tier = new T.Group();
  const hasCream = cream >= 0;
  const band = height * (hasCream ? .105 : .012);
  const spongeHeight = (height - 2 * band) / 3;
  const sponge = layer(shape, radius, base);
  sponge.scale.y = spongeHeight / .224;
  const filling = hasCream ? layer(shape, radius * .98, cream, true) : null;
  if (filling) filling.scale.y = band / .107;
  for (let i = 0; i < 3; i++) {
    const slice = i === 0 ? sponge : sponge.clone();
    slice.position.y = i * (spongeHeight + band);
    tier.add(slice);
    if (filling && i < 2) {
      const seam = i === 0 ? filling : filling.clone();
      seam.position.y = slice.position.y + spongeHeight - .002;
      tier.add(seam);
    }
  }
  return tier;
}
