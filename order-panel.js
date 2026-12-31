import {taste,colorName} from './product.js';
import {toolIcon} from './icons.js';
import {
  bill,
  encode,
  initial,
  shapes,
  bases,
  recipes,
  colors,
  finishes,
  borders,
  boxes,
  names,
  rules,
} from './product.js';
import { digits, validContact, dateLabel, slotText } from './pickup-times.js';

export const fa = (n) => n.toLocaleString('fa-IR', { maximumFractionDigits: 1 }).replaceAll('٬', ',');
export const money = (n) => fa(n) + ' تومان';
export const dims = (t, shape) =>
  (shape ? 'عرض ' + fa(t.width) + '، عمق ' + fa(t.depth) : 'قطر ' + fa(t.width)) +
  '، ارتفاع ' +
  fa(t.height) +
  ' سانتی‌متر';
export const patterns = ['هلالی', 'دورتادور','مرکزی','پراکنده','آبشاری'];
export function lines(d) {
  const list = [
    [
      'کیک',
      shapes[d.shape] +
        ' · ' +
        fa(d.tiers) +
        ' طبقه · ' +
        fa(d.weight) +
        ' کیلوگرم · حدود ' +
        fa(d.info.servings) +
        ' نفر',
      0,
    ],

  ];
  d.info.dimensions.forEach((t, i) =>
    list.push([
      'طبقه ' + fa(i + 1),
      [
        taste(d.flavors[i]), colorName(d.colors[i]),
        finishes[d.finishes[i]],
        d.pipes[i].map((id,j)=>id?['بالا','پایین','دیواره','اتصال'][j]+' '+borders[id]+' '+colorName(d.pipeColors[i][j]??d.borderColors[i]):'').filter(Boolean).join('، '),
        dims(t, d.shape),
      ].join('، '),
      2,
      i,
    ]),
  );
  const extras = names.flatMap((name, i) => {
    const n = i === 11 ? +d.drizzle : d.items.filter((p) => p.id === i).length;
    return n ? [name + (i === 16 ? ' ' + fa(d.digit) : '') + ' × ' + fa(n)] : [];
  });
  list.push([
    'تزئین',
    extras.length ? patterns[d.pattern] + ' · ' + extras.join('، ') : 'بدون تزئین',
    3,
  ]);

  list.push([
    'جعبه',
    boxes[d.box] +
      ' · ' +
      [d.info.side, d.info.side, d.info.clearance].map(fa).join(' × ') +
      ' سانتی‌متر',
  ]);
  return list;
}
export function createOrder({add,design:d}){
  const draftTime=Date.now();
  function receipt(parent){
    const paper = add(parent, 'article', 'receipt');
    const head = add(paper, 'div', 'receipt-head');
    add(head, 'bdi', 'studio-logo', 'Nuvé');
    add(
      head,
      'strong',
      '',
      'پیش‌فاکتور آزمایشی',
    );
    add(
      paper,
      'small',
      '',
      new Date(draftTime).toLocaleString('fa-IR', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    );
    add(paper,'p','receipt-flavor',shapes[d.shape]+' · '+fa(d.weight)+' کیلو');
    d.flavors.slice(0,d.tiers).forEach((f,i)=>add(paper,'p','',fa(i+1)+' · '+taste(f)));
    const rows = add(paper, 'dl', 'receipt-lines');
    for (const [label, value] of bill(d)) {
      const row = add(rows, 'div');
      add(row, 'dt', '', label);
      add(row, 'dd', '', fa(value));
    }
    const total = add(paper, 'div', 'receipt-total');
    add(total, 'strong', '', 'جمع کل');
    add(total, 'strong', '', money(d.info.price));
    const spec = add(paper, 'details', 'spec');
    toolIcon(add(spec, 'summary', '', 'مشخصات ساخت و چیدمان'),'down');
    lines(d).forEach(([k, v]) => add(spec, 'p', '', k + ' · ' + v));
    if (d.items.length) add(spec, 'small', '', 'موقعیت از مرکز، به سانتی‌متر، راست و جلو');
    d.items.forEach((p) =>
      add(spec, 'div', '', names[p.id] + ' · ' + fa(p.x * 10) + '، ' + fa(p.z * 10)),
    );
  }
  return {receipt};
}
