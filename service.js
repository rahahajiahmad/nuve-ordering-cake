import {diameters} from './party.js';
import {layout,footprints} from './arrange.js';
export const edible=id=>id<=8||id===10;
export const levels=['مینیمال','متعادل','پُرکار'];
// A photo toggles a variety. Steppers change just one piece, never the price tier.
export function decorationPatch(d,id,target,delta=0){
 const matches=p=>p.id===id&&(target==null||p.tier===target);
 const selected=d.items.filter(matches);
 let items=d.items.slice();
 if(!delta && selected.length)items=items.filter(p=>!matches(p));
 else if(delta<0){
   const loose=selected.filter(p=>!p.pinned);
   const pool=loose.length?loose:selected;
   const count=p=>selected.filter(q=>q.tier===p.tier).length;
   const remove=pool.sort((a,b)=>count(a)-count(b)).at(-1);
   if(remove)items.splice(items.indexOf(remove),1);
 }else items.push({id,target});
 if(target!=null)items=items.map(p=>p.id===id&&p.tier===target?{...p,target}:p);
 const fixedCounts=d.fixedCounts.filter(n=>n!==id);
 if((delta||target!=null)&&items.some(p=>p.id===id))fixedCounts.push(id);
 return {items,fixedCounts,autoDensity:true,boost:-1,rebalance:!delta&&target==null,spaceTier:target??'all',
   fitAddition:delta>0?{target}:undefined};
}
// Shelf area excludes the silhouette of the tier above it.
function shelfArea(d,tier){
 const rings=d.info.dimensions;
 const outer=rings[tier].radius, inner=rings[tier+1]?.radius??0;
 return footprints[d.shape].area*(outer*outer-inner*inner);
}
export function decorationLimit(d,id,base){
 if(!edible(id)||!d.info)return base;
 const area=d.info.dimensions.reduce((sum,_,i)=>sum+shelfArea(d,i),0);
 // Reference serving is the largest round single tier (area in square decimetres).
 // Each extra ledge can carry one additional accent if the placement check fits it.
 return Math.min(base*3,Math.max(1,Math.round(base*area/6.53)+d.tiers-1));
}
export function relocateDecorations(d,scope){
 const fixed=d.items.filter(p=>!edible(p.id));
 const groups=new Map();
 for(const p of d.items.filter(p=>edible(p.id))){
   if(!groups.has(p.id))groups.set(p.id,[]);
   groups.get(p.id).push(p);
 }
 let items=fixed;
 const batches=[...groups.values()];
 for(let round=0;round<Math.max(0,...batches.map(g=>g.length));round++){
   for(const group of batches){
     const p=group[round];
     if(!p)continue;
     const piece={id:p.id,...(scope<0?{}:{target:scope})};
     items=layout(d,[...items,piece])??items;
   }
 }
 return {items,decorScope:scope,fixedCounts:[...groups.keys()].filter(id=>items.some(p=>p.id===id)),spaceTier:scope};
}
export function restrictSharedDecorations(d,tier){
 const isShared=p=>edible(p.id)&&p.target==null&&!p.pinned;
 const isRemoved=p=>isShared(p)&&p.tier!==tier;
 const removed=d.items.filter(isRemoved);
 let items=d.items.filter(p=>!isRemoved(p)).map(p=>isShared(p)?{...p,target:tier}:p);
 for(const id of new Set(removed.map(p=>p.id))){
   if(!items.some(p=>p.id===id&&p.tier===tier)){
     items=layout(d,[...items,{id,target:tier}])??items;
   }
 }
 return {items,decorScope:tier};
}
export const presets=[
 ['کلاسیک',0,[1,6,5]],['باغ توت',0,[0,2,3]],['پسته و وانیل',0,[7,9]],['کارامل و بیسکویت',4,[8,6,5]]
];
const flavorFees = [
   ['اسفنج ویژه',80000,f=>f.base!==0],
   ['کرم ویژه',60000,f=>f.cream>0],
   ['ترکیب ویژه مواد میانی',70000,f=>f.mix.length>2]
];
export function flavorSurcharge(d,rules,category,scope=null){
 const [,cost,check]=flavorFees[category];
 const tiers=rules.ratios[d.tiers-1];
 const mass=tiers.reduce((s,r)=>s+r*r,0);
 const share=tiers.reduce((s,r,i)=>s+((scope==null||i===scope)&&check(d.flavors[i])?r*r:0),0);
 return Math.round(d.weight*cost*share/mass);
}
export function pipingSurcharge(d){
 return d.pipes.slice(0,d.tiers).some(p=>p.includes(5)||p.filter(Boolean).length>=3)?120000:0;
}
export function decorationFees(d){
 return {
   edible:d.items.some(p=>edible(p.id))||d.drizzle?[0,90000,180000][d.density]:0,
   party:d.items.some(p=>!edible(p.id)&&p.id!==16)?45000:0,
   numeral:d.items.some(p=>p.id===16)?65000:0
 };
}
export function serviceRows(d,rules){
 const rows=[];
 for(const [i,[title]] of flavorFees.entries()){
   const amount=flavorSurcharge(d,rules,i);
   if(amount)rows.push([title,amount]);
 }
 const piping=pipingSurcharge(d);
 if(piping)rows.push(['خامه‌کاری ویژه',piping]);
 const fees=decorationFees(d);
 if(fees.edible)rows.push(['تزئین '+levels[d.density],fees.edible]);
 if(fees.party)rows.push(['بسته جشن',fees.party]);
 if(fees.numeral)rows.push(['شمع عددی',fees.numeral]);
 return rows;
}
// Allocate a shared area budget, reserve hand-placed pieces and one of each selection.
export function balance(d,items,maxima){
 const groups=new Map(),base=[];
 for(const p of items){
   if(!edible(p.id)||d.fixedCounts.includes(p.id)){base.push(p);continue}
   const key=p.id+'/'+(p.target??'*');
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(p);
 }
 if(!groups.size)return layout(d,items);
 const area=footprints[d.shape].area*d.info.dimensions[0].radius**2;
 const disc=id=>Math.PI*(diameters[id]/2)**2;
 const budget=Math.max(0,area*[.12,.235,.39][d.density]-base.reduce((s,p)=>s+disc(p.id),0));
 const queues=[...groups.values()].map(list=>{
   const {id,target}=list[0],protectedItems=list.filter(p=>p.pinned);
   const anchored=protectedItems.length?protectedItems:list.slice(0,1);
   base.push(...anchored);
   return {id,target,n:anchored.length,rest:list.filter(p=>!anchored.includes(p)),share:[1,.43,.65,.87,.84,.35,.82,1,.81,0,.83][id]};
 });
 // Keep manual pins. Place accessories before auto-arranged fruit.
 const free=p=>p.pinned||!edible(p.id)||d.fixedCounts.includes(p.id)?p:{id:p.id,target:p.target};
 let placed=layout(d,base.map(free));
 if(!placed)return null;
 const total=queues.reduce((s,q)=>s+q.share*(d.boost===q.id?1.75:1),0);
 for(const q of queues){
   // Leave room for a manual increase at the two lighter density settings.
   const cap=Math.ceil(decorationLimit(d,q.id,maxima[q.id])*[.5,.75,1][d.density]);
   q.want=Math.min(cap,Math.max(q.target==null?d.tiers:1,Math.round((q.target==null?budget:budget*shelfArea(d,q.target)/area)*q.share*(q.id===d.boost?1.75:1)/(total*disc(q.id)))));
 }
 let more=true;
 while(more){
   more=false;
   for(const q of queues){
     if(q.n>=q.want||placed.filter(p=>p.id===q.id).length>=decorationLimit(d,q.id,maxima[q.id]))continue;
     const result=layout(d,[...placed,free(q.rest.shift()??{id:q.id,target:q.target})]);
     if(result){placed=result;q.n++;more=true}else q.want=q.n;
   }
 }
 return placed;
}
