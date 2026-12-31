import {fa} from './order-panel.js';
import {toolIcon} from './icons.js';
import {bases,creams} from './product.js';
let context;
export function soundToggle(button,header){
 const b=button(header,'','audio',()=>{
   if(!context){
     context=new AudioContext();context.resume();b.setAttribute('aria-pressed','true');fx('tap');
   }else{context.close();context=null;b.setAttribute('aria-pressed','false')}
 },{cls:'audio-toggle',selected:false});
 b.setAttribute('aria-label','صدای قنادی');b.title='صدای قنادی';
 b.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9H7L12 5V19L7 15H3Z"/><path class="off" d="M16 10l5 5m0-5-5 5"/><path class="on" d="M16 9q3 3 0 6m3-9q6 6 0 12"/></svg>';
 return b;
}
export function fx(kind){
 if(!context)return;
 const c=context,t=c.currentTime;
 if(kind==='cream'||kind==='paper'){
   const n=c.createBuffer(1,c.sampleRate*.56,c.sampleRate),a=n.getChannelData(0);
   for(let i=0;i<a.length;i++)a[i]=(Math.random()-.5)*Math.sin(Math.PI*i/a.length)*.09;
   const src=c.createBufferSource(),filter=c.createBiquadFilter();filter.frequency.value=kind==='cream'?950:3100;
   src.buffer=n;src.connect(filter).connect(c.destination);src.start();return;
 }
 const ring=kind==='bell';
 for(const factor of ring?[1,2.72,4.13]:[1]){
   const o=c.createOscillator(),g=c.createGain();
   const freq=ring?1120*factor:kind==='box'?105:460;
   o.frequency.setValueAtTime(freq,t);if(!ring)o.frequency.exponentialRampToValueAtTime(75,t+.09);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045/factor,t+.008);
   g.gain.exponentialRampToValueAtTime(.0001,t+(ring?1.1:.13));o.connect(g).connect(c.destination);o.start();o.stop(t+1.2);
 }
}
export function finishScene(preview,design,add,button,photo){
 const celebration=add(preview,'div','celebration');
 const ticket=add(celebration,'section','delivery');
 ticket.setAttribute('aria-labelledby','studio-title');
 const caption=add(ticket,'div','delivery-caption');
 add(caption,'span','',fa(design.tiers)+' طبقه');
 add(caption,'span','',fa(design.weight)+' کیلوگرم');
 add(caption,'span','',design.box?'جعبه هدیه شفاف':'جعبه پنجره‌دار');
 const card=button(ticket,'','gift',()=>{
   const flip=card.getAttribute('aria-pressed')!=='true';
   card.setAttribute('aria-pressed',String(flip));
   front.setAttribute('aria-hidden',String(flip));
   back.setAttribute('aria-hidden',String(!flip));
   hintLabel.textContent=flip?'روی کارت':'پشت کارت';
 },{cls:'gift-card',selected:false});
 card.setAttribute('aria-label','برگرداندن کارت هدیه');
 const front=add(card,'span','gift-front');
 add(front,'span','cherry-print');add(front,'bdi','studio-logo','Nuvé');
 add(front,'strong','','به شیرینی لحظه‌های تو');
 const back=add(card,'span','gift-back');back.setAttribute('aria-hidden','true');
 add(back,'strong','','طعم کیکت');
 const image=add(back,'img');image.src=photo;image.alt='';
 const flavors=design.flavors.slice(0,design.tiers);
 const names=flavors.map(f=>bases[f.base].replace('اسفنج ',''));
 const same=flavors.every(f=>f.base===flavors[0].base&&f.cream===flavors[0].cream);
 const cream=creams[flavors[0].cream];
 const summary=same ? 'اسفنج '+names[0]+(cream?'\nکرم '+cream:'') : names.join(' · ');
 add(back,'small','',summary);
 const hint=button(ticket,'','flip-card',()=>card.click(),{cls:'flip-gift'});
 const hintLabel=add(hint,'span','','پشت کارت');
 toolIcon(hint,'flip');
 let cue=0;
 return t=>{
   if(t>=.53&&cue===0){cue++;fx('box')}
   if(t>=.72&&cue===1){cue++;fx('paper')}
   if(t>=.94&&cue===2){cue++;fx('bell')}
   const f=Math.min(1,Math.max(0,(t-.73)/.27)),u=1-(1-f)**3;
   ticket.style.opacity=u;
   ticket.style.transform='translateY('+((1-u)*90)+'px)';
   card.style.transform='perspective(700px) rotateX('+((1-u)*42)+'deg) rotate('+(-3+13*(1-u))+'deg)';
   ticket.inert=t<1;

 };
}
export function numberPicker({design:d,stage,openSheet,dialog,add,button,apply}){
 const body=openSheet('عدد شمع رو انتخاب کن');
 const photo=add(body,'img','number-sample');
 const wheels=add(body,'div','number-wheels');
 let value=d.digit;
 const parts=[Math.floor(value/10),value%10],inputs=[];
 function render(){
   value=parts[0]*10+parts[1];
   inputs.forEach((input,i)=>input.value=i===0&&!parts[0]?'–':fa(parts[i]));
   photo.src=stage.digitPhoto(value);photo.alt='شمع '+fa(value);
 }
 for(const i of [0,1]){
   const col=add(wheels,'div');
   const step=dir=>{parts[i]=(parts[i]+dir+10)%10;render()};
   const label=i?'یکان':'دهگان';
   toolIcon(button(col,'','digit-up'+i,()=>step(1)),'up','افزایش '+label);
   const input=add(col,'input');inputs.push(input);input.inputMode='numeric';input.setAttribute('aria-label',label);
   input.onfocus=()=>input.select();
   input.oninput=()=>{
     const raw=input.value.replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/\D/g,'');
     if(raw.length>1){parts[0]=+raw.at(-2);parts[1]=+raw.at(-1)}
     else parts[i]=+raw;
     render();if(!i&&raw.length===1)inputs[1].focus();else input.select()
   };
   input.onkeydown=e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();step(e.key==='ArrowUp'?1:-1)}};
   toolIcon(button(col,'','digit-down'+i,()=>step(-1)),'down','کاهش '+label);
   let y;
   col.onpointerdown=e=>y=e.clientY;
   col.onpointerup=e=>{if(Math.abs(e.clientY-y)>18)step(e.clientY<y?1:-1)};
   col.onwheel=e=>{e.preventDefault();step(Math.sign(e.deltaY))};
 }
 render();
 button(body,d.items.some(p=>p.id===16)?'تغییر عدد':'افزودن شمع · ۶۵,۰۰۰ تومان','digit-apply',()=>{dialog.close();apply(value)},{cls:'studio-next'});
}
