import {
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  Vector2,
  DataTexture,
  RedFormat,
  LinearFilter,
  RepeatWrapping,
} from 'three';

function lathe(profile, material) {
  const points = profile.map(([radius, height]) => new Vector2(radius, height));
  return new Mesh(new LatheGeometry(points, 96), material);
}

export function createStand() {
  const stand = new Group();
  const turntable = new Group();
  turntable.name = 'turntable';
  // Fine orange peel in fired enamel. UV across the lathed profile is uneven,
  // so keep relief shallow to avoid aliasing on the thin rolled edges.
  let state = 853;
  const grain = new DataTexture(Uint8Array.from({length:256*128},()=>{
    state=(state*48271)%2147483647;
    return 114+28*state/2147483647;
  }),256,128,RedFormat);
  grain.magFilter=grain.minFilter=LinearFilter;
  grain.wrapS=grain.wrapT=RepeatWrapping;
  grain.repeat.set(4,1);
  grain.needsUpdate=true;

  const enamel = new MeshPhysicalMaterial({
    color: 0x98231c,
    roughness: 0.32,
    metalness: 0.08,
    clearcoat: 0.58,
    clearcoatRoughness: 0.17,
    bumpMap:grain,
    bumpScale:.0012,
  });
  const chrome = new MeshPhysicalMaterial({
    color: 0xe5e1d9,
    roughness: 0.26,
    metalness: 0.93,
  });
  const ivory = new MeshPhysicalMaterial({
    color: 0xf9f0de,
    roughness: 0.30,
    clearcoat: 0.43,
    clearcoatRoughness: 0.23,
  });
  const rim = new MeshPhysicalMaterial({
    color: 0xb3864d, metalness:.69, roughness:.34, clearcoat:.45,
  });
  const rubber = new MeshPhysicalMaterial({
    color: 0x382822,
    roughness: 0.82,
  });

  const footPad = lathe([
    [0, 0], [0.789, 0], [0.806, 0.004], [0.816, 0.014],
    [0.816, 0.028], [0.805, 0.034], [0, 0.034],
  ], rubber);

  const pedestal = lathe([
    [0, 0.021], [0.807, 0.021], [0.832, 0.026], [0.851, 0.037],
    [0.859, 0.054], [0.856, 0.072], [0.840, 0.092], [0.812, 0.110],
    [0.775, 0.125], [0.723, 0.142], [0.665, 0.162], [0.602, 0.187],
    [0.549, 0.216], [0.504, 0.249], [0.467, 0.286], [0.439, 0.327],
    [0.420, 0.371], [0.409, 0.419], [0.407, 0.462], [0.414, 0.507],
    [0.427, 0.547], [0.450, 0.582], [0.482, 0.612], [0.512, 0.632],
    [0.528, 0.651], [0.532, 0.664], [0.528, 0.676], [0, 0.676],
  ], enamel);

  const bearing = lathe([
    [0, 0.636], [0.522, 0.636], [0.539, 0.640], [0.545, 0.648],
    [0.545, 0.671], [0.536, 0.678], [0.518, 0.681], [0, 0.681],
  ], chrome);

  const platter = lathe([
    [0, 0.669], [0.528, 0.669], [0.586, 0.671], [0.642, 0.676],
    [0.705, 0.688], [0.767, 0.701], [0.838, 0.709], [0.929, 0.714],
    [1.424, 0.717], [1.509, 0.722], [1.545, 0.728], [1.574, 0.740],
    [1.590, 0.757], [1.594, 0.777], [1.588, 0.791], [1.574, 0.805],
    [1.551, 0.812], [1.514, 0.815], [0, 0.815],
  ], enamel);

  const platterTrim = lathe([
    [1.579, 0.746], [1.590, 0.748], [1.597, 0.754], [1.599, 0.763],
    [1.596, 0.771], [1.589, 0.775], [1.581, 0.772],
  ], chrome);

  const tray = lathe([
    [0, 0.798], [1.435, 0.798], [1.503, 0.802], [1.552, 0.808],
    [1.601, 0.816], [1.633, 0.824], [1.646, 0.831], [1.650, 0.839],
    [1.646, 0.846], [1.630, 0.850], [1.605, 0.850], [1.586, 0.846],
    [1.569, 0.839], [1.550, 0.832], [1.514, 0.829], [0, 0.829],
  ], ivory);

  stand.add(footPad, pedestal, bearing, turntable);
  const gilt = lathe([[1.641,.847],[1.635,.8497],[1.631,.8508],[1.625,.851]],rim);
  turntable.add(platter, platterTrim, gilt, tray);
  return stand;
}
