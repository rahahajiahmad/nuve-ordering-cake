import {fitsMix,maxima} from './product.js';
import {layout} from './arrange.js';
export function flavorPatch(d,scope,id,replace){
  const remove=scope==null?d.flavors.slice(0,d.tiers).every(f=>f.mix.includes(id)):d.flavors[scope].mix.includes(id);
  const flavors=d.flavors.map((f,i)=>{
    if(i>=d.tiers||scope!=null&&i!==scope||!remove&&f.mix.includes(id))return f;
    const full=!fitsMix([...f.mix,id]);
    const mix=f.mix.filter(v=>v!==id&&(!full||v!==replace));
    if(!remove)mix.push(id);
    return {...f,cream:f.cream<0?d.flavors[scope??0].cream:f.cream,mix};
  });
  return flavors.every(f=>fitsMix(f.mix))?{flavors}:null;
}

export function pipingPatch(d,tiers,position,style,color){
  const pipes=d.pipes.map(row=>row.slice());
  const pipeColors=d.pipeColors.map(row=>row.slice());
  const pipePalette=d.pipePalette.map(row=>row.slice());
  for(const i of tiers){
    const previous=pipes[i][position];
    const saved={...pipePalette[i][position]};
    if(previous) saved[previous]=pipeColors[i][position]??d.borderColors[i];
    if(color!==undefined){
      if(!previous)continue;
      saved[previous]=color;
      pipeColors[i][position]=color;
    }else{
      pipes[i][position]=style;
      pipeColors[i][position]=style?saved[style]??null:null;
    }
    pipePalette[i][position]=saved;
  }
  return {pipes,pipeColors,pipePalette};
}

export function restrictSharedPiping(d,tier,position){
  const eligible=d.pipes.slice(0,d.tiers).map((_,i)=>i).filter(i=>position!==3||i>0);
  const style=d.pipes[tier][position];
  const color=d.pipeColors[tier][position]??d.borderColors[tier];
  if(!style||!eligible.includes(tier)||!eligible.every(i=>
    d.pipes[i][position]===style&&(d.pipeColors[i][position]??d.borderColors[i])===color))return null;
  return pipingPatch(d,eligible.filter(i=>i!==tier),position,0);
}
export const densities=['','کم','متوسط','زیاد'];
const servings=[[2,4,6],[4,8,12],[3,5,8],[2,4,6],[2,4,7],[4,8,14],[2,4,7],[1,3,5],[2,4,6],null,[2,4,6]];
export function portions(d,id,target){
  if(!servings[id])return null;
  const radius=d.info.dimensions[target??0].radius;
  const multiplier=Math.min(1.35,Math.max(.56,radius**2));
  const sizes=[0];
  for(const n of servings[id])sizes.push(Math.min(maxima[id],Math.max(sizes.at(-1)+1,Math.round(n*multiplier))));
  return sizes;
}
export function portionPatch(d,id,target,count){
  const matches=p=>p.id===id&&(target==null||p.tier===target);
  const items=d.items.slice();
  let n=items.filter(matches).length;
  while(n>count){
    const idx=items.findLastIndex(p=>matches(p)&&!p.pinned);
    items.splice(idx<0?items.findLastIndex(matches):idx,1);n--;
  }
  while(n<count){items.push({id,target});n++}
  if(items.filter(p=>p.id===id).length>maxima[id])return null;
  const placed=layout(d,items);
  return placed?{items:placed}:null;
}
