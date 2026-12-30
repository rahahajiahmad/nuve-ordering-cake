// CSS OKLCH -> sRGB, reducing chroma instead of clipping shaded channels.
export function icingColor(h,s,l){
 const a=h*Math.PI/180,L=l/100;
 let C=s*.002;
 for(let i=0;i<35;i++,C*=.89){
   const A=C*Math.cos(a),B=C*Math.sin(a);
   const x=(L+.39633778*A+.21580376*B)**3,y=(L-.10556135*A-.06385417*B)**3,z=(L-.08948418*A-1.29148555*B)**3;
   const rgb=[4.076742*x-3.307712*y+.23097*z,-1.268438*x+2.609757*y-.341319*z,-.004196*x-.703419*y+1.707615*z];
   if(rgb.every(v=>v>=0&&v<=1))return '#'+rgb.map(v=>Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055)).toString(16).padStart(2,'0')).join('');
 }
}
function sliders(hex){
 const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 const x=Math.cbrt(.412222*r+.536333*g+.051446*b),y=Math.cbrt(.211903*r+.680700*g+.107397*b),z=Math.cbrt(.088302*r+.281719*g+.629979*b);
 const A=1.977998*x-2.428592*y+.450594*z,B=.025904*x+.782772*y-.808676*z;
 return [(360+Math.atan2(B,A)*180/Math.PI)%360,Math.hypot(A,B)*500,(.210454*x+.793618*y-.004072*z)*100];
}
export function openMixer({panel,add,button,stage,start,tint,tier,apply}){
 const tools=document.querySelector('.header-tools');
 tools.inert=true;
 const node=add(panel,'section','mixer');
 node.setAttribute('aria-label','رنگ خودت');
 const heading=add(node,'div','mix-row');
 add(heading,'b','','رنگ سفارشی');
 const patch=add(heading,'i','mix-chip');
 let color=start,frame;
 const preview=stage.tint(tint,tier);
 const ranges=['طیف','شدت','روشنایی'].map((title,i)=>{
   const row=add(node,'label','mix-row',title);
   const input=add(row,'input');input.type='range';input.min=i===2?31:0;input.max=[360,100,96][i];
   input.oninput=()=>paint(icingColor(...ranges.map(el=>+el.value)));return input;
 });
 function paint(value){
   color=value;patch.style.background=value;
   const h=ranges[0].value;
   ranges[1].style.background='linear-gradient(to right,#aaa,'+icingColor(h,95,67)+')';
   ranges[2].style.background='linear-gradient(to right,'+icingColor(h,60,31)+','+icingColor(h,60,96)+')';
   cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>preview(color));
 }
 function set(hex){sliders(hex).forEach((v,i)=>ranges[i].value=Math.round(v));paint(hex)}
 let recent=[];
 try{recent=JSON.parse(localStorage.getItem('nuve-shades')||'[]').filter(v=>/^#[a-f0-9]{6}$/i.test(v)).slice(0,3)}catch{}
 const previous=add(node,'div','mix-row');
 button(previous,'رنگ اولیه','reset-color',()=>set(start),{cls:'link'});
 recent.forEach((v,i)=>{
   const b=button(previous,'','recent'+i,()=>set(v),{cls:'mix-chip'});b.style.background=v;b.setAttribute('aria-label','رنگ اخیر '+(i+1).toLocaleString('fa-IR'));
 });
 const actions=add(node,'div','mix-row');
 function close(commit){
   tools.inert=false;cancelAnimationFrame(frame);preview();node.remove();panel.classList.remove('mixing');
   window.removeEventListener('popstate',cancel);
   if(commit){
     try{localStorage.setItem('nuve-shades',JSON.stringify([...new Set([color,...recent])].slice(0,3)))}catch{}
     apply(color);
   }
 }
 function cancel(){close(false)}
 window.addEventListener('popstate',cancel);
 button(actions,'انصراف','cancel-color',cancel,{cls:'studio-back'});
 button(actions,'تأیید رنگ','apply-color',()=>close(true),{cls:'studio-next'});
 node.onkeydown=e=>{if(e.key==='Escape')cancel()};
 panel.classList.add('mixing');set(start);ranges[0].focus({preventScroll:true});
}
