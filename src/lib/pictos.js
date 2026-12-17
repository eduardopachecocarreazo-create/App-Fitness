// Muñecos "de placa de máquina" para los ejercicios que no tienen dibujo de ilustrador.
// Aquí solo hay geometría: cada postura se arma con cápsulas (brazos, piernas, tronco) y
// la pantalla de demostración pinta lo que sale. Al animar se interpolan las posiciones de
// cadera, manos y tobillos, y codos y rodillas se calculan solos (dos huesos), así los pies
// no patinan y el movimiento es continuo.

const RAD = Math.PI / 180;
// Ángulos de pantalla: 0 = hacia abajo, 90 = hacia adelante (derecha), 180 = arriba.
const at = (p, a, len) => [p[0] + Math.sin(a * RAD) * len, p[1] + Math.cos(a * RAD) * len];
const lerp = (a, b, k) => a + (b - a) * k;
const r1 = (v) => Math.round(v * 10) / 10;
const n1 = (v) => String(r1(v));

const LEN = { torso: 44, shoulder: 40, waist: 20, head: 26, thigh: 44, shin: 43, foot: 14, upper: 29, fore: 27 };

// Codo o rodilla: de los dos sitios posibles, el que más mira hacia `pref`.
function twoBone(root, target, a, b, pref) {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const d = Math.max(0.01, Math.hypot(dx, dy));
  const dd = Math.min(d, a + b - 0.01);
  const phi = Math.atan2(dy, dx);
  const al = Math.acos(Math.max(-1, Math.min(1, (a * a + dd * dd - b * b) / (2 * a * dd))));
  const j1 = [root[0] + a * Math.cos(phi + al), root[1] + a * Math.sin(phi + al)];
  const j2 = [root[0] + a * Math.cos(phi - al), root[1] + a * Math.sin(phi - al)];
  const s = (j) => (j[0] - root[0]) * pref[0] + (j[1] - root[1]) * pref[1];
  const j = s(j1) >= s(j2) ? j1 : j2;
  const ex = target[0] - j[0];
  const ey = target[1] - j[1];
  const e = Math.max(0.01, Math.hypot(ex, ey));
  return [j, [j[0] + (ex / e) * b, j[1] + (ey / e) * b]];
}

// Cápsula de radio variable (dos círculos y sus tangentes).
function capsule(p1, ra, p2, rb) {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const d = Math.hypot(dx, dy);
  if (d <= Math.abs(ra - rb) + 0.05) return circle(ra >= rb ? p1 : p2, Math.max(ra, rb));
  const phi = Math.atan2(dy, dx);
  const al = Math.acos((ra - rb) / d);
  const P = (c, r, a) => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
  const a1 = P(p1, ra, phi + al);
  const a2 = P(p2, rb, phi + al);
  const b2 = P(p2, rb, phi - al);
  const b1 = P(p1, ra, phi - al);
  const big = (2 * al > Math.PI) ? 1 : 0;
  return `M${n1(a1[0])} ${n1(a1[1])}L${n1(a2[0])} ${n1(a2[1])}A${n1(rb)} ${n1(rb)} 0 ${big} 0 ${n1(b2[0])} ${n1(b2[1])}`
    + `L${n1(b1[0])} ${n1(b1[1])}A${n1(ra)} ${n1(ra)} 0 ${1 - big} 0 ${n1(a1[0])} ${n1(a1[1])}Z`;
}
function circle(c, r) {
  return `M${n1(c[0] - r)} ${n1(c[1])}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`;
}

// Zona de músculo: elipse borrosa recortada a la forma de una parte del cuerpo.
const glow = (c, rx, ry, rot, k, clip) => ({ cx: r1(c[0]), cy: r1(c[1]), rx, ry, rot: r1(rot), k, clip });
const angOf = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) / RAD;
const unit = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; };
const mid = (p, q, k = 0.5) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
const off = (p, n, k) => [p[0] + n[0] * k, p[1] + n[1] * k];

// ---------- figura de lado (mira a la derecha) ----------
function sideFigure(p, muscles) {
  const H = p.hip;
  const t = p.t;
  const W = at(H, t, LEN.waist);
  const C = at(H, t, LEN.torso);
  const S = at(H, t, LEN.shoulder);
  const head = at(C, t + (p.head || 0), LEN.head);
  const tu = unit(H, C);
  const front = [-tu[1], tu[0]]; // hacia donde mira el pecho

  const leg = (L) => {
    const [K, A] = twoBone(H, L.ank, LEN.thigh, LEN.shin, L.knee || [1, 0]);
    const T = at(A, L.foot == null ? 90 : L.foot, LEN.foot);
    return { K, A, T, parts: [capsule(H, 10.5, K, 7.5), capsule(K, 7.5, A, 5), capsule(A, 4.6, T, 3.4)] };
  };
  const arm = (R) => {
    const [E, Hd] = twoBone(S, R.hand, LEN.upper, LEN.fore, R.elbow || [-1, 0]);
    return { E, Hd, parts: [capsule(S, 7, E, 5.4), capsule(E, 5.4, Hd, 4.1), circle(Hd, 4.9)] };
  };
  const lf = leg(p.legF || p.legN);
  const ln = leg(p.legN);
  const af = arm(p.armF || p.armN);
  const an = arm(p.armN);

  const pelvis = capsule(H, 12.5, W, 11.5);
  const chest = capsule(W, 11.5, C, 14.5);
  const neck = capsule(at(C, t, 8), 6, head, 6);
  const skull = circle(head, 10.5);

  const limbNormal = (a, b) => { const u = unit(a, b); return [u[1], -u[0]]; }; // frente del muslo / del brazo
  const G = { far: [], legF: [], torso: [], legN: [], armN: [] };
  const M = new Set(muscles.map((m) => m[0]));
  const k = (name) => (muscles.find((m) => m[0] === name) || [])[1];
  if (M.has('chest')) G.torso.push(glow(off(at(H, t, 31), front, 9), 7, 12, angOf(H, C), k('chest'), chest));
  if (M.has('abs')) G.torso.push(glow(off(at(H, t, 18), front, 8), 6, 13, angOf(H, C), k('abs'), pelvis + chest));
  if (M.has('lowback')) G.torso.push(glow(off(at(H, t, 16), front, -8), 5, 11, angOf(H, C), k('lowback'), pelvis + chest));
  if (M.has('upperback')) G.torso.push(glow(off(at(H, t, 36), front, -9), 6, 10, angOf(H, C), k('upperback'), chest));
  if (M.has('glute')) G.torso.push(glow(off(at(H, t, -1), front, -7), 8, 9, angOf(H, C), k('glute'), pelvis));
  const legGlows = (lg, to, far) => {
    const n = limbNormal(H, lg.K);
    if (M.has('quad')) to.push(glow(off(mid(H, lg.K, 0.55), n, 2.5), 6, 17, angOf(H, lg.K) - 90, k('quad') + (far ? 0.5 : 0), lg.parts[0]));
    if (M.has('ham')) to.push(glow(off(mid(H, lg.K, 0.55), n, -3), 5, 15, angOf(H, lg.K) - 90, k('ham') + (far ? 0.5 : 0), lg.parts[0]));
    if (M.has('calf')) to.push(glow(off(mid(lg.K, lg.A, 0.35), limbNormal(lg.K, lg.A), -2.5), 4, 10, angOf(lg.K, lg.A) - 90, k('calf') + (far ? 0.5 : 0), lg.parts[1]));
  };
  const armGlows = (am, to, far) => {
    const n = limbNormal(S, am.E);
    const kk = (name) => k(name) + (far ? 0.5 : 0);
    if (M.has('tri')) to.push(glow(off(mid(S, am.E, 0.55), n, -2.5), 4, 10, angOf(S, am.E) - 90, kk('tri'), am.parts[0]));
    if (M.has('bi')) to.push(glow(off(mid(S, am.E, 0.55), n, 2.5), 4, 10, angOf(S, am.E) - 90, kk('bi'), am.parts[0]));
    if (M.has('delt')) to.push(glow(off(S, front, 2), 7.5, 7.5, 0, kk('delt'), am.parts[0] + chest));
    if (M.has('rdelt')) to.push(glow(off(S, front, -3), 7, 7.5, 0, kk('rdelt'), am.parts[0] + chest));
  };
  legGlows(lf, G.legF, true);
  legGlows(ln, G.legN, false);
  armGlows(af, G.far, true);
  armGlows(an, G.armN, false);

  return {
    groups: [
      { far: true, paths: af.parts, glows: G.far },
      { far: true, paths: lf.parts, glows: G.legF },
      { paths: [pelvis, chest, neck, skull], glows: G.torso },
      { paths: ln.parts, glows: G.legN },
      { paths: an.parts, glows: G.armN },
    ],
    hands: [af.Hd, an.Hd],
    ankles: [lf.A, ln.A],
    head,
  };
}

// ---------- figura de frente ----------
function frontFigure(p, muscles) {
  const cx = p.cx;
  const hy = p.hipY;
  const cy = hy - 44;
  const SL = [cx - 21, cy - 3];
  const SR = [cx + 21, cy - 3];
  const head = [cx, cy - 30];
  const leg = (sx, A) => {
    const Hp = [cx + sx * 9, hy + 3];
    const [K, An] = twoBone(Hp, A, LEN.thigh, LEN.shin, [sx, 0]);
    return [capsule(Hp, 10.5, K, 7.5), capsule(K, 7.5, An, 5), capsule(An, 5, [An[0] + sx * 3, An[1] + 4], 4.4)];
  };
  const arm = (S, R) => {
    const [E, Hd] = twoBone(S, R.hand, LEN.upper, LEN.fore, R.elbow);
    return { E, Hd, parts: [capsule(S, 7.4, E, 5.6), capsule(E, 5.6, Hd, 4.2), circle(Hd, 4.9)] };
  };
  const chest = capsule([cx - 10, cy], 14, [cx + 10, cy], 14);
  const belly = capsule([cx, cy + 8], 15, [cx, hy - 6], 13);
  const pelvis = capsule([cx - 7, hy], 12, [cx + 7, hy], 12);
  const neck = capsule([cx, cy - 8], 6.5, head, 6.5);
  const skull = circle(head, 11);
  const aL = arm(SL, p.armL);
  const aR = arm(SR, p.armR);
  const k = (name) => (muscles.find((m) => m[0] === name) || [])[1];
  const gR = [];
  const gL = [];
  if (k('deltR')) gR.push(glow([SR[0] + 1, SR[1] + 1], 8, 8, 0, k('deltR'), aR.parts[0] + chest));
  if (k('deltL')) gL.push(glow([SL[0] - 1, SL[1] + 1], 8, 8, 0, k('deltL'), aL.parts[0] + chest));
  return {
    groups: [
      { paths: [...leg(-1, p.ankL), ...leg(1, p.ankR)], glows: [] },
      { paths: [pelvis, belly, chest, neck, skull], glows: [] },
      { paths: aL.parts, glows: gL },
      { paths: aR.parts, glows: gR },
    ],
    hands: [aL.Hd, aR.Hd],
    head,
  };
}

// ---------- interpolación de posturas ----------
function mix(a, b, k) {
  if (typeof a === 'number') return lerp(a, b, k);
  if (Array.isArray(a)) return a.map((v, i) => mix(v, b[i], k));
  if (a && typeof a === 'object') {
    const o = {};
    for (const key of Object.keys(a)) o[key] = b && key in b ? mix(a[key], b[key], k) : a[key];
    return o;
  }
  return a;
}

// Cuerpo recto desde los tobillos (plancha, flexión): cadera y ángulo del tronco.
const straight = (ank, ang) => ({ hip: at(ank, ang, 86), t: ang });

const FLOOR = 200;
const stand = (x, extra = {}) => ({
  hip: [x, 109.5], t: 181, head: 0,
  legN: { ank: [x + 2, 195], foot: 90, knee: [1, 0] }, legF: { ank: [x + 5, 195], foot: 90, knee: [1, 0] },
  armN: { hand: [x + 3, 126], elbow: [-1, 0] }, armF: { hand: [x + 6, 125], elbow: [-1, 0] },
  ...extra,
});

// Equipos: se pintan detrás (back) o delante (front) de la figura. Algunos siguen las manos.
const bench = (x, w, top) => [
  { kind: 'rect', x, y: top, w, h: 7, r: 2 },
  { kind: 'rect', x: x + 5, y: top + 7, w: 5, h: FLOOR - top - 7, r: 1 },
  { kind: 'rect', x: x + w - 10, y: top + 7, w: 5, h: FLOOR - top - 7, r: 1 },
];

export const PICTOS = {
  flexiones_inclinadas: {
    vb: [40, 26, 200, 182],
    view: 'side',
    muscles: [['chest', 1], ['tri', 2], ['delt', 2]],
    back: () => bench(168, 58, 154),
    poses: [
      { ...straight([96, 184], 136), head: -6,
        legN: { ank: [96, 184], foot: 18, knee: [0, 1] }, legF: { ank: [99, 184], foot: 18, knee: [0, 1] },
        armN: { hand: [183, 149], elbow: [-1, -1] }, armF: { hand: [187, 148], elbow: [-1, -1] } },
      { ...straight([96, 184], 123), head: -8,
        legN: { ank: [96, 184], foot: 18, knee: [0, 1] }, legF: { ank: [99, 184], foot: 18, knee: [0, 1] },
        armN: { hand: [183, 149], elbow: [-1, -1] }, armF: { hand: [187, 148], elbow: [-1, -1] } },
    ],
  },
  press_pecho_suelo: {
    vb: [40, 92, 200, 116],
    view: 'side',
    muscles: [['chest', 1], ['tri', 2]],
    poses: [
      { hip: [148, 187], t: -90, head: 0,
        legN: { ank: [186, 195], foot: 90, knee: [0, -1] }, legF: { ank: [190, 195], foot: 90, knee: [0, -1] },
        armN: { hand: [133, 165], elbow: [0.6, 1] }, armF: { hand: [137, 164], elbow: [0.6, 1] } },
      { hip: [148, 187], t: -90, head: 0,
        legN: { ank: [186, 195], foot: 90, knee: [0, -1] }, legF: { ank: [190, 195], foot: 90, knee: [0, -1] },
        armN: { hand: [112, 133], elbow: [0.6, 1] }, armF: { hand: [116, 132], elbow: [0.6, 1] } },
    ],
    front: (fig) => fig.hands.map((h) => ({ kind: 'plate', c: h, r: 8 })),
  },
  sentadilla_salto: {
    vb: [20, -30, 200, 238],
    view: 'side',
    muscles: [['quad', 1], ['glute', 1], ['calf', 2]],
    poses: [
      stand(112),
      { hip: [86, 151], t: 146, head: -10,
        legN: { ank: [114, 195], foot: 90, knee: [1, 0] }, legF: { ank: [117, 195], foot: 90, knee: [1, 0] },
        armN: { hand: [70, 150], elbow: [1, 0] }, armF: { hand: [73, 148], elbow: [1, 0] } },
      { hip: [114, 74], t: 182, head: 0,
        legN: { ank: [116, 160], foot: 25, knee: [1, 0] }, legF: { ank: [119, 160], foot: 25, knee: [1, 0] },
        armN: { hand: [150, 0], elbow: [-1, 0.3] }, armF: { hand: [153, -1], elbow: [-1, 0.3] } },
    ],
  },
  sentadilla_pared: {
    vb: [24, 26, 200, 180],
    view: 'side',
    muscles: [['quad', 1], ['glute', 2]],
    back: () => [{ kind: 'rect', x: 36, y: 20, w: 24, h: FLOOR - 20, r: 0, wall: true }],
    poses: [
      { hip: [73, 152], t: 180, head: 0,
        legN: { ank: [117, 195], foot: 90, knee: [0, -1] }, legF: { ank: [120, 195], foot: 90, knee: [0, -1] },
        armN: { hand: [104, 141], elbow: [0, 1] }, armF: { hand: [107, 140], elbow: [0, 1] } },
    ],
  },
  plancha: {
    vb: [26, 110, 196, 98],
    view: 'side',
    muscles: [['abs', 1], ['glute', 2], ['delt', 2]],
    poses: [
      { ...straight([50, 186], 99.4), head: -4,
        legN: { ank: [50, 186], foot: 14, knee: [0, 1] }, legF: { ank: [53, 186], foot: 14, knee: [0, 1] },
        armN: { hand: [200, 195], elbow: [0, 1] }, armF: { hand: [203, 194.5], elbow: [0, 1] } },
    ],
  },
  burpees: {
    vb: [-4, -30, 236, 238],
    view: 'side',
    muscles: [['quad', 1], ['chest', 1], ['glute', 2], ['delt', 2]],
    poses: [
      stand(100),
      { hip: [80, 156], t: 128, head: -8,
        legN: { ank: [100, 195], foot: 90, knee: [1, 0] }, legF: { ank: [103, 195], foot: 90, knee: [1, 0] },
        armN: { hand: [129, 195], elbow: [-1, 0] }, armF: { hand: [132, 195], elbow: [-1, 0] } },
      { ...straight([12, 186], 112), head: -6,
        legN: { ank: [12, 186], foot: 15, knee: [0, 1] }, legF: { ank: [15, 186], foot: 15, knee: [0, 1] },
        armN: { hand: [129, 195], elbow: [-1, 0] }, armF: { hand: [132, 195], elbow: [-1, 0] } },
      { hip: [102, 76], t: 182, head: 0,
        legN: { ank: [104, 162], foot: 25, knee: [1, 0] }, legF: { ank: [107, 162], foot: 25, knee: [1, 0] },
        armN: { hand: [138, 2], elbow: [-1, 0.3] }, armF: { hand: [141, 1], elbow: [-1, 0.3] } },
    ],
  },
  lateral_polea_baja: {
    vb: [0, 8, 236, 200],
    view: 'front',
    muscles: [['deltR', 1]],
    back: () => [{ kind: 'rect', x: 10, y: 20, w: 18, h: FLOOR - 20, r: 2 }, { kind: 'pulley', c: [36, 188], r: 6 }],
    poses: [
      { cx: 128, hipY: 102, ankL: [117, 191], ankR: [139, 191],
        armL: { hand: [104, 100], elbow: [-1, 0.2] }, armR: { hand: [127, 104], elbow: [1, 0.4] } },
      { cx: 128, hipY: 102, ankL: [117, 191], ankR: [139, 191],
        armL: { hand: [104, 100], elbow: [-1, 0.2] }, armR: { hand: [203, 63], elbow: [0, 1] } },
    ],
    front: (fig) => [{ kind: 'cable', a: [36, 188], b: fig.hands[1] }, { kind: 'handle', c: fig.hands[1], r: 6 }],
  },
  face_pull: {
    vb: [30, 14, 210, 194],
    view: 'side',
    muscles: [['rdelt', 1], ['upperback', 1]],
    back: () => [{ kind: 'rect', x: 214, y: 20, w: 18, h: FLOOR - 20, r: 2 }, { kind: 'pulley', c: [208, 52], r: 6 }],
    poses: [
      { ...stand(100), t: 178,
        armN: { hand: [154, 63], elbow: [0, 1] }, armF: { hand: [157, 62], elbow: [0, 1] } },
      { ...stand(100), t: 180,
        armN: { hand: [106, 44], elbow: [-1, -0.2] }, armF: { hand: [109, 43], elbow: [-1, -0.2] } },
    ],
    front: (fig) => [{ kind: 'cable', a: [208, 52], b: fig.hands[1] }, { kind: 'rope', c: fig.hands[1] }],
  },
};

// Figura del muñeco `key` en la mezcla `k` (0–1) de la postura `a` a la `b`.
export function pictoFrame(key, a, b, k) {
  const def = PICTOS[key];
  const pose = mix(def.poses[a], def.poses[Math.min(b, def.poses.length - 1)], k);
  const fig = def.view === 'front' ? frontFigure(pose, def.muscles) : sideFigure(pose, def.muscles);
  return {
    vb: def.vb,
    floor: FLOOR,
    back: def.back ? def.back(fig) : [],
    front: def.front ? def.front(fig) : [],
    groups: fig.groups,
  };
}
