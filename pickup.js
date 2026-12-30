import * as THREE from 'three';

// A separate pickup counter with ivory terrazzo and a striped patisserie awning.
export function pickupCounter() {
  const counter = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const marble = ctx.createLinearGradient(0, 0, 1000, 480);
  marble.addColorStop(0, '#d8cfc0');
  marble.addColorStop(0.46, '#f6f2e9');
  marble.addColorStop(1, '#eae5db');
  ctx.fillStyle = marble;
  ctx.fillRect(0, 0, 1024, 1024);
  let seed = 67;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 14; i++) {
    const start = random() * 1500 - 250;
    ctx.beginPath();
    for (let x = 0; x <= 1024; x += 4) {
      const y = start - x * 0.42 + 21 * Math.sin(x / 80 + i) + 6 * Math.cos(x / 13 + i) + random() * 4;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#8e6e5417';
    ctx.lineWidth = random() * 2;
    ctx.stroke();
  }
  ctx.fillStyle = '#44201109';
  for (let i = 0; i < 65000; i++) ctx.fillRect(random() * 1024, random() * 1024, 1, 1);
  for(let i=0;i<3700;i++){
    const x=random()*1024,y=random()*1024,r=.45+random()**4*1.8;
    ctx.fillStyle=['#745a4139','#ffffffbd','#b8322724','#aa824437'][i%4];
    ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x,y-r*.9);ctx.lineTo(x+r,y+.1);ctx.lineTo(x+.7*r,y+r*.6);ctx.fill();
  }
  const sun=ctx.createLinearGradient(0,560,700,220);
  for(const [t,a] of [[0,.08],[.3,.08],[.345,0],[.51,0],[.54,.085],[.56,.085],[.595,0],[.92,0],[1,.1]])sun.addColorStop(t,'rgba(87,58,35,'+a+')');
  ctx.fillStyle=sun;ctx.fillRect(0,0,1024,1024);
  ctx.save();
  ctx.translate(512, 512);
  for (const [blur, opacity, offset] of [
    [46, 0.25, 44],
    [21, 0.3, 14],
    [4, 0.44, 0],
  ]) {
    ctx.filter = 'blur(' + blur + 'px)';
    ctx.fillStyle = 'rgba(53,19,9,' + opacity + ')';
    ctx.fillRect(-136 + offset, -139 - offset * 0.66, 272, 278);
  }
  ctx.restore();
  const surface = new THREE.CanvasTexture(canvas);
  surface.colorSpace = THREE.SRGBColorSpace;
  surface.wrapS = surface.wrapT = THREE.MirroredRepeatWrapping;
  surface.repeat.set(42 / 12, 32 / 12);
  surface.offset.set((1 - surface.repeat.x) / 2, (1 - surface.repeat.y) / 2);
  const stone = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 32),
    new THREE.MeshStandardMaterial({ map: surface, roughness: 0.48 }),
  );
  stone.rotation.x = -Math.PI / 2;
  counter.add(stone);

  const wall = document.createElement('canvas');
  wall.width = 1536;
  wall.height = 768;
  const paint = wall.getContext('2d');
  // The back wall is baked once; its soft focus does not need a depth pass.
  const art=document.createElement('canvas');
  art.width=wall.width;art.height=wall.height;
  const c=art.getContext('2d');
  const grad=(x,y,u,v,...colors)=>{
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
  };
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  rect(0,0,1536,768,grad(0,420,0,770,'#beb1a0','#eee6d4','#f7f2df'));
  // Fluted glass, chrome jambs and a softly lit window over the counter.
  for(let x=0;x<1536;x+=12){
    rect(x,0,12,768,grad(x,0,x+12,0,'#8b75662b','#fffcecab','#fdf5e220','#907f6729'));
  }
  c.save();
  c.beginPath();c.roundRect(450,478,465,268,[140,140,0,0]);c.clip();
  rect(450,478,465,270,grad(0,480,0,736,'#fffdf0','#fff5d2','#d9dfc5'));
  c.filter='blur(10px)';
  for(let n=0;n<210;n++){
    const x=450+random()*465,y=715-random()*(25+130*Math.pow(Math.abs(x-682)/233,1.5));
    c.fillStyle=['#93a67577','#fff8ceab','#66805a56','#d2da9eab'][n%4];
    c.beginPath();c.arc(x,y,5+random()*21,0,Math.PI*2);c.fill();
  }
  c.filter='none';
  for(const x of [487,553,812,878])rect(x,470,6,280,'#bfae92');
  rect(450,620,466,5,'#e0cdb0');
  c.restore();
  c.beginPath();c.roundRect(450,478,465,268,[140,140,0,0]);c.lineWidth=8;c.strokeStyle='#b83227';c.stroke();
  for(const x of [439,922])rect(x,0,8,768,grad(x,0,x+8,0,'#877c71','#fdfcf9','#ab9e8d'));
  // Scalloped canvas, with a shadow underneath the hem.
  c.save();c.shadowColor='#4c241b50';c.shadowBlur=13;c.shadowOffsetY=10;
  rect(0,0,1536,530,'#a94030');c.restore();
  for(let i=0;i<39;i++){
    const x=i*40;
    c.fillStyle=i%2?grad(x,420,x,549,'#962f21','#bc3829','#b83227'):grad(x,420,x,549,'#c9bfad','#fff8eb','#eae5db');
    c.beginPath();c.roundRect(x-.4,0,40.8,546,[0,0,20,20]);c.fill();
  }
  for(let y=706;y<780;y+=25)for(let x=0;x<1536;x+=25){
    rect(x,y,24,24,grad(x,y,x+18,y+24,'#fffef2','#eae5db','#cfc7bb'));
    rect(x+1,y+1,21,1,'#fffefa');
  }
  rect(0,698,1536,9,grad(0,698,0,707,'#fff9da','#ae3024','#b83227','#7d261e'));
  rect(0,708,1536,3,'#f4d76a');
  paint.filter='blur(3.3px)';
  paint.drawImage(art,-4,-4,1544,776);
  paint.filter='none';
  const backdrop = new THREE.CanvasTexture(wall);
  backdrop.colorSpace = THREE.SRGBColorSpace;
  const shelves = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 16),
    new THREE.MeshBasicMaterial({ map: backdrop }),
  );
  shelves.position.set(0, 8, -4.3);
  counter.add(shelves);
  return counter;
}
