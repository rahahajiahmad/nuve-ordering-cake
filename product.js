import {edible,balance,serviceRows,decorationLimit} from './service.js';
import { heights } from './party.js';
import { footprints, layout, spaceRing } from './arrange.js';
export const shapes = ['گرد', 'بیضی', 'قلب', 'مستطیل'];
export const bases = ['اسفنج وانیلی', 'اسفنج شکلاتی','مخمل قرمز','پسته‌ای'];
export const creams=['وانیلی','شکلاتی','پسته‌ای','توت‌فرنگی','کاراملی'];
export const fillings=['توت‌فرنگی','موز','بلوبری','تمشک','انبه','چیپس شکلات','گردو','خلال پسته','بیسکویت','شکلات سفید'];
export const taste=f=>[bases[f.base],creams[f.cream]&&"کرم "+creams[f.cream],...f.mix.map(i=>fillings[i])].filter(Boolean).join('، ');
export const recipes = [
  'خامه و توت‌فرنگی',
  'کرم شکلاتی و موز',
  'خامه و موز',
  'کرم شکلاتی و توت‌فرنگی',
  'خامه و چیپس شکلات',
  'کرم شکلاتی و چیپس شکلات',
];
export const descriptions = [
  'سبک و میوه‌ای، با ترشی ملایم',
  'غلیظ و شیرین، با موز نرم',
  'ملایم و لطیف، با برش موز',
  'طعم پررنگ کاکائو و ترشی میوه',
  'خامه سبک با تکه‌های ترد',
  'شکلاتی و غلیظ با بافت ترد',
];
export const colors=['وانیلی','صورتی','کره‌ای','پسته‌ای','آسمانی','شکلاتی'];
export const hex=['#f8ebdd','#edacb0','#f4d985','#b4c79d','#aecbdd','#68402f'];
export const colorValue=n=>hex[n]??n;
export const colorName=n=>colors[n]??'رنگ خودت';
export const hasCoating = (d, i) => Boolean(
  (d.coatingMask & (1 << i)) || d.colors[i] !== 0 || d.finishes[i] || d.pipes[i].some(Boolean)
);
export const fitsMix=a=>Array.isArray(a)&&a.length<=4&&a.filter(n=>n<5).length<=3&&a.filter(n=>n>=5).length<=3;
export const finishes = ['صاف', 'بافت کاردکی','موج‌دار','شیار عمودی','نیمه‌پوشیده','روکش چکه‌ای'],
  borders = ['ساده', 'صدفی','گل رز','مرواریدی','چین‌دار','ریسه‌ای','بافت طنابی','شکوفه'],
  boxes = ['پنجره‌دار', 'هدیه شفاف'];
export const names = [
  'توت‌فرنگی',
  'بلوبری',
  'تمشک',
  'گیلاس',
  'حلقه شکلاتی',
  'چیپس شکلات',
  'تکه شکلات',
  'ماکارون',
  'شیرینی پفی',
  'ستاره طلایی',
  'توپک پسته‌ای',
  'سس شکلات',
  'شمع راه‌راه',
  'شمع طلایی',
  'قلب قرمز',
  'پاپیون روبانی',
  'شمع عددی',
];
export const maxima = [8, 20, 12, 12, 10, 20, 8, 24, 10, 6, 12, 1, 12, 12, 5, 4, 1];
// Trial recipes, cm, g/cm³ and tomans. Replace with measured bakery data before sales.
export const rules = {
  density: [0.49, 0.54, 0.5, 0.53, 0.51, 0.55],
  cocoaDelta: 0.015,
  ratios: [[1], [1, 0.7], [1, 0.76, 0.54]],
  minRadius: [7, 10, 12],
  maxRadius: [14.5, 13.25, 15, 13.5],
  minHeight: 6.5,
  maxHeight: 11,
  maxWeight: 8,
  portion: 125,
  boardGap: 4,
  headroom: 6,
  finish: [0, 35000, 20000, 30000, 20000, 45000],
  border: 30000,
  specialColor: 15000,
  lettering: 40000,
  grams: [15, 2, 4, 6, 5, 1, 8, 1, 4, 0, 8, 18, 0, 0, 0, 0, 0],
  kg: 680000,
  ganache: 85000,
  cocoa: 35000,
  tier: 120000,
  pack: [0, 115000],
  extras: [
    18000, 7500, 12000, 4000, 10000, 1500, 15000, 2000, 8500, 12500, 7000, 35000, 15000, 18000, 22000,
    32000, 45000,
  ],
};
export function bill(d) {
  const rows=[['کیک · '+d.weight.toLocaleString('fa-IR')+' کیلوگرم',Math.round(d.weight*rules.kg)]];
  if(d.tiers>1)rows.push(['طبقات اضافه',(d.tiers-1)*rules.tier]);
  rows.push(...serviceRows(d,rules));
  rows.push(['جعبه ' + boxes[d.box], rules.pack[d.box]]);
  return rows;
}
function calculate(d) {
  const f = footprints[d.shape],
    ratios = rules.ratios[d.tiers - 1];
  const minR = rules.minRadius[d.tiers - 1],
    maxR = rules.maxRadius[d.shape];
  const factor =
    (f.area *
      (rules.density[d.recipe] + d.base * rules.cocoaDelta) *
      ratios.reduce((s, k) => s + k * k, 0)) /
    1000;
  const min = 1;
  // A common, increasing scale coordinate makes both width and height monotone.
  const reference = factor * maxR ** 2 * rules.maxHeight;
  const minimum = factor * minR ** 2 * rules.minHeight;
  const exponent =
    Math.log(rules.maxHeight / rules.minHeight) /
    Math.log(reference / minimum);
  const max = rules.maxWeight;
  const target = Math.max(min, Math.min(max, d.requested));
  // Preserve usable ledges on lighter stacked cakes by making the tiers shorter.
  const profileHeight = rules.minHeight * (target / minimum) ** exponent;
  const profileRadius = Math.sqrt(target / (factor * profileHeight));
  const r = d.tiers > 1 ? Math.max(minR, profileRadius) : profileRadius;
  const h = target / (r ** 2 * factor);
  const grams = d.items.reduce((n, p) => n + rules.grams[p.id], d.drizzle ? rules.grams[11] : 0);
  const dimensions = ratios.map((k) => ({
    radius: (r * k) / 10,
    width: +(r * k * f.width).toFixed(1),
    depth: +(r * k * f.depth).toFixed(1),
    height: +h.toFixed(3),
  }));
  return {
    target,
    grams,
    finished: target + grams / 1000,
    min,
    max,
    dimensions,
    weight:target,
    servings: Math.floor((target * 1000) / rules.portion),
    side: Math.ceil(r * Math.max(f.width, f.depth) + rules.boardGap),
    platterRadius:Math.max(1.65+.055*Math.max(0,target-3),
      (r*f.outerRadius+rules.boardGap/2)/10),
    clearance: Math.ceil(
      h * d.tiers + Math.max(rules.headroom, ...d.items.map((p) => (heights[p.id - 12] ?? 0) * 10 + 2)),
    ),
  };
}
const range = (n, max, min = 0) => Number.isInteger(n) && n >= min && n <= max;
const validColor = c => range(c,colors.length-1)||typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
const maxItems = 1600;
export const noDecorationSpace = 'روی کیک جای خالی نیست. برای افزودن، یک یا چند تزیین را کم کن.';
function valid(d) {
  return (
    range(d.requested * 2, rules.maxWeight * 2, 2) &&
    range(d.pattern, 4) &&
    Array.isArray(d.fixedCounts)&&d.fixedCounts.length<=10&&d.fixedCounts.every(id=>range(id,10)&&edible(id))&&
    Array.isArray(d.pipeColors) && d.pipeColors.length===3 &&
    d.pipeColors.every(row=>Array.isArray(row)&&row.length===4&&row.every(c=>c===null||validColor(c))) &&
    Array.isArray(d.pipePalette) && d.pipePalette.length===3 &&
    d.pipePalette.every(row=>Array.isArray(row)&&row.length===4&&row.every(entry=>
      entry && typeof entry==='object' && !Array.isArray(entry) &&
      Object.entries(entry).every(([style,color])=>/^[1-7]$/.test(style)&&validColor(color)))) &&
    range(d.decorScope,2,-1) && Array.isArray(d.pipeScopes) && d.pipeScopes.length===4 && d.pipeScopes.every(n=>range(n,2,-1)) && range(d.density,2) && range(d.boost,10,-1) && d.items?.filter?.(p=>p?.id===12||p?.id===13)?.length<=12 &&
    range(d.digit, 99) && range(d.shuffle, 65535) &&
    typeof d.inscription === 'string' &&
    d.inscription.length <= 18 &&
    range(d.shape, 3) &&
    range(d.tiers, 3, 1) &&
    range(d.weight * 2, rules.maxWeight * 2, 2) &&
    range(d.base, 1) &&
    range(d.recipe, 5) &&
    range(d.box, 1) &&
    range(d.coatingMask, 7) &&
    typeof d.drizzle === 'boolean' &&
    [d.colors, d.finishes, d.borders, d.borderColors].every(
      (arr, i) => Array.isArray(arr) && arr.length === 3 && arr.every((n) => range(n, [5, 5, 7, 5][i]) || ((i===0||i===3)&&typeof n==='string'&&/^#[a-f0-9]{6}$/i.test(n))),
    ) &&
    Array.isArray(d.pipes) && d.pipes.length===3 && d.pipes.every(a=>Array.isArray(a)&&a.length===4&&a.every(i=>range(i,7))) &&
    Array.isArray(d.flavors) && d.flavors.length===3 && d.flavors.every(f=>f&&range(f.base,3)&&range(f.cream,4,-1)&&fitsMix(f.mix)&&new Set(f.mix).size===f.mix.length&&f.mix.every(i=>range(i,9))) &&
    Array.isArray(d.items) &&
    d.items.length <= maxItems &&
    d.items.every((p) => p && p.id !== 11 && range(p.id, names.length - 1)) &&
    maxima.every((max, id) => edible(id)||d.items.filter((p) => p.id === id).length <= max)
  );
}
export function change(d, patch) {
  const { add, remove, target, rebalance, spaceTier, fitAddition, ...values } = patch;
  const next = { ...d, ...values, items: [...(values.items ?? d.items)] };
  if(values.borders && !values.pipes && Array.isArray(values.borders))next.pipes=values.borders.map(n=>[n,0,0,0]);
  if(values.pipes && Array.isArray(values.pipes))next.borders=values.pipes.map(p=>p?.[0]);
  if(!values.flavors && ('recipe' in values || 'base' in values))
    next.flavors=d.flavors.map(f=>({base:next.base,cream:next.recipe===0?-1:next.recipe%2,mix:[[],[1],[1],[0],[5],[5]][next.recipe]??[]}));
  next.requested = values.requested ?? values.weight ?? d.requested;
  if(next.tiers===1&&next.pattern===4)next.pattern=1;
  if (add !== undefined) {
    if (next.items.filter((p) => p.id === add).length >= decorationLimit(d,add,maxima[add]))
      return 'به سقف تعداد این تزئین رسیدید.';
    next.items.push({ id: add, target });
  }
  if (remove !== undefined) {
    const i = next.items.findLastIndex((p) => p.id === remove && (target==null||p.tier===target));
    if (i < 0) return 'از این تزئین روی کیک نیست.';
    next.items.splice(i, 1);
  }
  if (Array.isArray(next.items)&&next.items.filter(p=>p?.id===12||p?.id===13).length>12)return 'حداکثر ۱۲ شمع معمولی جا می‌گیرد.';
  if (fitAddition&&next.items.length>maxItems) return noDecorationSpace;
  if (!valid(next)) return 'این ترکیب پشتیبانی نمی‌شود.';
  const info = calculate(next);
  next.info = info;
  if(next.decorScope>=next.tiers)next.decorScope=next.tiers-1;
  const adjusted = next.weight !== info.target;
  next.weight = info.target;
  const changed =
    d.info &&
    (next.tiers !== d.tiers || next.pattern !== d.pattern || next.shuffle!==d.shuffle ||
      next.shape !== d.shape ||
      info.dimensions.at(-1).radius !== d.info.dimensions.at(-1).radius);
  const candidates = changed ? next.items.map(p=>{
    if(p.pinned&&p.tier<next.tiers)return p;
    const tier=p.target??(next.fixedCounts.includes(p.id)?p.tier:undefined);
    return {id:p.id,target:tier<next.tiers?tier:tier!=null?next.tiers-1:undefined};
  }) : next.items;
  const resizeForAccessory = next.autoDensity && (add !== undefined || remove !== undefined) && !edible(add ?? remove);
  const shrinking=d.info && next.tiers<d.tiers;
  const redistribute=resizeForAccessory||rebalance||
    (values.density!==undefined&&d.info&&values.density!==d.density&&!values.info)||
    (changed&&d.autoDensity&&next.pattern===d.pattern&&next.shuffle===d.shuffle);
  let items=redistribute?balance(next,candidates,maxima):layout(next,candidates);
  if(!items && fitAddition){
    const {target}=fitAddition;
    items=layout(next,candidates.map(p=>edible(p.id)&&!p.pinned&&(target==null||p.tier===target)
      ? {id:p.id,target:target??p.target??p.tier} : p));
  }
  if(!items && shrinking){
    // Reserve manual placements, one of each kind, then repeats as space permits.
    const kinds=new Set(), first=[], repeats=[];
    for(const p of candidates.slice().sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned))){
      (kinds.has(p.id)?repeats:first).push(p);
      kinds.add(p.id);
    }
    items=[];
    for(const p of [...first,...repeats]){
      const target=p.target;
      items=layout(next,[...items,p])??layout(next,[...items,{id:p.id,target}])??items;
    }
  }
  if (!items) return noDecorationSpace;
  if(redistribute || changed || spaceTier!=null){
    items=spaceRing(next,items,Number.isInteger(spaceTier)?spaceTier:undefined);
  }
  next.items = items;
  Object.assign(info, calculate(next));
  info.price = bill(next).reduce((sum, [, amount]) => sum + amount, 0);
  Object.assign(d, next);
  if(shrinking&&items.length<candidates.length){
    const lost=[...new Set(candidates.filter(p=>!items.some(q=>q.id===p.id)).map(p=>names[p.id]))];
    return 'برای جا شدن روی کیک کوچک‌تر، '+(candidates.length-items.length).toLocaleString('fa-IR')+
      ' قطعه کم شد.'+(lost.length?' حذف کامل: '+lost.join('، ')+'‌.':'')+' برای بازگرداندن طرح قبلی، واگرد را بزن.';
  }
  return adjusted
    ? 'وزن به نزدیک‌ترین مقدار مجاز، ' + next.weight.toLocaleString('fa-IR') + ' کیلوگرم، تغییر کرد.'
    : '';
}
export function encode({
  shape,
  tiers,
  weight,
  base,
  recipe,
  colors,
  finishes,
  borders,
  items,
  drizzle,
  box,
  requested,
  pattern,
  borderColors,
  inscription,
  digit, flavors, pipes, shuffle, density, boost, autoDensity, fixedCounts, decorScope, pipeScopes, pipeColors,
  coatingMask = 0,
  pipePalette,
}) {
  return (
    'v3.' +
    JSON.stringify([
      shape,
      tiers,
      weight,
      base,
      recipe,
      colors,
      finishes,
      borders,
      items.map((p) => [p.id,p.x,p.z,p.tier,p.target,!!p.pinned,p.scale]),
      drizzle,
      box,
      requested,
      pattern,
      borderColors,
      inscription,
      digit, flavors, pipes, shuffle, density, boost, autoDensity, fixedCounts, decorScope, pipeScopes, pipeColors,
      coatingMask,
      ...(pipePalette?.some(row=>row.some(entry=>Object.keys(entry).length))?[pipePalette]:[]),
    ])
  );
}
export function initial(query = new URLSearchParams()) {
  const d = {
    shape: 0,
    tiers: 1,
    weight: 1.5,
    base: 0,
    recipe: 0,
    colors: [0, 0, 0],
    coatingMask: 0,
    requested: 1.5,
    pattern: 1, shuffle:0, density:1, boost:-1,autoDensity:false,fixedCounts:[],decorScope:-1,pipeScopes:[-1,-1,-1,-1],
    flavors:Array.from({length:3},()=>({base:0,cream:-1,mix:[]})),
    pipes:Array.from({length:3},()=>[0,0,0,0]),
    borderColors: [0, 0, 0],
    pipeColors: Array.from({length:3},()=>Array(4).fill(null)),
    pipePalette: Array.from({length:3},()=>Array.from({length:4},()=>({}))),
    inscription: '',
    digit: 1,
    finishes: [0, 0, 0],
    borders: [0, 0, 0],
    items: [],
    drizzle: false,
    box: 0,
    notice: '',
  };
  const saved = query.get('design');
  if(saved==='')d.notice='نشانی طرح خالی بود. یک کیک ساده نمایش داده شد.';
  if (saved)
    try {
      let patch;
      if (/^v[23]\./.test(saved)) {
        const [
          shape,
          tiers,
          weight,
          base,
          recipe,
          colors,
          finishes,
          borders,
          list,
          drizzle,
          box,
          requested = weight,
          pattern = 0,
          borderColors = colors,
          inscription = '',
          digit = 1, flavors, pipes, shuffle=0,density=1,boost=-1,autoDensity=false,fixedCounts=[],decorScope=-1,pipeScopes=[-1,-1,-1,-1],pipeColors=d.pipeColors,
          coatingMask = 0,
          pipePalette = d.pipePalette,
        ] = JSON.parse(saved.slice(3));
        if(typeof autoDensity!=='boolean'||!Array.isArray(list)||list.length>maxItems||
          list.some(p=>!Array.isArray(p)||!Number.isFinite(p[1])||!Number.isFinite(p[2])||
            [p[3],p[4]].some(t=>t!=null&&!range(t,tiers-1))))throw new Error('invalid decoration');
        patch = {
          shape,
          requested,
          pattern,
          borderColors,
          inscription,
          digit, shuffle, density, boost, autoDensity, fixedCounts, decorScope, pipeScopes, pipeColors,
          tiers,
          weight,
          base,
          recipe,
          colors,
          coatingMask,
          pipePalette,
          finishes,
          borders,
          ...(flavors?{flavors}:{}), ...(pipes?{pipes}:{}),
          items: list.map(([id,x,z,tier,target,pinned,scale])=>({id,x,z,tier: tier??undefined,target:target??undefined,pinned,scale:scale??undefined})),
          drizzle,
          box,
        };
      } else {
        const [a, b, c, f, e] = saved.split('.');
        if (!/^[0-3][1-3]\d\d[01]$/.test(a)) throw Error();
        patch = {
          shape: +a[0],
          tiers: +a[1],
          weight: +a.slice(2, 4) / 2,
          base: +a[4],
          recipe: b.includes('2') ? 0 : b.includes('0') ? 2 : 4,
          colors: [...c].map((i) => [0, 2, 3, 6, 5, 1, 4, 3][i]),
          borders: f.split('-').map((s) => +/[125]/.test(s)),
          items: [...e]
            .map((i) => ({ id: { 3: 9, 7: 8, 8: 0, 9: 7 }[i] }))
            .filter((p) => p.id !== undefined),
        };
        d.notice = 'طرح قدیمی است. لطفاً طعم، روکش و تزئینات جایگزین را بررسی کنید.';
      }
      if(!saved.startsWith('v3.')){
        const convert=n=>[0,'#fffcfa',1,'#981739',5,3,'#c4a6df'][n]??n;
        for(const k of ['colors','borderColors'])if(patch[k])patch[k]=patch[k].map(convert);
        if(patch.flavors)for(const f of patch.flavors)if(!fitsMix(f.mix)){
          f.mix=f.mix.reduce((a,id)=>fitsMix([...a,id])?[...a,id]:a,[]);
          d.notice='مواد میانی طرح قدیمی متناسب با ظرفیت جدید تنظیم شد.';
        }
        patch.inscription=patch.inscription?.slice(0,18)??'';
      }
      const msg = change(d, patch);
      if (d.info) {
        d.notice += msg;
        return d;
      }
      d.notice = msg;
    } catch {
      d.notice = 'پیوند طرح خوانده نشد. طرح نمونه نمایش داده شده است.';
    }
  change(d, {});
  return d;
}
