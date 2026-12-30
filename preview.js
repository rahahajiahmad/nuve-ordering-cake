import {toolIcon} from './icons.js';
export function release(root) {
  const resources = new Set();
  root.traverse((child) => {
    if (child.isInstancedMesh) resources.add(child);
    if (child.userData.pooled) return;
    if (child.geometry) resources.add(child.geometry);
    for (const mat of [child.material].flat()) {
      if (!mat) continue;
      resources.add(mat);
      for (const value of Object.values(mat)) if (value?.isTexture) resources.add(value);
    }
  });
  resources.forEach((resource) => resource.dispose());
}

export function stepper(label, limits, initial, onChange, step = 1) {
  const [min, , max] = limits;
  let value = initial;
  const row = document.createElement('div');
  row.className = 'quantity';
  row.innerHTML = '<button type="button"></button><output></output><button type="button"></button>';
  const [less, output, more] = row.children;
  toolIcon(less,'minus','کاهش تعداد ' + label);
  toolIcon(more,'plus','افزایش تعداد ' + label);
  function display() {
    output.value = value.toLocaleString('fa-IR');
    less.disabled = value <= min;
    more.disabled = value >= max;
  }
  function change(delta) {
    value = Math.min(max, Math.max(min, value + delta * step));
    display();
    onChange(value);
  }
  less.onclick = () => change(-1);
  more.onclick = () => change(1);
  display();
  return row;
}
