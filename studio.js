import {edible,levels,presets,decorationPatch,flavorSurcharge,pipingSurcharge,decorationFees,restrictSharedDecorations} from './service.js';
import {fillSurface} from './arrange.js';
import {soundToggle,finishScene,numberPicker,fx} from './celebrate.js';
import {toolIcon} from './icons.js';
import {bill} from './product.js';
import {colorName,colorValue} from './product.js';
import {openMixer} from './palette.js';
import './mixer.css';
import {flavorPatch,pipingPatch,restrictSharedPiping} from './choices.js';
import {createFilling,ingredient} from './filling.js';
import {creams,fillings,taste} from './product.js';
import {
  initial,
  change,
  encode,
  shapes,
  bases,
  colors,
  hex,
  hasCoating,
  finishes,
  borders,
  names,
  maxima,
  boxes,
  rules,
  noDecorationSpace,
} from './product.js';
import { createStage } from './stage.js';
import { createOrder, lines, patterns, dims, money, fa } from './order-panel.js';
import { digits, slotText } from './pickup-times.js';
import { compose } from './design.js';
import { ornament } from './party.js';
import { makeTier } from './cake.js';
import './studio.css';
import './cherry.css';
import './delivery.css';
const steps = [
  ['اندازه', 'چه شکلی باشه؟', 'انتخاب طعم'],
  ['طعم', 'داخل کیک چی باشه؟', 'انتخاب خامه'],
  ['خامه', 'خامه‌کاری دلخواهت', 'انتخاب تزئینات'],
  ['تزئین', 'روی کیک چی بذاریم؟', 'انتخاب جعبه'],
  ['سفارش', 'انتخاب جعبه', 'تأیید نهایی'],
];
const groups = [
  ['میوه', [0, 1, 2, 3]],
  ['شکلات', [4, 5, 6, 11]],
  ['قنادی', [7, 8, 10]],
  ['جشن', [12, 13, 16, 14, 15, 9]],
];
const tierLabel = ['پایین', 'وسط', 'بالا'];
const level = (i, n) => 'طبقه ' + fa(i + 1) + (n > 1 ? ' · ' + tierLabel[i === n - 1 ? 2 : i] : '');
const inspiration = [
  ['باغ توت', { recipe: 0, colors: [0, 0, 0], pattern: 0 }, [0, 0, 2, 2, 1, 1, 1, 10, 10]],
  [
    'شکلات تلخ',
    { recipe: 5, base: 1, colors: [5, 0, 0], pattern: 2, drizzle: true },
    [4, 4, 6, 1, 1, 2, 2],
  ],
  ['جشن رز', { colors: [1, 0, 0], borders: [1, 0, 0], pattern: 1 }, [12, 13, 8, 8, 7, 7, 7, 7]],
];
function add(parent, tag, cls = '', text = '') {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  parent.append(e);
  return e;
}
function button(parent, label, key, fn, { cls = '', selected, disabled = false } = {}) {
  const el = add(parent, 'button', cls, label);
  el.type = 'button';
  el.dataset.control = key;
  el.onclick = fn;
  el.disabled = disabled;
  if (selected !== undefined) el.setAttribute('aria-pressed', String(selected));
  if (cls === 'layout-trigger') {
    el.setAttribute('aria-haspopup','dialog');
    toolIcon(el,'down');
  }
  return el;
}
export function openStudio(renderer, scene, query) {
  const design = initial(query);
  let page = /^[0-4]$/.test(query.get('step')) ? +query.get('step') : 0;
  let shared=true,position=0,active = 0,
    flavorTier = -1,
    finishTier = -1,
    pipeTier = -1,
    group = 0,
    checkout = 'edit',
    busy = false,
    message = design.notice || (query.has('step')&&!/^[0-4]$/.test(query.get('step'))?'مرحله نامعتبر بود. از اندازه شروع کن.':''),
    toastTimer;
  const undo = [],
    redo = [];
  const cameraTier = () => page===3 && shared ? design.tiers-1 : active;
  const inScope = i => shared ? i<design.tiers : i===active;
  const canvas = renderer.domElement;
  document.body.className = 'studio';
  document.title = 'Nuvé | استودیوی کیک';
  const header = add(document.body, 'header', 'studio-header');
  const identity = add(header, 'div', 'studio-identity');
  const logo = add(identity, 'strong', 'studio-logo', 'Nuvé');

  const tools = add(header, 'div', 'header-tools');
  const menuButton=button(tools,'','tools-menu',()=>{}, {cls:'tools-trigger'});
  toolIcon(menuButton,'menu','منوی استودیو');
  const menu=add(tools,'div','studio-menu');
  menu.id='studio-menu';
  menu.popover='auto';
  menuButton.setAttribute('popovertarget',menu.id);
  const ideas = button(menu, 'طرح‌های آماده', 'inspire', showIdeas);
  toolIcon(ideas,'grid');
  toolIcon(button(menu,'مقایسه دو طرح','compare',compare),'layout');
  add(soundToggle(button,menu),'span','','صدای قنادی');
  const overview=button(menu,'','overview',()=>{
    stage.setOverall(!stage.overall);
    cameraLabel();
    menu.hidePopover();
    menuButton.focus({preventScroll:true});
  });
  toolIcon(overview,'fit');
  const overviewLabel=add(overview,'span');
  const reverse = button(menu, 'واگرد', 'undo', () => restore(undo, redo), { cls: 'history' });
  const repeat = button(menu, 'انجام دوباره', 'redo', () => restore(redo, undo), { cls: 'history' });
  toolIcon(reverse,'undo','واگرد');
  toolIcon(repeat,'redo','انجام دوباره');
  const preview = add(document.body, 'section', 'studio-preview');
  preview.append(canvas);
  canvas.className = 'stage';
  canvas.setAttribute('aria-label', 'پیش‌نمایش سه‌بعدی کیک');
  canvas.tabIndex = 0;
  const note = add(preview, 'div', 'studio-preview-note');
  const layoutButton=button(preview,'','layouts',showLayouts,{cls:'layout-trigger layout-on-cake'});
  layoutButton.setAttribute('aria-haspopup','dialog');
  toolIcon(layoutButton,'down');
  const layoutName=add(layoutButton,'span');
  const dismissHint=()=>{if(page!==2||shared)note.hidden=true};
  canvas.addEventListener('pointerdown',dismissHint);
  canvas.addEventListener('wheel',dismissHint,{passive:true});
  const panel = add(document.body, 'main', 'studio-panel');
  const navigation = add(panel, 'nav', 'studio-steps');
  navigation.setAttribute('aria-label', 'مراحل طراحی');
  const options = add(panel, 'section', 'studio-options');
  options.setAttribute('aria-labelledby', 'studio-title');
  const footer = add(panel, 'footer', 'studio-footer');
  const scrollHint = button(footer, '', 'scroll-more', scrollFurther, { cls: 'scroll-more' });
  scrollHint.hidden = true;
  const hintLabel = add(scrollHint, 'span');
  toolIcon(scrollHint, 'down');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let revealedPiping = false;
  function nextSection() {
    const bottom = options.getBoundingClientRect().bottom;
    for (const section of options.querySelectorAll('[data-guide]')) {
      if (section.getBoundingClientRect().top + 100 > bottom) return section;
      if (section.dataset.guide === 'finish') {
        const hiddenCard = [...section.querySelectorAll('.studio-tile')]
          .find(card => card.getBoundingClientRect().bottom > bottom + 2);
        if (hiddenCard) return hiddenCard;
      }
    }
  }
  function scrollFurther() {
    const target = nextSection();
    const distance = target
      ? target.getBoundingClientRect().top - options.getBoundingClientRect().top - 12
      : options.clientHeight * .8;
    options.scrollBy({top: target ? distance : Math.max(100, options.clientHeight * .8),
      behavior: reducedMotion.matches ? 'instant' : 'smooth'});
  }
  function revealSection(key) {
    const target = options.querySelector('[data-guide="' + key + '"]');
    if (!target) return;
    const bounds = options.getBoundingClientRect();
    const top = target.getBoundingClientRect().top;
    if (top + 160 <= bounds.bottom) return;
    options.scrollBy({top: top - bounds.top - 12, behavior: reducedMotion.matches ? 'instant' : 'smooth'});
  }
  function updateScrollHint() {
    const last = options.lastElementChild;
    const bottom = options.getBoundingClientRect().bottom;
    const remaining = last ? last.getBoundingClientRect().bottom - bottom : 0;
    const space = footer.classList.contains('has-guide') ? 36 : 0;
    const overflow = options.clientHeight > 0 && remaining + options.scrollTop > space + 2;
    footer.classList.toggle('has-guide', overflow);
    scrollHint.hidden = !overflow || remaining <= 2;
    if (scrollHint.hidden) return;
    const labels = {cream:'انتخاب کرم بین لایه‌ها', filling:'انتخاب مواد میانی', finish:'انتخاب پوشش', glaze:'رنگ روکش چکه‌ای', piping:'انتخاب ماسوره'};
    const fallback = ['ادامه تنظیمات اندازه', options.querySelector('.filling-grid') ? 'مواد میانی بیشتر' : 'ادامه انتخاب طعم', 'ادامه خامه‌کاری', 'تزئینات بیشتر', 'ادامه سفارش'];
    const target = nextSection();
    const label = target?.classList.contains('studio-tile')
      ? 'پوشش‌های بیشتر و ماسوره'
      : labels[target?.dataset.guide] || fallback[page];
    if (hintLabel.textContent !== label) hintLabel.textContent = label;
  }
  options.addEventListener('scroll', updateScrollHint, { passive: true });
  const optionsSize = new ResizeObserver(updateScrollHint);
  optionsSize.observe(options);
  document.fonts.ready.then(updateScrollHint);
  const status = add(footer, 'p', 'studio-status');
  status.setAttribute('role', 'status');
  status.hidden = true;
  const price = add(footer, 'div', 'studio-estimated-price');
  const context = add(price, 'span');
  const amount = button(price,'','price-details',()=>{
    const body=openSheet('جزئیات قیمت');
    for(const [name,value] of bill(design)){
      const line=add(body,'div','fee-row');add(line,'span','',name);add(line,'b','',value?money(value):'پایه');
    }
    const total=add(body,'div','fee-total');
    add(total,'strong','','جمع');
    add(total,'strong','',money(design.info.price));
  },{cls:'price-details'});
  const priceLabel = add(amount,'span');
  toolIcon(amount,'receipt');
  amount.setAttribute('aria-haspopup','dialog');
  const actions = add(footer, 'div', 'studio-actions');
  const next = button(actions, '', 'next', forward, { cls: 'studio-next' });
  const back = button(actions, 'بازگشت', 'back', goBack, { cls: 'studio-back' });
  const dialog = add(document.body, 'dialog', 'sheet');
  dialog.dir='rtl';
  dialog.setAttribute('aria-labelledby','sheet-heading');
  let opener;
  dialog.addEventListener('close',()=>{
    if(dialog.open || document.activeElement!==document.body || !opener)return;
    document.querySelector('[data-control="'+CSS.escape(opener)+'"]')?.focus({preventScroll:true});
  });
  const order = createOrder({ add, button, announce, design });
  const stage = createStage(renderer, scene, design,items=>mutate({items},false),i=>{
    if(busy||panel.classList.contains('mixing'))return;active=i;shared=false;refresh(false,true);
  });
  const camera = add(preview, 'div', 'tools');
  const view = button(
    camera,
    '',
    'view',
    () => {
      const on = !stage.overhead;
      stage.setOverhead(on);
      cameraLabel(on);
    },
    { cls: 'camera-switch' },
  );
  const zoom = button(
    camera,
    '',
    'zoom',
    () => {
      stage.setZoom(!stage.zoomed);
      cameraLabel();
    },
    { cls: 'camera-switch' },
  );
  function cameraLabel(top = stage.overhead) {
    view.hidden = false;
    zoom.hidden = false;
    overview.hidden = page !== 2 && page !== 3;
    view.setAttribute('aria-pressed', String(top));
    toolIcon(view,top?'angle':'top',top?'نمای زاویه‌دار':'نمای بالا');
    toolIcon(zoom,stage.zoomed?'minus':'plus',stage.zoomed?'دورتر':'نزدیک‌تر');
    overviewLabel.textContent=stage.overall?'نمای نزدیک کیک':'نمای کامل کیک';
  }
  canvas.addEventListener('pointerup', () => cameraLabel());
  canvas.addEventListener('wheel',()=>cameraLabel());
  canvas.addEventListener('dblclick',()=>cameraLabel());
  canvas.addEventListener('keydown',event=>{
    if(busy||camera.hidden||event.altKey||event.ctrlKey||event.metaKey)return;
    const key=event.key;
    if(key==='Home')stage.setOverall(true);
    else if(key==='+'||key==='='||key==='-')stage.setZoom(key!=='-');
    else if(key==='ArrowUp'||key==='ArrowDown')stage.setOverhead(key==='ArrowUp');
    else return;
    event.preventDefault();
    cameraLabel();
  });
  const tabs = steps.map(([name], i) => {
    const el = button(navigation, '', 'step-' + i, () => go(i), { cls: 'studio-step' });
    add(el, 'span', 'studio-step-index', fa(i + 1));
    add(el, 'span', 'studio-step-label', name);
    return el;
  });
  function announce(text = '') {
    clearTimeout(toastTimer);
    status.hidden = !text;
    status.textContent = text;
    if (text) toastTimer = setTimeout(() => (status.hidden = true), 5800);
  }
  function openSheet(title) {
    if(!dialog.contains(document.activeElement))opener=document.activeElement?.dataset.control;
    if(menu.matches(':popover-open')){
      menu.hidePopover();
      opener=menuButton.dataset.control;
    }
    dialog.replaceChildren();
    const h = add(dialog, 'div', 'sheet-title');
    add(h, 'h2', '', title).id='sheet-heading';
    button(h, 'بستن', 'close', () => dialog.close(), { cls: 'link' });
    const body = add(dialog, 'div', 'sheet-body');
    dialog.showModal();
    return body;
  }
  function read(str) {
    return initial(new URLSearchParams({ design: str }));
  }
  function restore(source, dest) {
    if (!source.length || busy) return;

    dest.push(encode(design));
    Object.assign(design, read(source.pop()));
    active = Math.min(active, design.tiers - 1);
    checkout = 'edit';
    refresh(true, true);
  }
  function mutate(patch, animate = true, confirmed = false) {
    if(busy)return false;
    const prev = design.info,
      snapshot = encode(design),
      previous = design.weight;
    const trial={...design};
    message = change(trial, patch);
    if (prev === trial.info) {
      announce(message);
      return false;
    }
    if(!confirmed){
      const reasons=[];
      if(patch.density!=null&&design.fixedCounts.length&&!patch.info)
        reasons.push('تعدادهای دستی با تعداد خودکار جایگزین می‌شوند.');
      const resized=['tiers','shape','weight'].some(k=>k in patch&&patch[k]!==design[k]);
      if(resized){
        const lost=[...new Set(design.items.filter(p=>!trial.items.some(q=>p.id===q.id)).map(p=>names[p.id]))];
        if(lost.length)reasons.push('برای '+lost.join('، ')+' جا نیست و از طرح حذف می‌شود.');
        const moved=design.items.filter(p=>p.pinned&&!trial.items.some(q=>q.pinned&&q.id===p.id&&q.tier===p.tier&&q.x===p.x&&q.z===p.z));
        if(moved.length)reasons.push('جای دستی '+fa(moved.length)+' تزیین قابل حفظ نیست.');
      }
      if(reasons.length){
        const body=openSheet('تغییر چیدمان');
        add(body,'p','limit-reason',reasons.join(' '));
        add(body,'p','limit-reason','تعداد تزیینات از '+fa(design.items.length)+' به '+fa(trial.items.length)+' می‌رسد.');
        add(body,'p','limit-reason','مبلغ جدید '+money(trial.info.price));
        button(body,'اعمال تغییر','confirm-change',()=>{dialog.close();mutate(patch,animate,true)},{cls:'studio-next'});
        return false;
      }
    }
    Object.assign(design,trial);
    if (previous !== design.weight && patch.weight === undefined)
      message = (message.includes('واگرد')?message+' ':'') +
        'وزن سازگار با این انتخاب ' +
        fa(design.weight) +
        ' کیلو است. وزن درخواستی شما ' +
        fa(design.requested) +
        ' کیلوست.';
    if(patch.flavors)fx(patch.flavors[active].cream!==undefined&&patch.flavors[active].mix.length===0?'cream':'tap');
    else if(page===3)fx('tap');
    if (encode(design) !== snapshot) {
      undo.push(snapshot);
      if (undo.length > 60) undo.shift();
      redo.length = 0;
    }
    active = Math.min(active, design.tiers - 1);
    refresh(true, animate);
    return true;
  }
  function go(i, index = 0, state = 'edit', push = true) {
    if (busy || i < 0 || i > 4) return;
    if(page===1)flavorTier=shared?-1:active;
    checkout = state;
    page = i;
    shared=i!==1||flavorTier<0||design.tiers===1;
    active = Math.min(shared?index:flavorTier, design.tiers - 1);
    message = '';
    refresh(false, true, push);
    options.querySelector('h1').focus({ preventScroll: true });
  }
  function goBack() {
    if (checkout === 'done') go(4);
    else if (checkout === 'bill') go(4);
    else if (checkout === 'review') go(4);
    else if(page===1&&!shared&&active>0){
      active--;
      refresh(false,true);
    }
    else go(page - 1);
  }
  window.addEventListener('popstate', () => {
    if (busy) {
      busy=false;
      panel.inert=tools.inert=false;
      document.body.classList.remove('wrapping');
    }
    if(dialog.open)dialog.close();
    const params = new URLSearchParams(location.search);
    const i = /^[0-4]$/.test(params.get('step'))?Number(params.get('step')):0;
    go(
      i,
      0,
      i === 4 && ['bill'].includes(params.get('review'))
        ? params.get('review')
        : 'edit',
      false,
    );
  });
  function sync(push) {
    query.set('demo', 'studio');
    query.set('step', page);
    query.set('design', encode(design));
    if (checkout === 'edit' || checkout === 'done') query.delete('review');
    else query.set('review', checkout);
    history[push ? 'pushState' : 'replaceState'](null, '', '?' + query);
  }
  function section(title, detail = '', guide) {
    const group = add(options, 'section', 'studio-group');
    if (guide) group.dataset.guide = guide;
    if (title) {
      const heading = add(group, 'div', 'studio-group-head');
      add(heading, 'h2', '', title);
      if (detail) add(heading, 'small', '', detail);
    }
    return group;
  }
  function sample(category, i, tier=active) {
    const d = design,
      shape = d.shape;
    if (category === 'topper') return ornament(i, 0, false, d.digit);
    if(category==='ingredient')return ingredient(i);
    if(category==='base'||category==='cream'){
      const o=createFilling({shape:0,base:category==='base'?i:0,cream:category==='cream'?i:-1,mix:[]},.62);
      o.userData.animateAt?.(1);return o;
    }
    if(category==='pattern'){
      const demo=initial();
      change(demo,{shape,pattern:i,tiers:i===4?2:1,items:[0,1,2,1,0,1,2].map(id=>({id}))});
      return compose(demo,0);
    }
    if (category === 'box') return compose({ ...d, box: i }, 4);
    const shapeOnly = category === 'shape';
    return makeTier({
      shape: shapeOnly ? i : shape,
      radius: 1,
      height: shapeOnly ? 0.59 : 0.83,
      color: colorValue(d.colors[tier]),
      finish: category === 'finish' ? i : d.finishes[tier],
      pipes: category === 'border' ? Array.from({length:4},(_,site)=>site===position?i:0) : [0],
      pipeColors: d.pipeColors[tier].map((c,site)=>colorValue(
        (category==='border'&&i!==d.pipes[tier][site]?d.pipePalette[tier][site][i]:c)??d.borderColors[tier])),
      borderColor: colorValue(d.borderColors[tier]),
      base: d.flavors[tier].base,cream:d.flavors[tier].cream,
      recipe: d.recipe,
    });
  }
  function thumbnail(parent, category, i, tier=active) {
    const image = add(parent, 'img', 'studio-thumbnail');
    image.alt = '';
    const key = ['ingredient','cream','base'].includes(category)?category+i:category==='pattern'?category+i+design.shape:
      category +
      i +
      '-' +
      (category === 'shape'
        ? [design.colors[tier], design.finishes[tier], design.base, design.recipe].join('/')
        : category === 'topper'
          ? i === 16
            ? design.digit
            : ''
          : category === 'box'
            ? encode(design)
            : [
                design.shape,
                design.flavors[tier].base,
                design.flavors[tier].cream,
                design.colors[tier],
                design.finishes[tier],
                design.borderColors[tier],
                design.weight,
                design.tiers,
              ].join('/'));
    const pipeColor=i===design.pipes[tier][position]?design.pipeColors[tier][position]:design.pipePalette[tier][position][i];
    image.src = stage.thumbnail(category==='border'?key+'/'+position+'/'+pipeColor:key, () => sample(category, i,tier));
    return image;
  }
  function tiles(parent, labels, current, category, select, gridClass = '', text = [], tier=active) {
    const grid = add(parent, 'div', 'studio-tiles ' + gridClass);
    labels.forEach((label, i) => {
      const card = button(grid, '', category + i, () => select(i), {
        selected: Array.isArray(current)?current.includes(i):current === i,
        cls: 'studio-tile',
      });
      thumbnail(card, category, i,tier);
      const body = add(card, 'span', 'studio-tile-copy');
      add(body, 'b', '', label);
      if (text[i]) add(body, 'small', '', text[i]);
    });
  }
  function choices(parent, labels, current, key, select) {
    const row = add(parent, 'div', 'studio-choices');
    labels.forEach((label, i) =>
      button(row, label, key + i, () => select(i), { selected: i === current }),
    );
    return row;
  }
  function quantity(parent, label, key, value, min, max, set, grams) {
    const wrap = add(parent, 'div', 'studio-quantity');
    const less = button(wrap, '', key + '-less', () => set(-1), { disabled: value <= min });
    toolIcon(less,'minus','کاهش ' + label);
    const output=add(wrap,'output');
    add(output,'span','quantity-value',fa(grams?value*grams:value));
    output.setAttribute('aria-label',label);
    if(grams){
      add(output,'span','quantity-unit',' گرم');
      output.title=fa(value)+' عدد '+label;
    }
    const more=button(wrap,'',key+'-more',()=>set(1),{disabled:value>=max});
    toolIcon(more,'plus','افزایش '+label);
  }
  let pinned;
  function compare(){
    const body=openSheet('مقایسه دو طرح');
    const row=add(body,'div','pickup compare');
    for(const d of [design,...(pinned?[read(pinned)]:[])]){
      const tile=add(row,'section');
      add(tile,'img').src=stage.thumbnail('compare'+encode(d),()=>compose(d,0));
      add(tile,'b','',money(d.info.price));
      add(tile,'p','',fa(d.info.servings)+' نفر · '+fa(d.weight)+' کیلو');
      add(tile,'p','',d.flavors.slice(0,d.tiers).map(taste).join(' / '));
      add(tile,'p','',boxes[d.box]);
      if(d===design)button(tile,'نگه‌داشتن برای مقایسه','pin',()=>{pinned=encode(d);dialog.close();announce('طرح برای مقایسه نگه داشته شد.')},{cls:'link'});
      else button(tile,'انتخاب این طرح','restore-pinned',()=>{dialog.close();go(0);mutate(d)},{cls:'link'});
    }
    stage.update(page,cameraTier(),false);
  }
  function showIdeas(){
    const body=openSheet('ویترین Nuvé'),row=add(body,'div','inspirations');
    for(const [name,patch,ids] of inspiration){
      const d=initial();
      change(d,{...patch,items:ids.map(id=>({id})),autoDensity:true});
      const card=button(row,'','preset'+name,()=>{dialog.close();go(0);mutate(d)});
      add(card,'img').src=stage.thumbnail('idea'+name,()=>compose(d,0));
      add(card,'b','',name);add(card,'small','',money(d.info.price));
    }
    button(body,'مقایسه دو طرح','compare-ideas',()=>{dialog.close();compare()},{cls:'link'});
    const gallery=add(add(body,'div','utility'),'a','link','همه مدل‌ها');
    toolIcon(gallery,'external');
    gallery.href='?gallery&design='+encodeURIComponent(encode(design));gallery.target='_blank';gallery.rel='noopener';
    stage.update(page,cameraTier(),false);
  }
  function guestGuide(){
    const d=design,body=openSheet('راهنمای انتخاب اندازه');
    add(body,'p','',fa(d.info.min)+' تا '+fa(d.info.max)+' کیلوگرم · هر بار نیم کیلو · حدود ۱۲۵ گرم برای هر نفر');
    d.info.dimensions.forEach((t,i)=>add(body,'p','',level(i,d.tiers)+' · '+dims(t,d.shape)));
    const fields=add(body,'div','pickup');
    const [people,budget]=['تعداد مهمان','بودجه به تومان (اختیاری)'].map(label=>{
      const input=add(add(fields,'label','order-input',label),'input');input.inputMode='numeric';return input;
    });
    people.value=fa(d.info.servings);
    const result=add(body,'div','suggestion');
    function find(){
      result.replaceChildren();
      const n=Number(digits(people.value)),cap=Number(digits(budget.value).replace(/[٬,]/g,''));
      if(!Number.isInteger(n)||n<1||!(cap>=0)){result.textContent='عدد معتبر وارد کنید.';return}
      let best;
      for(let tiers=1;tiers<=3;tiers++)for(let weight=Math.ceil(n/4)/2;weight<=6;weight+=.5){
        const test={...design};change(test,{tiers,weight:Math.max(1,weight)});
        if(test.info===design.info||test.info.servings<n)continue;
        if(!best||test.info.price<best.info.price)best=test;break;
      }
      if(!best){result.textContent='ترکیب سازگار پیدا نشد.';return}
      if(cap&&best.info.price>cap)add(result,'p','','این پیشنهاد از بودجه بیشتر است.');
      add(result,'b','',fa(best.tiers)+' طبقه، '+fa(best.weight)+' کیلو · '+money(best.info.price));
      button(result,'انتخاب این اندازه','apply-guests',()=>{dialog.close();mutate({tiers:best.tiers,weight:best.weight})},{cls:'studio-next'});
    }
    people.oninput=budget.oninput=find;find();
  }
  function weight(){
    const d=design;
    tiles(section(),shapes,d.shape,'shape',shape=>mutate({shape}),'studio-shapes');
    const size=section(),tier=add(size,'div','studio-field-line');
    const tierLabel=add(tier,'div','studio-field-copy');
    add(tierLabel,'b','','تعداد طبقات');
    add(tierLabel,'small','',surchargeLabel((d.tiers-1)*rules.tier));
    choices(tier,['۱','۲','۳'],d.tiers-1,'tier',i=>mutate({tiers:i+1}));
    const wt=add(size,'div','studio-field-line');
    add(wt,'b','','وزن کیک · کیلوگرم');
    quantity(wt,'وزن کیک','weight',d.weight,d.info.min,d.info.max,dir=>mutate({weight:d.weight+.5*dir}));
    button(size,'راهنمای انتخاب اندازه','guests',guestGuide,{cls:'link size-guide'});
  }
  function tierChoice(){
    if(design.tiers<2)return;
    const field=add(section(),'div','tier-field');
    const select=add(field,'select','tier-switch');
    toolIcon(field,'down');
    select.dataset.control='scope';select.setAttribute('aria-label','طراحی طبقات');
    ['همه طبقات',...design.info.dimensions.map((_,i)=>level(i,design.tiers))].forEach((text,i)=>select.add(new Option(text,i,false,i===(shared?0:active+1))));
    select.onchange=()=>{shared=select.value==='0';active=Math.max(0,+select.value-1);refresh(true,true)};

  }
  function flavor(){
    tierChoice();
    const f=design.flavors[active];
    const changeTaste=patch=>mutate({flavors:design.flavors.map((old,i)=>inScope(i)?{...old,...patch}:old)});
    const scoped = design.flavors.slice(0, design.tiers).filter((_, i) => inScope(i));
    const commonTaste = key => scoped.every(tier => tier[key] === f[key]) ? f[key] : -1;
    button(options.querySelector('h1'),'پیشنهاد قناد','recipes',()=>{
      const body=openSheet('ترکیب‌های قناد');
      add(body,'small','','کرم و مواد میانی جایگزین می‌شوند. اسفنج حفظ می‌شود.');
      presets.forEach(([title,cream,mix],i)=>{
        const flavors=design.flavors.map((f,j)=>inScope(j)?{...f,cream,mix:[...mix]}:f);
        const test={...design};change(test,{flavors});
        const diff=test.info.price-design.info.price;
        const b=button(body,'','recipe'+i,()=>{dialog.close();mutate({flavors})},{cls:'recipe-choice'});
        add(b,'b','',title);add(b,'small','',creams[cream]+' · '+mix.map(id=>fillings[id]).join('، '));
        add(b,'span','',diff?(diff>0?'افزایش ':'کاهش ')+money(Math.abs(diff)):'بدون تغییر قیمت');
      });
    },{cls:'layout-trigger'});
    const priceFor=category=>surchargeLabel(flavorSurcharge(design,rules,category,shared?null:active));
    tiles(section('اسفنج',priceFor(0)),bases.map(name=>name.replace('اسفنج ','')),commonTaste('base'),'base',base=>changeTaste({base}),'studio-shapes');
    const creamGroup = section('کرم بین لایه‌ها',priceFor(1),'cream');
    tiles(creamGroup, creams, commonTaste('cream'), 'cream', cream => {
      if (commonTaste('cream') === cream) return stage.replay();
      const firstChoice = scoped.some(tier => tier.cream < 0);
      if (changeTaste({cream}) && firstChoice) revealSection('filling');
    }, 'ingredients');
    if(scoped.every(tier=>tier.cream>=0)){
      const ingredients=section('مواد میانی',priceFor(2),'filling');
      const common=shared?f.mix.filter(id=>design.flavors.slice(0,design.tiers).every(t=>t.mix.includes(id))):f.mix;
      tiles(ingredients,fillings,common,'ingredient',id=>{
        const scope=shared?null:active, patch=flavorPatch(design,scope,id);
        if(patch)return mutate(patch);
        const body=openSheet('جایگزینی با '+fillings[id]);
        const affected=shared?design.flavors.slice(0,design.tiers):[f];
        const groupFull=affected.some(x=>!x.mix.includes(id)&&x.mix.filter(n=>(n<5)===(id<5)).length>=3);
        const reason=groupFull?(id<5?'هر طبقه حداکثر ۳ نوع میوه جا دارد.':'هر طبقه حداکثر ۳ نوع افزودنی غیرمیوه‌ای جا دارد.'):'ظرفیت ۴ ماده میانی این طبقه پر شده است.';
        add(body,'p','limit-reason',reason+' برای افزودن '+fillings[id]+' یکی از انتخاب‌های زیر را جایگزین کن.');
        const union=[...new Set(affected.flatMap(x=>x.mix))];
        const options=union.filter(n=>n!==id&&flavorPatch(design,scope,id,n));
        if(!options.length)add(body,'p','','ترکیب طبقات متفاوت است. ابتدا یک طبقه را انتخاب کنید.');
        const row=add(body,'div','swap-grid');
        for(const n of options){
          const b=button(row,'','replace'+n,()=>{dialog.close();mutate(flavorPatch(design,scope,id,n))},{cls:'swap-choice'});
          thumbnail(b,'ingredient',n);add(b,'b','',fillings[n]);
        }
      },'ingredients filling-grid');
      add(ingredients,'small','mix-count',scoped.every(tier=>tier.mix.length===f.mix.length)
        ? fa(f.mix.length)+' از ۴ ماده'
        : 'حداکثر ۴ ماده در هر طبقه');
    }
  }
  function surchargeLabel(amount){
    return amount?'پایه + '+money(amount):'پایه';
  }
  function frosting(){
    const d=design;
    tierChoice();
    const coatingTiers=d.info.dimensions.map((_,i)=>i).filter(inScope);
    const coated = coatingTiers.every(i => hasCoating(d, i));
    function choose(k, value, tiers=coatingTiers) {
      const coatingMask = tiers.reduce((mask, i) => mask | (1 << i), d.coatingMask);
      return mutate({ [k]:d[k].map((v,i)=>tiers.includes(i)?value:v), coatingMask });
    }

    function palette(title,key,values,tint,tier,apply){
      const pending = tint === 'body' && !coated;
      const current=!pending&&values.every(value=>value===values[0])?values[0]:undefined;
      const status = pending ? (coatingTiers.some(i => hasCoating(d, i)) ? 'پوشش متفاوت' : 'بدون روکش') :
        current === undefined ? 'چند رنگ' : colorName(current);
      const row=add(section(title,status,tint === 'glaze' ? 'glaze' : undefined),'div','studio-swatches');
      colors.forEach((name,i)=>{
        const b=button(row,'',key+i,()=>apply(i),{selected:i===current});
        b.style.setProperty('--swatch',hex[i]);b.title=name;b.setAttribute('aria-label',name);add(b,'span','',name);
      });
      const custom=typeof current==='string';
      const b=button(row,'',key+'-custom',()=>{
        if(pending)stage.update(2,cameraTier(),false,tier);
        const restorePreview=()=>{if(pending&&page===2)stage.update(2,cameraTier(),false)};
        openMixer({panel,add,button,stage,start:colorValue(values[0]),tint,tier,
          apply:value=>{if(apply(value)===false)restorePreview()}, onCancel:restorePreview});
      },{selected:custom});
      b.style.setProperty('--swatch',custom?current:'conic-gradient(#ea9b9a,#f6ce7b,#8bbd8b,#80accf,#bf9ace,#ea9b9a)');
      b.setAttribute('aria-label','رنگ خودت');b.title='رنگ خودت';add(b,'span','','رنگ خودت');
    }
    palette('رنگ خامه','swatch',coatingTiers.map(i=>d.colors[i]),'body',shared?null:active,v=>choose('colors',v));
    finishTier=Math.min(finishTier,d.tiers-1);
    const finishScope=d.info.dimensions.map((_,i)=>i).filter(i=>finishTier<0||i===finishTier);
    const finishSource=finishScope[0];
    const finish = finishScope.every(i=>hasCoating(d,i)&&d.finishes[i]===d.finishes[finishSource])
      ? d.finishes[finishSource] : -1;
    const finishSection=section('پوشش', '', 'finish');
    if(d.tiers>1)placementSelect(finishSection,'finish-scope','طبقات پوشش',finishTier,tier=>{
      finishTier=tier;
      refresh(true);
    });
    tiles(finishSection, finishes, finish, 'finish', i => {
      if (!choose('finishes', i, finishScope)) return;
      if (i === 5) revealSection('glaze');
      else if (!revealedPiping) {
        revealedPiping = true;
        revealSection('piping');
      }
    }, 'studio-finishes',[],finishSource);
    const finishTiers=finishScope.filter(i=>d.finishes[i]===5);
    if(finishTiers.length)palette('رنگ روکش چکه‌ای','glaze',finishTiers.map(i=>d.borderColors[i]),'glaze',finishTier<0?null:finishTier,v=>{
      // Snapshot legacy piping colors before changing the glaze fallback.
      const pipeColors=d.pipeColors.map((row,i)=>finishTiers.includes(i)?row.map(c=>c??d.borderColors[i]):row);
      mutate({pipeColors,borderColors:d.borderColors.map((c,i)=>finishTiers.includes(i)?v:c)});
    });
    pipeTier=Math.min(pipeTier,d.tiers-1);
    const spots=['لبه بالا','لبه پایین','دیواره','اتصال'];
    if(d.tiers===1||pipeTier===0)spots.pop();
    if(position>=spots.length)position=0;
    const piping=section('ماسوره',surchargeLabel(pipingSurcharge(d)), 'piping');
    if(d.tiers>1)placementSelect(piping,'pipe-scope','طبقات ماسوره',pipeTier,tier=>{
      const patch=pipeTier<0&&tier>=0?restrictSharedPiping(d,tier,position):null;
      pipeTier=tier;
      if(patch)mutate(patch,false);
      else refresh(true);
    });
    choices(piping,spots,position,'position',i=>{position=i;refresh(true)});
    const eligible=d.info.dimensions.map((_,i)=>i)
      .filter(i=>(position!==3||i>0)&&(pipeTier<0||i===pipeTier));
    const styles=eligible.map(i=>d.pipes[i][position]);
    const style=styles.every(id=>id===styles[0])?styles[0]:-1;
    const source=eligible.find(i=>d.pipes[i][position])??eligible[0];
    tiles(piping,borders,style,'border',id=>{
      if(styles.every(current=>current===id))return;
      mutate(pipingPatch(d,eligible,position,id));
    },'studio-shapes',[],source);
    const piped=eligible.filter(i=>d.pipes[i][position]);
    if(piped.length)palette('رنگ ماسوره '+spots[position],'edge',piped.map(i=>d.pipeColors[i][position]??d.borderColors[i]),'pipe-'+position,pipeTier<0?null:pipeTier,v=>{
      mutate(pipingPatch(d,piped,position,undefined,v));
    });
  }

  function placementSelect(parent,key,label,value,apply){
    const field=add(parent,'label','tier-field');
    const select=add(field,'select','tier-switch');
    select.dataset.control=key;
    select.setAttribute('aria-label',label);
    select.add(new Option(label+' · همه طبقات','-1'));
    design.info.dimensions.forEach((_,i)=>{
      select.add(new Option(label+' · '+level(i,design.tiers),String(i)));
    });
    select.value=String(value);
    toolIcon(field,'down');
    select.onchange=()=>apply(Number(select.value));
  }
  function showLayouts(){
    const d=design;
      const body=openSheet('چیدمان تزئینات');
      const ids=d.tiers>1?[1,3,2,0,4]:[1,3,2,0];
      const grid=add(body,'div','studio-tiles studio-finishes');
      for(const pattern of ids){
        const tile=button(grid,'','pattern'+pattern,()=>{dialog.close();mutate({pattern,shuffle:0})},{selected:pattern===d.pattern,cls:'studio-tile'});
        thumbnail(tile,'pattern',pattern);add(tile,'b','',patterns[pattern]);
      }
      button(body,'چیدمان تازه','shuffle',()=>{dialog.close();mutate({shuffle:(d.shuffle+1)%65536})},{cls:'link',disabled:!d.items.some(p=>!p.pinned)});
      stage.update(3,cameraTier(),false);
  }
  function decorations(){
    const d=design;
    shared=d.decorScope<0;active=Math.max(0,d.decorScope);
    layoutName.textContent='چیدمان · '+patterns[d.pattern];
    if(d.tiers>1&&group!==3)placementSelect(section(),'scope','تزئین خوراکی',d.decorScope,decorScope=>{
      const patch=d.decorScope<0&&decorScope>=0?restrictSharedDecorations(d,decorScope):{decorScope};
      mutate(patch,false);
    });
    const block=section();
    choices(block,groups.map(g=>g[0]),group,'decoration-group',i=>{group=i;refresh(false)}).classList.add('category-tabs');
    const fees=decorationFees(d);
    const heading=add(block,'div','studio-group-head decoration-price');
    add(heading,'h2','',group===3?'لوازم جشن':'تزئین خوراکی کل کیک');
    add(heading,'small','',surchargeLabel(group===3?fees.party+fees.numeral:fees.edible));
    if(group!==3){
      const controls=add(block,'div','density');
      choices(controls,levels,d.density,'density',density=>mutate({density,rebalance:true,autoDensity:true,fixedCounts:[],boost:-1}));
    }
    const list=add(block,'div','studio-decoration-list');
    for(const id of groups[group][1]){
      const row=add(list,'article','studio-decoration');
      const target=shared||id>=12||id===9?undefined:active;
      const matches=p=>p.id===id&&(target==null||p.tier===target);
      const count=id===11?+d.drizzle:d.items.filter(matches).length;
      row.classList.toggle('is-chosen',!!count);
      function toggle(){
        if(id===16)return numberPicker({design:d,stage,openSheet,dialog,add,button,apply:digit=>mutate({digit,...(count?{}:{add:16})})});
        if(id===11)return mutate({drizzle:!count});
        if(!edible(id))return mutate({add:id});
        if(!count)mutate(decorationPatch(d,id,target,1));
      }
      const picture=button(row,'','add-item-'+id,toggle,{cls:'pick-item',selected:!!count});
      picture.setAttribute('aria-label',id===16?'انتخاب عدد شمع':(count&&edible(id)?'انتخاب‌شده، ':count&&id===11?'حذف ':'افزودن ')+names[id]);
      thumbnail(picture,'topper',id);
      add(picture,'b','',names[id]+(id===16&&count?' '+fa(d.digit):''));
      if(id===8)picture.title='سفیده تخم‌مرغ و شکر';
      if(!count&&id!==11&&id!==16){
        add(picture,'small','decoration-unit',edible(id)?fa(rules.grams[id])+' گرم':'۱ عدد');
      }
      if(id===11){
        button(row,count?'حذف سس':fa(rules.grams[id])+' گرم','toggle11',toggle,{cls:'studio-drizzle',selected:!!count})
          .setAttribute('aria-label',count?'حذف سس شکلات':'افزودن سس شکلات');
      }else if(edible(id)){
        if(count){
          quantity(row,names[id],'topper-count-'+id,count,0,Infinity,
            dir=>mutate(decorationPatch(d,id,target,dir)),rules.grams[id]);
        }
      }else if(id===16){
        button(row,count?'حذف':'انتخاب عدد','toggle16',()=>count?mutate({remove:16}):toggle(),{cls:'studio-drizzle'});
      }else{
        const candles=d.items.filter(p=>p.id===12||p.id===13).length;
        const max=id===12||id===13?count+12-candles:maxima[id];
        if(count)quantity(row,names[id],'topper-count-'+id,count,0,max,
          dir=>mutate({[dir>0?'add':'remove']:id}));
      }
    }
    const target=shared?undefined:active;
    const kinds=new Set(d.items.filter(p=>edible(p.id)&&(shared||p.tier===active)).map(p=>p.id));
    if(group!==3&&kinds.size===1){
      const [id]=kinds;
      button(block,'پر کردن '+(shared?'سطح کیک':'این طبقه')+' با '+names[id],'fill-surface',()=>{
        const items=fillSurface(d,id,target);
        if(items.length===d.items.length)return announce(noDecorationSpace);
        mutate({items,autoDensity:true,fixedCounts:[...new Set([...d.fixedCounts,id])]},false);
      },{cls:'link fill-surface'});
    }
  }
  function summary(){
    tiles(section('جعبه',surchargeLabel(rules.pack[design.box])),boxes,design.box,'box',box=>mutate({box}),'studio-boxes',['مقوای پنجره‌دار','طلق و ساتن']);
    const lid=button(options,'باز کردن در جعبه','lid',()=>{
      const open=stage.toggleLid();lid.setAttribute('aria-pressed',String(open));lid.textContent=open?'بستن در جعبه':'باز کردن در جعبه';
    },{selected:false,cls:'studio-lid'});
  }
  function forward(){
    if(busy)return;
    if(page===1){
      if(!shared&&active<design.tiers-1){
        if(design.flavors[active].cream<0){
          revealSection('cream');
          return announce('کرم بین لایه‌های این طبقه را انتخاب کن.');
        }
        active++;
        refresh(false,true);
        options.querySelector('[data-control="scope"]')?.focus({preventScroll:true});
        return;
      }
      const missing=design.flavors.slice(0,design.tiers).findIndex(f=>f.cream<0);
      if(missing>=0){active=missing;shared=false;refresh(false);return announce('کرم بین لایه‌ها را انتخاب کن.');}
      busy=true;panel.inert=tools.inert=true;
      return stage.closeLayer(()=>{busy=false;panel.inert=tools.inert=false;go(2)});
    }
    if(page<4)return go(page+1);
    if(checkout==='edit')return go(4,0,'bill');
    if(checkout!=='bill')return;
    busy=true;panel.inert=tools.inert=true;next.textContent='در حال بسته‌بندی…';
    note.hidden=camera.hidden=true;options.querySelector('h1').textContent='بسته‌بندی کیک';
    const photo=stage.thumbnail('postcard'+encode(design),()=>compose(design,0));
    const animateGift=finishScene(preview,design,add,button,photo);
    document.body.classList.add('wrapping');
    stage.wrap(()=>{
      document.body.classList.remove('wrapping');
      busy=false;panel.inert=tools.inert=false;checkout='done';refresh(false,false,false,true);
    },animateGift);
  }
  function refresh(keep = false, animate = false, push = false, keepBox = false) {
    const scroll = keep ? options.scrollTop : 0,
      focus = keep ? document.activeElement?.dataset.control : null;
    const done = checkout === 'done',
      receipt = checkout === 'bill';
    options.replaceChildren();
    document.body.dataset.page = page;
    document.body.dataset.order = checkout;
    tabs.forEach((tab, i) => {
      if (i === page) tab.setAttribute('aria-current', 'step');
      else tab.removeAttribute('aria-current');
    });
    if(!done)preview.querySelector('.celebration')?.remove();
    navigation.hidden = done;
    tools.hidden = done;
    reverse.disabled = !undo.length;
    repeat.disabled = !redo.length;
    note.hidden = done || page===3;
    layoutButton.hidden = done || page!==3;
    camera.hidden = done;
    canvas.tabIndex=done?-1:0;
    canvas.setAttribute('aria-label', (page===4&&!receipt?'پیش‌نمایش جعبه':'پیش‌نمایش کیک') +
      (done?'':'، کلید بالا برای نمای بالا، پایین برای بازگشت، مثبت و منفی برای بزرگ‌نمایی'));
    note.textContent =
      page === 1
        ? 'برای تغییر زاویه بکشید'
        : page === 4 && !receipt
          ? 'جعبه را بچرخانید'
          : page === 2 && design.tiers > 1 && !shared
            ? level(active, design.tiers)
            : 'برای نمای بالا، تصویر را به پایین بکش';
    const h = add(
      options,
      'h1',
      '',
      done ? 'کیکت آماده است!' : receipt ? 'فیش سفارش' : steps[page][1],
    );
    h.id = 'studio-title';
    h.tabIndex = -1;
    if (done) {
      const ticket=preview.querySelector('.delivery');
      ticket.querySelector('h1')?.remove();ticket.querySelector('.delivery-actions')?.remove();
      ticket.prepend(h);
      const actions=add(ticket,'div','delivery-actions');
      button(actions,'ساخت کیک جدید','restart',()=>location.assign('?demo=studio'),{cls:'studio-next'});
      button(actions,'ویرایش همین کیک','edit-again',()=>go(3),{cls:'edit-delivery'});
      h.focus({preventScroll:true});
    } else if (receipt) {
      add(options, 'p', 'receipt-note', 'پرداخت آزمایشی است. مبلغی از حساب شما برداشت نمی‌شود.');
      order.receipt(options);
    } else [weight, flavor, frosting, decorations, summary][page]();
    sync(push);
    back.hidden = page === 0||done;
    next.hidden = done;
    price.hidden = done;
    back.textContent = done ? 'ویرایش طرح' : 'بازگشت';
    context.textContent =
      'حدود ' + fa(design.info.servings) + ' نفر · ' + fa(design.weight) + ' کیلو · برآورد';
    priceLabel.textContent = money(design.info.price);
    amount.title='جزئیات قیمت';
    amount.setAttribute('aria-label','جزئیات قیمت، '+priceLabel.textContent);
    next.textContent = done ? '' : receipt ? 'پرداخت' :
      page===1&&!shared&&active<design.tiers-1 ? 'طعم طبقه '+fa(active+2) : steps[page][2];
    next.disabled = false;
    announce(message);
    message = '';
    options.scrollTop = scroll;
    updateScrollHint();
    if (focus)
      options
        .querySelector('[data-control="' + CSS.escape(focus) + '"]')
        ?.focus({ preventScroll: true });
    if (!keepBox) stage.update(receipt ? 0 : page, cameraTier(), animate && page !== 4);
    cameraLabel();

  }
  if(page===4&&query.get('review')==='bill')checkout='bill';
  refresh();
}
