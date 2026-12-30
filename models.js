import {createFilling,ingredient} from './filling.js';
import {creams,fillings} from './product.js';
import * as THREE from 'three';
import {
  initial,
  change,
  shapes,
  recipes,
  colors,
  finishes,
  borders,
  names,
  boxes,
  bases,
} from './product.js';
import { compose } from './design.js';
import { ornament } from './party.js';
import { makeTier } from './cake.js';
export const catalog = [
  ['shape', 'شکل کیک', shapes],
  ['tiers', 'طبقات', ['یک طبقه', 'دو طبقه', 'سه طبقه']],
  ['base', 'اسفنج', bases],
  ['flavors','کرم بین لایه‌ها',creams],['ingredient','مواد میانی',fillings],
  ['color', 'رنگ خامه', colors],
  ['finish', 'بافت خامه', finishes],
  ['border', 'لبه کیک', borders],
  ['topper', 'تزئینات', names],
  ['box', 'جعبه', boxes],
];
export const quantities = (key) => (key === 'tiers' ? [1, 2, 3] : null);
export function modelFor(key, i = 0, count) {
  if(key==='ingredient')return ingredient(i);
  if(key==='base'||key==='flavors'){
    const sample=createFilling({shape:0,base:key==='base'?i:0,cream:key==='base'?-1:i,mix:[]});
    sample.userData.animateAt(1);return sample;
  }
  if (key === 'scene') return new THREE.Group();
  if (key === 'topper') return ornament(i);
  if (key === 'shape') return makeTier({ shape: i, radius: 1, height: 0.62, color: '#ef92a0' });
  const d = initial();
  const plain = { items: [], colors: [0, 1, 0], borders: [0, 0, 0] };
  const patches = {
    tiers: { tiers: count ?? i + 1, weight: count === 3 ? 4 : 2.5 },
    base: { base: i },
    flavors: { recipe: i },
    color: { ...plain, colors: [i, 0, 0] },
    finish: { ...plain, finishes: [i, 0, 0] },
    border: { ...plain, borders: [i, 0, 0] },
    box: { box: i },
  };
  change(d, patches[key] ?? {});
  return compose(d, key === 'box' ? 4 : ['base', 'flavors'].includes(key) ? 1 : 0);
}
