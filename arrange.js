import { outline } from './cake.js';

// World units are decimetres. These diameters are contracts with ornaments.js.
import { diameters } from './party.js';
export const footprints = [0, 1, 2, 3].map((shape) => {
  const edge = outline(shape, 1),
    points = Array.from({ length: 192 }, (_, i) => edge.point(i / 192));
  const segments = points.map(({ x, z }, i) => {
    const b = points[(i + 1) % points.length],
      dx = b.x - x,
      dz = b.z - z;
    return { x, z, dx, dz, len: dx * dx + dz * dz };
  });
  const area = Math.abs(segments.reduce((a, p) => a + p.x * p.dz - p.z * p.dx, 0)) / 2;
  const span = (k) => Math.max(...points.map((p) => p[k])) - Math.min(...points.map((p) => p[k]));
  function signed(x, z) {
    let inside = false,
      best = Infinity;
    for (const e of segments) {
      const a = x - e.x,
        b = z - e.z;
      if (b > 0 != b > e.dz && a < (b * e.dx) / e.dz) inside = !inside;
      const t = Math.min(1, Math.max(0, (a * e.dx + b * e.dz) / e.len));
      best = Math.min(best, (a - t * e.dx) ** 2 + (b - t * e.dz) ** 2);
    }
    return (inside ? 1 : -1) * Math.sqrt(best);
  }
  // Arc length, rather than a circular polar grid, follows the shoulders of a
  // heart and the straight edges and rounded corners of a rectangle.
  const left = points.findIndex((p) => p.x === Math.min(...points.map((q) => q.x)));
  const advance = points[(left + 1) % points.length].z > points[left].z ? -1 : 1;
  const along = (fraction) =>
    points[
      ((Math.round(left + advance * fraction * points.length) % points.length) + points.length) %
        points.length
    ];
  const outerRadius=Math.max(...points.map(p=>Math.hypot(p.x,p.z)));
  return { area, width: span('x'), depth: span('z'), outerRadius, signed, distance: (x,z) => Math.max(0,signed(x,z)), along };
});
const grids = new Map();
function grid(shape) {
  if (!grids.has(shape)) {
    const points = [];
    for (let j = -38; j <= 38; j++)
      for (let i = -42; i <= 42; i++) {
        const x = (i + 0.23 * Math.sin(j * 8 + i * 9)) / 38,
          z = (j + 0.23 * Math.sin(i * 5 - j * 8)) / 38;
        const clearance = footprints[shape].distance(x, z);
        if (clearance > 0.04) points.push({ x, z, clearance });
      }
    grids.set(shape, points);
  }
  return grids.get(shape);
}
// Cache the signed separation from the next tier. Its outline need not
// be circular (in particular the cleft of a heart is concave).
const shelves = new Map();
function surface(d, tier) {
  const f = footprints[d.shape];
  const r = d.info.dimensions[tier].radius;
  const above = d.info.dimensions[tier+1]?.radius;
  // Piping is a fixed part of the finish. Changing its style cannot move fruit.
  // Hand-sized pieces retain their original clearance. Auto arrangements can
  // use smaller fruit on narrow ledges, with both edges still protected.
  const rim = above ? (d.autoDensity ? .032 : .065) : tier>0 ? Math.min(.18,r*.20) : .18;
  const seam = d.autoDensity ? .018 : .045;
  const distance = (x,z) => Math.min(
    r*f.signed(x/r,z/r)-rim,
    above ? -above*f.signed(x/above,z/above)-seam : Infinity,
  );
  function samples() {
    if (!above) return grid(d.shape);
    const ratio = above/r;
    const key = d.shape + ':' + ratio.toFixed(6);
    if (!shelves.has(key)) {
      const list=[];
      for (const p of grid(d.shape)) {
        if (p.clearance > 1.25*(1-ratio)) continue;
        const inner = -ratio*f.signed(p.x/ratio,p.z/ratio);
        if (inner>0) list.push({...p,inner});
      }
      shelves.set(key,list);
    }
    return shelves.get(key);
  }
  return { f, r, rim, seam, above, samples, distance, minScale:d.autoDensity?.58:.72 };
}
const sizeOf = p => diameters[p.id] * (p.scale ?? 1) / 2;
const isTall = id => id >= 12 || id === 9;
function overlaps(list,x,z,size) {
  return list.some(p => (p.x-x)**2 + (p.z-z)**2 < (size + sizeOf(p) + .013)**2);
}
function onSurface(s, item, tier, list) {
  const {x,z,id} = item;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return;
  const room = s.distance(x,z);
  const scale = s.above && !isTall(id) ? Math.min(1, 2*room/diameters[id]) : 1;
  const size = diameters[id]*scale/2;
  if (scale < s.minScale || room+1e-9 < size || overlaps(list,x,z,size)) return;
  const p = {id,x,z,tier};
  if (item.target != null) p.target = item.target;
  if (item.pinned) p.pinned = true;
  if (scale < 1) p.scale = scale;
  return p;
}

// A drag is atomic: neither the previous design nor neighbours are mutated.
export function pin(d,index,tier,x,z) {
  if (!Number.isInteger(tier) || !d.info.dimensions[tier] || !d.items[index]) return null;
  const neighbors = d.items.filter((p,i) => i!==index && (p.tier ?? d.tiers-1)===tier);
  const p = onSurface(surface(d,tier), {id:d.items[index].id,x,z,target:tier,pinned:true},tier,neighbors);
  if (!p) return null;
  const items = [...d.items];
  items[index] = p;
  return items;
}

function choose(s, item, tier, list, pattern, top,shuffle=0,slot) {
  const {id} = item;
  const {r,f,rim,seam,above} = s;
  const tall = isTall(id);
  const k = list.filter(p => isTall(p.id)===tall).length;
  const phase=(shuffle*.381966)%1;
  const turn = k*.61803398875+phase;
  const angle = (turn+.075)*Math.PI*2;
  const radial = 1-(rim+diameters[id]/2)/r;
  let tx, tz;
  if (pattern===4) {
    // Follow one curved diagonal from the crown to the foot.
    const p = f.along(.645+.18*Math.sin(phase*6.283)+.064*(top-tier)+.055*Math.sin(angle));
    tx=p.x*radial; tz=p.z*radial;
  } else if (pattern===3) {
    const p=f.along(.71+turn);
    const distance=radial*Math.sqrt((.42+k*.41421356)%1);
    tx=p.x*distance; tz=p.z*distance;
  } else if (pattern===0 || pattern===1) {
    // Bisect opposite gaps, including on the exposed ledges of lower tiers.
    let fraction=0;
    const same=list.filter(q=>q.id===id).length;
    for(let n=same, bit=.5;n;n>>=1,bit/=2)fraction+=(n&1)*bit;
    const arc = slot ?? (pattern===1 ? .75+phase+fraction+id*.381966 : .25+phase+(((turn+.5)%1)-.5)*.49);
    const p = f.along(arc);
    tx=p.x*radial; tz=p.z*radial;
  } else if (above) {
    const p=f.along(.75+turn);
    tx=p.x*radial; tz=p.z*radial;
  } else {
    // Aim at the centre first. Alternating the direction of the next
    // anchors keeps a mixed cluster balanced regardless of selection order.
    const spread = Math.min(.49,Math.sqrt(k)*.135)*radial;
    tx=Math.cos(angle)*spread*f.width/2;
    tz=Math.sin(angle)*spread*f.depth/2;
  }
  if (tall && !above) {
    const row=Math.floor(k/5);
    tx=(k%2 ? -1 : 1)*Math.ceil((k%5)/2)*.25;
    tz=row===0?0:(row%2?-1:1)*.29*Math.ceil(row/2);
  }
  let best = Infinity, choice;
  for (const p of s.samples()) {
    const available = Math.min(p.clearance*r-rim, above ? p.inner*r-seam : Infinity);
    if (available<=0) continue;
    const scale = above && !tall ? Math.min(1,2*available/diameters[id]) : 1;
    const size = diameters[id]*scale/2;
    if (scale < s.minScale || available+1e-9 < size) continue;
    const x=p.x*r, z=p.z*r;
    let score=(p.x-tx)**2+(p.z-tz)**2+.32*(1-scale)**2;
    if (pattern===1 && !tall && !above) score+=2*(available-size-.024)**2;
    if (score >= best || overlaps(list,x,z,size)) continue;
    for (const q of list) {
      const gap=Math.hypot(x-q.x,z-q.z)-size-sizeOf(q);
      if (tall && isTall(q.id) && Math.abs(x-q.x-(z-q.z)*.16)<size+sizeOf(q)+.055) score+=.17;
      const breathing=pattern===3?.11:pattern===1?.074:.027;
      if (gap<breathing) score+=(breathing-gap)*.75;
      // Prefer coupling a berry with a different neighbouring ingredient.
      if (gap<.08 && q.id===id && !tall && pattern!==1) score+=.011;
    }
    if (score < best) {
      best=score;
      choice={...item,x,z};
    }
  }
  return choice && onSurface(s,choice,tier,list);
}

export function layout(d, previous = []) {
  if (!previous.length) return [];
  const top=d.tiers-1, pattern=d.pattern ?? 2;
  const shelves=d.info.dimensions.map((_,tier) => surface(d,tier));
  const placed=shelves.map(() => []);
  const out=Array(previous.length);
  const accessories=previous.filter(p=>isTall(p.id));
  const pair=accessories.length===2&&accessories.every(p=>!p.pinned);
  const order=previous.map((_,i)=>i).sort((a,b)=>Number(!!previous[b].pinned)-Number(!!previous[a].pinned));
  // Reserve valid positions before placing new objects, especially manual pins.
  for (const i of order) {
    let p=previous[i];
    if(accessories.length===1&&isTall(p.id)&&!p.pinned)p={...p,x:0,z:0};
    if(pair&&isTall(p.id)){
      const side=accessories[0]===p?-1:1;
      const spacing=(sizeOf(accessories[0])+sizeOf(accessories[1])+.085)/2;
      p={...p,x:side*spacing,z:0};
    }
    const tier=p.tier ?? top;
    if (!shelves[tier] || p.target!=null && p.target!==tier) continue;
    const kept=onSurface(shelves[tier],p,tier,placed[tier]);
    if (kept) {
      out[i]=kept;
      placed[tier].push(kept);
    }
  }
  for (const i of order) {
    if (out[i]) continue;
    const {id,target}=previous[i];
    const fixed=Number.isInteger(target) && target>=0 && target<=top;
    const item=fixed ? {id,target} : {id};
    const candidates = [top];
    if (!isTall(id) && top) {
      for (let n=1;n<=top;n++) candidates.push(top-n);
      // Give each ingredient a place on each tier before repeating it.
      const load=placed.map(row=>row.reduce((n,p)=>n+(isTall(p.id)?0:p.id===id?100:1),0));
      candidates.sort((a,b)=>load[a]-load[b] || (a===top?-1:b===top?1:a-b));
    }
    for (const tier of fixed ? [target] : candidates) {
      const p=choose(shelves[tier],item,tier,placed[tier],pattern,top,d.shuffle);
      if (!p) continue;
      placed[tier].push(p);
      out[i]=p;
      break;
    }
    if (!out[i]) return null;
  }
  return out;
}

// Fill vacant spots in one pass. Adding pieces only shrinks the available space.
export function fillSurface(d,id,target){
  const items=d.items.slice();
  for(let tier=0;tier<d.tiers;tier++){
    if(target!=null&&tier!==target)continue;
    const shelf=surface(d,tier);
    const row=items.filter(p=>p.tier===tier);
    for(const {x,z} of shelf.samples()){
      const piece=onSurface(shelf,{id,target,x:x*shelf.r,z:z*shelf.r},tier,row);
      if(piece){
        row.push(piece);
        items.push(piece);
      }
    }
  }
  return items;
}

// Fit the ring only after counts are known. Preserve pins, picks and other tiers.
export function spaceRing(d,items,onlyTier){
  if(d.pattern!==1)return items;
  const out=items.slice();
  for(let tier=0;tier<d.tiers;tier++){
    if(onlyTier!=null&&onlyTier!==tier)continue;
    const fixed=[],moving=[];
    items.forEach((p,i)=>{
      if(p.tier!==tier)return;
      if(p.pinned||isTall(p.id))fixed.push(p);else moving.push(i);
    });
    if(!moving.length)continue;
    const shelf=surface(d,tier);
    const phase=.75+tier*.078+(d.shuffle*.381966)%1+(shelf.above&&moving.length===3?1/6:0);
    // Alternate varieties, including when the input comes in blocks.
    const groups=new Map();
    for(const i of moving){
      const id=items[i].id;
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push(i);
    }
    const slots=[...groups.values()].flatMap(row=>row.map((i,k)=>({i,t:(k+.5)/row.length}))).sort((a,b)=>a.t-b.t);
    // Allocate equal edge-to-edge gaps instead of squeezing small berries
    // against the larger fruit at a constant angular step.
    const ringRadius=shelf.above?(shelf.r-shelf.rim+shelf.above+shelf.seam)/2:
      shelf.r-shelf.rim-Math.max(...moving.map(i=>sizeOf(items[i])))-.002;
    const sizes=slots.map(({i})=>d.shape===0&&shelf.above?
      Math.min(diameters[items[i].id],shelf.r-shelf.rim-shelf.above-shelf.seam):2*sizeOf(items[i]));
    const length=2*Math.PI*ringRadius;
    const gap=Math.max(.013,(length-sizes.reduce((a,b)=>a+b,0))/slots.length);
    const span=sizes.reduce((a,b)=>a+b+gap,0);
    let arc=-sizes[0]/2;
    const next=[];
    for(const [index,{i}] of slots.entries()){
      const fraction=(arc+sizes[index]/2)/span;
      const slot=phase+fraction;
      // On a round cake there is no need to quantise the arc to a grid.
      const angle=Math.PI*2*(slot+.5);
      const exact=d.shape===0&&onSurface(shelf,{...items[i],x:ringRadius*Math.cos(angle),z:ringRadius*Math.sin(angle)},tier,fixed);
      const p=exact||choose(shelf,items[i],tier,fixed,1,d.tiers-1,d.shuffle,slot);
      if(!p)break;
      arc+=sizes[index]+gap;
      fixed.push(p);next.push([i,p]);
    }
    if(next.length===moving.length)for(const [i,p] of next)out[i]=p;
  }
  return out;
}
