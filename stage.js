import {createFilling} from './filling.js';
import {pin} from './arrange.js';
import * as THREE from 'three';
import { createStand } from './stand.js';
import { pickupCounter } from './pickup.js';
import { compose } from './design.js';
import * as party from './party.js';
import { release } from './preview.js';
import { createShop } from './shop.js';
import { createCounter } from './counter.js';

function plateDetails() {
  const group = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, '#4c1a12bb');
  fade.addColorStop(0.55, '#5a24185c');
  fade.addColorStop(1, '#692f2100');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  const shade = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
  });
  const plane = new THREE.PlaneGeometry(1, 1);
  function shadow(x, y, z, width, depth) {
    const mesh = new THREE.Mesh(plane, shade);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.scale.set(width, depth, 1);
    group.add(mesh);
  }
  shadow(0.16, -0.003, -0.04, 3.15, 2.26);
  shadow(0, -0.002, 0, 2.06, 2.06);

  return group;
}

export function createStage(renderer, scene, design, onPin, onTier) {
  const canvas = renderer.domElement;
  const previews = new Map();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  const stand = createStand();
  stand.add(plateDetails());
  const turntable=stand.getObjectByName('turntable');
  turntable.children.at(-1).receiveShadow = true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let desk,
    model,
    step,
    angle = 0,
    sectionAngle = 0,
    lidFrame,
    opened = false,
    progress = 0,
    frame,
    previous,
    animation;
  let elevation = 0,
    lastY = 0,
    viewFrame,
    wrapping = false;
  let arrival=0, zoom=0, overall=false, packageAngle=0, zoomFrame, fireFrame;
  let zoomTarget=false, overheadTarget=false, changingView=false;
  const views=new Map();
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.07;
  const key = scene.children.find((c) => c.isDirectionalLight);
  key.position.set(-4, 7, 4);
  key.intensity = 1.95;
  const rim = scene.children.find((c) => c.isDirectionalLight && c !== key);
  rim.intensity = 1.25;
  scene.environmentIntensity = 0.31;
  // Cache the pastry counter behind the tasting and decorating views.
  const kitchen = new THREE.Scene();
  kitchen.environment = scene.environment;
  kitchen.environmentIntensity = 0.36;
  kitchen.background = new THREE.Color('#fee8dc');
  const daylight = key.clone();
  daylight.castShadow = false;
  kitchen.add(
    createShop(),
    createCounter(),
    daylight,
    new THREE.HemisphereLight(0xffebce, 0xbd9674, 0.86),
  );
  // A broad window on the left and a cool reflected strip behind the cake.
  key.position.set(-4.8, 5.8, 1.35);
  key.color.set('#fff1e1');
  key.intensity = 1.83;
  const windowLight = new THREE.PointLight('#fff4e8', 6.4, 0, 2);
  windowLight.position.set(-2.55, 3.9, 1.8);
  scene.add(windowLight);
  key.shadow.radius = 5;
  key.shadow.intensity = 0.86;
  key.shadow.normalBias = 0.0025;
  rim.position.set(3.2, 2.3, -4.6);
  rim.color.set('#ddeaff');
  rim.intensity = 1.22;
  scene.children.find((c) => c.isHemisphereLight).intensity = 0.21;
  scene.environmentIntensity = 0.25;
  const photo = document.createElement('canvas');
  const light = new THREE.CanvasTexture(photo);
  light.colorSpace = THREE.SRGBColorSpace;
  let cacheKey = '';
  function countertop() {
    const id = [canvas.width, canvas.height, camera.fov.toFixed(1), camera.position.y.toFixed(1),camera.position.z.toFixed(1)].join('/');
    if (cacheKey === id) return;
    cacheKey = id;
    const tone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.render(kitchen, camera);
    renderer.toneMapping = tone;
    photo.width = canvas.width;
    photo.height = canvas.height;
    const ctx = photo.getContext('2d');
    const blur = Math.max(3, Math.min(photo.width, photo.height) * 0.012);
    ctx.filter = 'blur(' + blur + 'px)';
    ctx.drawImage(canvas, -blur, -blur, photo.width + 2 * blur, photo.height + 2 * blur);
    ctx.filter = 'none';
    const sunlight = ctx.createLinearGradient(0, 0, photo.width, photo.height * 0.35);
    sunlight.addColorStop(0, '#552b353d');
    sunlight.addColorStop(0.34, '#ffedde4d');
    sunlight.addColorStop(0.66, '#f8bca527');
    sunlight.addColorStop(1, '#6a364546');
    ctx.fillStyle = sunlight;
    ctx.fillRect(0, 0, photo.width, photo.height);
    light.dispose();
    light.needsUpdate = true;
  }
  function draw() {
    if(renderer.getContext().isContextLost())return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || !frame) return;
    const ratio = Math.min(3,devicePixelRatio,Math.sqrt(1800000/(w*h)),2800/Math.max(w,h));
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
    }
    const { x, y, tilt, width, height } = frame;
    const top = Math.max(0,elevation);
    const reveal=step===4?THREE.MathUtils.smoothstep(progress,.12,.8):0;
    const center = new THREE.Vector3(x, THREE.MathUtils.lerp(y+frame.detail*zoom, model.userData.frame.top, top), 0);
    if(step===0)center.y-=.16*Math.max(0,-elevation);
    if(reveal)center.add(new THREE.Vector3(-1.82,0,-.38).applyAxisAngle(new THREE.Vector3(0,1,0),packageAngle).multiplyScalar(reveal*design.info.side/31.6));
    camera.aspect = w / h;
    const dx = step === 4 ? 2.55 : step===1?.8:1.25;
    const dist = Math.hypot(dx, 7.6, tilt);
    const level=Math.asin(tilt/dist);
    // Work above the tray plane even at maximum downward orbit.
    const minPitch=THREE.MathUtils.degToRad(step===4?11:9);
    const pitch=elevation<0?THREE.MathUtils.lerp(level,minPitch,-elevation):THREE.MathUtils.lerp(level, Math.PI / 2 - 0.0001, top);
    const yaw = Math.atan2(dx, 7.6) * (1 - top);
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(dist)
      .add(center);
    camera.lookAt(center);
    const overhead = (step===4 ? width : model.userData.frame.span * (design.shape===3?3.2:2.72)) * Math.max(1, 1 / camera.aspect);
    const view = THREE.MathUtils.lerp(Math.max(height, width / camera.aspect), overhead, top)/(1+zoom*(step===4?.35:.54));
    const portrait=w<768 && h>=540;
    const right=arrival*(portrait?0:Math.min(w*.46,Math.max(348,w*.38)));
    const bottom=arrival*(portrait?Math.min(316,h*.46):0);
    const fit=arrival ? Math.max(view, Math.max(height*h/(h-bottom),width*h/(w-right))/(1+zoom*.35)) : view;
    const framed=THREE.MathUtils.lerp(fit,Math.max(view,design.info.side*.32*Math.max(1,1/camera.aspect)),reveal);
    camera.fov =
      2 * THREE.MathUtils.radToDeg(Math.atan(framed / (2 * camera.position.distanceTo(center))));
    camera.setViewOffset(w,h,right/2,bottom/2,w,h);
    model.rotation.y = step === 4 ? packageAngle : step === 1 ? sectionAngle : angle+frame.turn;
    if(step===4)desk.children[0].rotation.z=packageAngle;
    if (step === 1 || step === 3) {
      if ((!animation && !changingView && !canvas.hasPointerCapture(previousPointer)) || !cacheKey) countertop();
      scene.background = light;
    } else scene.background = null;
    renderer.render(scene, camera);
  }
  let previousPointer=-1, replaySpread=false;
  function fire(now){
    if(reduced.matches || document.hidden || renderer.getContext().isContextLost() || step===4 || step===1 || !party.tickParty?.(model,now/1000))return;
    if(!animation)draw();
    fireFrame=requestAnimationFrame(fire);
  }
  document.addEventListener('visibilitychange',()=>{
    cancelAnimationFrame(fireFrame);
    if(model && !document.hidden)fireFrame=requestAnimationFrame(fire);
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    cacheKey='';
    cancelAnimationFrame(fireFrame);
    draw();
    if(model)fireFrame=requestAnimationFrame(fire);
  });
  function update(page, active=0, animate = true, previewCoating) {
    if(wrapping)packageAngle=0;
    if(drag?.items)drag.node.position.copy(drag.origin);
    pointers.clear();drag=null;startPoint=null;tap=null;
    cancelAnimationFrame(fireFrame);
    wrapping = false;
    arrival=0;
    if (page !== step) {
      cancelAnimationFrame(viewFrame);
      cancelAnimationFrame(zoomFrame);
      if(step!==undefined)views.set(step,{elevation,zoom,overall,tiers:design.tiers});
      const saved=views.get(page);
      ({elevation,zoom,overall}=saved?.tiers===design.tiers?saved:{elevation:page===1?.71:0,zoom:0,overall:(page===2||page===3)&&design.tiers>1});
      zoomTarget=zoom>.5;overheadTarget=elevation>.97;changingView=false;
    }
    cancelAnimationFrame(animation);
    animation = 0;
    const old = model;
    const oldPipes=old?.children.map(t=>t.userData.pipes);
    old?.children.forEach(t=>t.userData.pipeAt?.(1));
    const rearrange=page===3&&step===3&&old;
    const starts=rearrange?new Map(old.children.filter(c=>c.userData.item!==undefined).map(c=>[c,c.position.clone()])):null;
    old?.children.forEach((c) => {
      if(c.name.startsWith('tier'))c.scale.setScalar(1);
      if(c.userData.item!==undefined){
        c.rotation.z=0;
        const contact=c.getObjectByName('contact');
        contact.position.y=.002;contact.material.opacity=1;
      }
    });
    const same = page === step;
    cancelAnimationFrame(lidFrame);
    opened = false;
    progress = 0;
    step = page;
    const f=design.flavors[active];
    model = step===1?createFilling({...f,shape:design.shape},design.info.dimensions[active].radius,same&&!replaySpread?old:null):compose(design, step, old, previewCoating);
    model.userData.pattern=design.pattern+'/'+design.shuffle;
    const piping=same&&page===2?model.children.filter(t=>t.userData.pipes?.some((p,k)=>p&&oldPipes[t.userData.tier]?.[k]!==p)):[];
    replaySpread=false;
    if (old) {
      scene.remove(old);
      release(old);
    }
    if (step === 4) {
      scene.remove(stand);
      desk ??= pickupCounter();
      desk.children[0].scale.setScalar(design.info.side / 31.6);
      windowLight.intensity = 4.4;
      scene.add(desk);
    } else {
      windowLight.intensity = 6.4;
      if (desk) scene.remove(desk);
      const platterScale=design.info.platterRadius/1.65;
      turntable.scale.set(platterScale,1,platterScale);
      scene.add(stand);
      model.position.y = 0.829;
    }
    scene.add(model);
    const tiers = design.info.dimensions;
    const top = page===1?1.15:0.829 + tiers.reduce((s, t) => s + t.height / 10, 0);
    const tall = page!==1&&design.items.some((item) => item.id >= 12);
    const maxY = step === 4 ? new THREE.Box3().setFromObject(model).max.y : top + (tall ? 1 : 0.29);
    const span = tiers[page===1?active:0].radius;
    const framed = step === 0 ? design.info.platterRadius*3.59/1.65 : Math.max(2.25, span * 2.62);
    const baseFrame = { span, top, count: tiers.length };
    model.userData.frame = baseFrame;
    const before = same && page === 0 && old?.userData.frame;
    const morph =
      before && (before.span !== span || before.top !== top || before.count !== tiers.length);
    const rest = model.children.map((c) => c.position.y);
    const desired = {
      x: 0,
      y: (maxY + .49) * 0.5,
      detail: .17,
      turn: 0,
      tilt: 3.65,
      width: framed,
      height: Math.max(2.69, maxY * 1.08+.33),
    };
    if (step === 1)
      Object.assign(desired, {
        tilt: 1.95,
        detail:0,
        y: (0.829 + top) / 2+.04,
        width: span*(design.shape===3?3.2:2.72),
        height: span*1.85,
      });
    if (step === 2 && !overall) {
      model.updateMatrixWorld(true);
      const tier = new THREE.Box3().setFromObject(model.children[Math.min(active,tiers.length-1)]);
      active=Math.min(active,tiers.length-1);
      const middle=(tier.min.y+tier.max.y)*.5;
      Object.assign(desired, {
        y: middle + (tall && active===tiers.length-1?.31:.04),
        detail:0,
        tilt: 2.43,
        width: Math.max(2.12, tiers[active].radius * 2.65),
        height: Math.max(tall && active===tiers.length-1?2.97:1.94, tiers[active].radius * 1.97),
      });
    }
    if (step === 3 && !overall){
      const tier=tiers[active];
      const tierY=top-tiers.slice(active+1).reduce((sum,t)=>sum+t.height/10,0);
      const tallHere=tall&&active===tiers.length-1;
      Object.assign(desired, {
        tilt: 5.9,
        detail:.15,
        y: tierY + (tallHere ? 0.13 : -0.23),
        width: Math.max(2.1, tier.radius * 2.92),
        height: Math.max(tallHere ? 2.84 : 1.91, tier.radius * 2.3),
      });
    }
    if (step === 4)
      Object.assign(desired, {
        x: -0.04,
        detail:0,
        y: maxY * 0.438,
        tilt: 2.38,
        width: design.info.side * 0.186,
        height: Math.max(design.info.side * 0.156, maxY * 1.47),
      });
    const falling=same&&step===3?model.children.filter(c=>c.userData.arriving):[];
    const moves=rearrange?model.children.filter(c=>starts.has(c)&&starts.get(c).distanceTo(c.position)>.001).map(c=>({c,src:starts.get(c),dest:c.position.clone()})):[];
    const isFirst=!old;
    const bakeChange=same&&step===1;
    const spreadMs=model.userData.spreadMs;
    const enter=isFirst&&step===0;
    if(piping.length || falling.length || enter || bakeChange)animate=true;
    if (
      same &&
      !piping.length&&!moves.length&&!falling.length&&!bakeChange&&
      frame &&
      !morph &&
      Object.keys(desired).every((k) => Math.abs(frame[k] - desired[k]) < 0.001)
    )
      animate = false;
    const start = performance.now();
    const from = enter?{...desired,turn:-.38,height:desired.height*1.085,width:desired.width*1.085}:frame;
    fireFrame=requestAnimationFrame(fire);
    function tick(now) {
      const t = Math.min(1, (now - start) / (enter?790:piping.length?900:moves.length?640:falling.length?455:bakeChange?(spreadMs||570):390));
      for (const prop of Object.keys(desired))
        frame[prop] = THREE.MathUtils.lerp(from[prop], desired[prop], 1 - (1 - t) ** 3);
      model.userData.animateAt?.(t);
      for(const tier of piping)tier.userData.pipeAt(t,oldPipes[tier.userData.tier]);
      for(const {c,src,dest} of moves){
        const u=THREE.MathUtils.smoothstep(t,0,1);
        c.position.lerpVectors(src,dest,u);
        const arc=Math.sin(Math.PI*u);
        c.position.y+=arc*(.13+.04*(c.userData.index%4)+Math.abs(src.y-dest.y)*.55);
        c.getObjectByName('contact').material.opacity=1-arc;
      }
      for(const child of falling){
        const overshoot=Math.max(0,(t-.72)/.28);
        const u=falling.length>1?Math.max(0,(t-(child.userData.index%5)*.045)/.82):t;
        const lift=(child.userData.item>=12?.29:.39)*Math.max(0,1-(u/.72)**2)+.012*Math.sin(overshoot*Math.PI);
        const shadow=child.getObjectByName('contact');
        const i=model.children.indexOf(child);
        child.position.y=rest[i]+lift;
        shadow.position.y=.002-lift;
        shadow.material.opacity=Math.max(0,1-lift*3.5);
        child.rotation.z=child.userData.item<12 ? Math.sin(t*Math.PI)*.25:0;
      }
      if (morph) {
        const k = (1 - t) ** 3;
        const sy = 1 + k * ((before.top - 0.829) / (top - 0.829) - 1);
        const sx = 1 + k * (before.span / span - 1);
        model.children.forEach((child, i) => {
          if (i < tiers.length) child.scale.set(sx, sy, sx);
          child.position.y = rest[i] * sy;
        });
      }
      if (t === 1) animation = 0;
      draw();
      if (t < 1) animation = requestAnimationFrame(tick);
    }
    if (!from || !animate || reduced.matches) {
      frame = desired;
      model.userData.animateAt?.(1);
      draw();
    } else {
      frame = { ...from };
      tick(start);
    }
  }
  const pointers=new Map(),ray=new THREE.Raycaster();
  let drag, distance, tap, startPoint;
  function project(e){
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
  }
  function localAt(y){
    const p=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-model.position.y-y),new THREE.Vector3());
    return p && model.worldToLocal(p);
  }
  function magnify(n){
    cancelAnimationFrame(zoomFrame);
    zoom=THREE.MathUtils.clamp(n,-.38,1.25);zoomTarget=zoom>.35;
    draw();
  }
  function reset(){
    if(wrapping)return;
    cancelAnimationFrame(viewFrame);changingView=false;
    angle=packageAngle=sectionAngle=0;
    elevation=step===1?.71:0;overheadTarget=false;magnify(0);
  }
  function orbitVertical(amount){
    cancelAnimationFrame(viewFrame);changingView=false;
    elevation=THREE.MathUtils.clamp(elevation+amount,-1,1);
    overheadTarget=elevation>.97;
  }
  canvas.onwheel=e=>{
    if(wrapping)return;
    e.preventDefault();
    if(e.ctrlKey||e.metaKey)magnify(zoom-e.deltaY*.0018);
    else {orbitVertical(-e.deltaY*(e.deltaMode===1?.045:.0024));draw()}
  };
  canvas.ondblclick=reset;
  canvas.onpointerdown=e=>{
    if(wrapping||!model)return;
    previousPointer=e.pointerId;
    cancelAnimationFrame(viewFrame);changingView=false;
    pointers.set(e.pointerId,e);
    canvas.setPointerCapture(e.pointerId);
    previous=e.clientX;lastY=e.clientY;startPoint=e;drag=null;
    if(pointers.size>1){
      if(drag?.items){drag.node.position.copy(drag.origin);draw()}
      distance=gap();startPoint=null;drag=null;return
    }
    if(step!==2&&step!==3)return;
    project(e);
    const first=ray.intersectObjects(model.children,true).find(hit=>hit.object.name!=='contact');
    let node=first?.object;
    while(node && node.parent!==model)node=node.parent;
    if(node && node.userData.tier!=null){
      const point=localAt(node.position.y);
      drag={node,tier:node.userData.tier,index:step===3?node.userData.index:undefined,
        offset:point?node.position.clone().sub(point):new THREE.Vector3(),origin:node.position.clone()};
    }
  };
  function gap(){const [a,b]=pointers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId)||wrapping)return;
    pointers.set(e.pointerId,e);
    if(pointers.size>1){const d=gap();magnify(zoom+(d-distance)/180);distance=d;return}
    if(startPoint&&Math.hypot(e.clientX-startPoint.clientX,e.clientY-startPoint.clientY)>4)startPoint=null;
    if(drag?.index!=null){
      if(startPoint)return;
      project(e);
      const p=localAt(drag.origin.y)?.add(drag.offset);
      const items=p&&pin(design,drag.index,drag.tier,p.x,p.z);
      if(items){drag.items=items;drag.node.position.set(p.x,drag.origin.y,p.z);draw()}
      return;
    }
    const delta=(e.clientX-previous)*.012;
    if(step===1)sectionAngle+=delta;
    else if(step===4)packageAngle+=delta;
    else angle+=delta;
    orbitVertical((e.clientY-lastY)/Math.min(310,canvas.clientHeight*.66));
    previous=e.clientX;lastY=e.clientY;draw();
  };
  function end(e){
    if(!pointers.delete(e.pointerId))return;
    const left=pointers.values().next().value;
    if(left){previous=left.clientX;lastY=left.clientY;return}
    if(drag?.items&&e.type==='pointerup')onPin(drag.items);
    else if(drag?.items)drag.node.position.copy(drag.origin);
    else if(startPoint&&e.type==='pointerup'){
      if(tap&&e.timeStamp-tap.timeStamp<310&&Math.hypot(tap.clientX-e.clientX,tap.clientY-e.clientY)<24){reset();tap=null}
      else {tap=e;if(drag&&drag.index==null&&design.tiers>1)onTier(drag.tier)}
    }
    drag=null;startPoint=null;draw();
  }
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=end;
  new ResizeObserver(draw).observe(canvas);
  function thumbnail(key, build) {
    if (!previews.has(key)) {
      if(previews.size>=72)previews.delete(previews.keys().next().value);
      const obj = build();
      const world = new THREE.Scene();
      world.environment = scene.environment;
      world.environmentIntensity = 0.48;
      const light = new THREE.DirectionalLight(0xfff5e6, 2);
      light.position.set(-2, 5, 4);
      world.add(obj, light);
      const bounds = new THREE.Box3().setFromObject(obj);
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const framing = key.startsWith('topper') ? 0.53 : 0.58;
      const r = Math.max(size.x, size.z, size.y) * framing;
      const cam = new THREE.OrthographicCamera(-r * 1.18, r * 1.18, r, -r, 0.01, 40);
      cam.position.set(1, key.startsWith('shape') ? 16 : /^(base|cream|pattern)/.test(key)?10:5, 9).add(center);
      cam.lookAt(center);
      renderer.setPixelRatio(1);
      renderer.setSize(236, 200, false);
      renderer.render(world, cam);
      previews.set(key, canvas.toDataURL('image/webp', 0.93));
      release(obj);
    }
    return previews.get(key);
  }

  function toggleLid() {
    if (step !== 4) return false;
    opened = !opened;
    cancelAnimationFrame(lidFrame);
    const start = performance.now(),
      from = progress;
    function tick(now) {
      const t = reduced.matches ? 1 : Math.min(1, (now - start) / 1200);
      progress = THREE.MathUtils.lerp(from, +opened, t);
      model.userData.openAt(progress);
      draw();
      if (t < 1) lidFrame = requestAnimationFrame(tick);
    }
    tick(start);
    return opened;
  }
  function setOverhead(on) {
    if(wrapping)return;
    overheadTarget=!!on;
    cancelAnimationFrame(viewFrame);
    const start = performance.now(),
      from = elevation;
    function move(now) {
      const t = reduced.matches ? 1 : Math.min(1, (now - start) / 520);
      changingView=t<1;
      elevation = THREE.MathUtils.lerp(from, +on, THREE.MathUtils.smoothstep(t, 0, 1));
      draw();
      if (t < 1) viewFrame = requestAnimationFrame(move);
    }
    move(start);
  }
  function setZoom(on){
    cancelAnimationFrame(zoomFrame);
    const start=performance.now(), from=zoom;
    zoomTarget=!!on;
    function tick(now){
      const t=reduced.matches?1:Math.min(1,(now-start)/340);
      changingView=t<1;
      zoom=THREE.MathUtils.lerp(from,+on,THREE.MathUtils.smoothstep(t,0,1));draw();
      if(t<1)zoomFrame=requestAnimationFrame(tick);
    }
    tick(start);
  }
  let focusedTier=0;
  function setOverall(on){
    if(step!==2&&step!==3)return;
    overall=!!on;
    if(on){setZoom(false);setOverhead(false);}
    update(step,focusedTier,true);
  }
  function wrap(done,progress) {
    cancelAnimationFrame(viewFrame);cancelAnimationFrame(zoomFrame);
    zoomTarget=overheadTarget=changingView=false;
    packageAngle=0;elevation=0;zoom=0;
    views.delete(4);
    update(4, 0, false);
    wrapping = true;
    const start = performance.now();
    const target = { ...frame };
    function tick(now) {
      if (!wrapping) return;
      const t = reduced.matches ? 1 : Math.min(1, (now - start) / 4500);
      model.userData.wrapAt(THREE.MathUtils.smoothstep(t,.11,.80));
      packageAngle=-1.32*(1-THREE.MathUtils.smoothstep(t,0,.61))+.22*Math.sin(Math.PI*THREE.MathUtils.smoothstep(t,.61,1));
      arrival=THREE.MathUtils.smoothstep(t,.56,.94);
      progress?.(t);
      const k = 1 - THREE.MathUtils.smoothstep(t, 0, 0.84);
      // A shallow angle keeps the lid rail clear of short cakes.
      frame.tilt = target.tilt + k * 2.1 + (design.tiers===1 ? -.78 : .44)*arrival;
      frame.width = target.width * (1 - 0.14 * k);
      frame.height = target.height * (1 - 0.14 * k);
      draw();
      if (t < 1) lidFrame = requestAnimationFrame(tick);
      else {
        wrapping = false;
        done();
      }
    }
    tick(start);
  }
  return {
    update(page,active=0,animate=true,previewCoating){focusedTier=active;update(page,active,animate,previewCoating)},
    tint(kind,index){
      const edits=new Map();
      for(const tier of model.children){
        if(tier.userData.tier==null || (index!=null&&index!==tier.userData.tier))continue;
        tier.traverse(o=>{
          if(o.userData.tint!==kind)return;
          for(const mat of [o.material].flat())if(mat?.color)edits.set(mat,mat.color.clone());
        });
      }
      return value=>{
        edits.forEach((original,mat)=>value?mat.color.set(value):mat.color.copy(original));
        draw();
      };
    },
    digitPhoto(value){
      const src=thumbnail('number'+value,()=>party.ornament(16,0,false,value));draw();return src;
    },
    replay(){if(step===1){replaySpread=true;update(1,focusedTier,true)}},
    closeLayer(done){
      if(step!==1||reduced.matches)return done();
      cancelAnimationFrame(animation);model.userData.animateAt?.(1);
      const start=performance.now();
      function close(now){
        const t=Math.min(1,(now-start)/540);
        model.userData.closeAt?.(t);draw();
        if(t<1)animation=requestAnimationFrame(close);else done();
      }
      close(start);
    },
    setZoom,
    setOverall,
    get zoomed(){return zoomTarget;},
    get overall(){return overall;},
    thumbnail,
    toggleLid,
    wrap,
    setOverhead,
    get overhead() {
      return overheadTarget;
    },
  };
}
