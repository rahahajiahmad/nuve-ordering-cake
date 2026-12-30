const toolPaths = {
  receipt: 'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21Z M8.5 7h7 M8.5 11h7 M8.5 15h3',
  down: 'M5 8.5 12 15.5 19 8.5',
  up: 'M5 15.5 12 8.5 19 15.5',
  left: 'M10 5 3 12l7 7 M3 12h18',
  external: 'M5 19 19 5 M6 5h13v13',
  check: 'M4 12 9.5 17.5 20 6.5',
  flip: 'M3 4v6h6 M3.5 10A8.5 8.5 0 1 1 4 15',
  grid: 'M3.5 3.5h6v6h-6z M14.5 3.5h6v6h-6z M3.5 14.5h6v6h-6z M14.5 14.5h6v6h-6z',
  undo: 'M8.5 4.5 3 10l5.5 5.5 M3 10h12a6 6 0 0 1 6 6v3.5',
  redo: 'M15.5 4.5 21 10l-5.5 5.5 M21 10H9a6 6 0 0 0-6 6v3.5',
  top: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  angle: 'M21 8a9 4 0 1 1-18 0 9 4 0 1 1 18 0Z M3 8v8a9 4 0 0 0 18 0V8',
  plus: 'M4 12h16 M12 4v16',
  minus: 'M4 12h16',
  fit: 'M3.5 9V3.5H9 M15 3.5h5.5V9 M20.5 15v5.5H15 M9 20.5H3.5V15',
  detail: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z M15.5 15.5l5 5 M8 10.5h5 M10.5 8v5',
};
export function toolIcon(control, name, label) {
  if (control.dataset.icon === name) return;
  control.dataset.icon = name;
  if (label) {
    control.title = label;
    control.setAttribute('aria-label', label);
  }
  let svg = control.querySelector('svg');
  if (!svg) {
    const ns = 'http://www.w3.org/2000/svg';
    svg = document.createElementNS(ns,'svg');
    svg.setAttribute('class','tool-icon');
    svg.setAttribute('width','20');
    svg.setAttribute('height','20');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.append(document.createElementNS(ns,'path'));
    control.prepend(svg);
  }
  svg.firstChild.setAttribute('d',toolPaths[name]);
}
