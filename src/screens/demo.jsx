// Demostración animada de un ejercicio: dibujo de ilustrador (Everkinetic) o muñeco de la
// app, con el músculo que trabaja en el color de la app, el ritmo del movimiento y tres
// consejos. Los dibujos se cargan al abrir (demos/<id>.json) y el service worker los guarda.

import React, { useEffect, useId, useRef, useState } from 'react';
import { Pause, Play, PersonStanding } from 'lucide-react';
import { useTheme, mix } from '../ui/theme';
import { useApp, Sheet, Btn, Segmented, Muted } from '../ui/kit';
import { demoFor } from '../lib/demos';
import { pictoFrame } from '../lib/pictos';

const STAGE = '#0E0F11';
const INK = '#2E3136';
const LINE = '#F2F3EE';

// Trazos ya pedidos (o pidiéndose), por ejercicio.
const drawings = new Map();
function loadDrawing(key) {
  if (!drawings.has(key)) {
    const p = fetch(`demos/${key}.json`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .catch((e) => { drawings.delete(key); throw e; });
    drawings.set(key, p);
  }
  return drawings.get(key);
}

// Reloj de la animación (unas 30 imágenes por segundo, que es suficiente y gasta menos).
function useClock(running, speed) {
  const [ms, setMs] = useState(0);
  const el = useRef(0);
  useEffect(() => {
    if (!running) return undefined;
    let raf;
    let last = performance.now();
    let acc = 0;
    const loop = (now) => {
      const dt = Math.min(100, now - last);
      last = now;
      el.current += dt * speed;
      acc += dt;
      if (acc >= 33) { acc = 0; setMs(el.current); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, speed]);
  const reset = () => { el.current = 0; setMs(0); };
  return [ms, reset];
}

function phaseAt(phases, ms) {
  const total = phases.reduce((s, p) => s + p[1], 0);
  let x = ms % total;
  let i = 0;
  while (i < phases.length - 1 && x >= phases[i][1]) { x -= phases[i][1]; i++; }
  const [label, dur, a, b] = phases[i];
  return { i, label, dur, a, b, p: Math.min(1, x / dur) };
}
const smooth = (c) => c * c * (3 - 2 * c);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const glowOp = (k) => (k <= 1 ? 0.95 : k <= 1.5 ? 0.75 : k <= 2 ? 0.45 : 0.3);

const reducedMotion = () => typeof window !== 'undefined' && !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

export function DemoButton({ exercise, onOpen, style }) {
  const t = useTheme();
  if (!demoFor(exercise)) return null;
  return (
    <button type="button" onClick={onOpen}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, padding: '0 12px 0 10px', borderRadius: 999,
        border: `1px solid ${t.border}`, background: t.surfaceAlt, color: t.text, fontSize: 13, fontWeight: 600, ...style }}>
      <PersonStanding size={16} color={t.accentInk} aria-hidden="true" />Cómo se hace
    </button>
  );
}

export function ExerciseDemoSheet({ open, exercise, onClose, z = 65 }) {
  const demo = open ? demoFor(exercise) : null;
  return (
    <Sheet open={open && !!demo} onClose={onClose} title={exercise ? exercise.name : 'Ejercicio'} z={z}>
      {demo ? <DemoBody key={demo.key} demo={demo} /> : null}
    </Sheet>
  );
}

function DemoBody({ demo }) {
  const t = useTheme();
  const { data, setData } = useApp();
  const look = data.settings.demoLook === 'line' ? 'line' : 'anat';
  const [paused, setPaused] = useState(reducedMotion);
  const [slow, setSlow] = useState(false);
  const [ek, setEk] = useState(null);
  const [failed, setFailed] = useState(false);
  const [ms, reset] = useClock(!paused && (!demo.ek || !!ek), slow ? 0.5 : 1);
  const uid = `dm${useId().replace(/:/g, '')}`;

  useEffect(() => {
    if (!demo.ek) return undefined;
    let alive = true;
    setFailed(false);
    loadDrawing(demo.key).then((d) => { if (alive) setEk(d); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [demo.key, demo.ek]);

  const glow = t.field || (t.mode === 'dark' ? t.accent : t.accentSoft);
  const ph = phaseAt(demo.phases, ms);
  const hold = demo.phases.length === 1;
  // En las posturas que se aguantan, el verde "respira" despacio.
  const pulse = hold ? 0.78 + 0.22 * Math.sin((ms / 1600) * Math.PI * 2) : 1;
  const setLook = (v) => setData((d) => ({ ...d, settings: { ...d.settings, demoLook: v } }));
  const total = demo.phases.reduce((s, p) => s + p[1], 0);

  let stage;
  if (demo.ek) {
    if (!ek) {
      stage = (
        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center', color: '#C9CCD1', fontSize: 14, lineHeight: 1.45 }}>
          {failed ? 'No se pudo cargar el dibujo. Ábrelo una vez con internet y quedará guardado.' : 'Cargando dibujo…'}
        </div>
      );
    } else {
      // Dos posturas: el cambio ocurre a mitad de cada movimiento, en un fundido corto.
      let kf = ph.a;
      if (ph.a !== ph.b) {
        const fw = Math.min(0.5, 280 / ph.dur);
        kf = ph.a + (ph.b - ph.a) * smooth(clamp01((ph.p - 0.5) / fw + 0.5));
      }
      const B = ek.B || ek.A;
      stage = (
        <svg viewBox={`0 0 ${ek.w} ${ek.h}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}skin`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FFFFFF" /><stop offset=".55" stopColor="#E4E6E2" /><stop offset="1" stopColor="#B4B8BE" />
            </linearGradient>
            <filter id={`${uid}blur`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" /></filter>
          </defs>
          <EkLayer pose={ek.A} id={`${uid}a`} uid={uid} look={look} glow={glow} w={ek.w} h={ek.h} op={1 - kf} mop={0.8 * pulse} />
          {ek.B ? <EkLayer pose={B} id={`${uid}b`} uid={uid} look={look} glow={glow} w={ek.w} h={ek.h} op={kf} mop={pulse} /> : null}
        </svg>
      );
    }
  } else {
    const f = pictoFrame(demo.key, ph.a, ph.b, ph.a === ph.b ? 0 : smooth(ph.p));
    stage = <PictoSvg f={f} uid={uid} look={look} glow={glow} pulse={pulse} />;
  }

  return (
    <>
      <div style={{ position: 'relative', flex: 'none', height: 'min(300px, 42vh)', borderRadius: 18, background: STAGE, overflow: 'hidden', padding: 8 }}
        role="img" aria-label={`Demostración animada: ${demo.feel}`}>
        {stage}
      </div>
      <div aria-live="off">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, fontSize: 14, fontWeight: 600 }}>
          <span>{ph.label}{ph.a !== ph.b ? ` · ${ph.dur / 1000} s` : ''}</span>
          <span style={{ fontSize: 12, color: t.muted, fontWeight: 500 }}>{hold ? 'Aguanta el tiempo de la serie' : `Una repetición: ${Math.round(total / 100) / 10} s`}</span>
        </div>
        <div style={{ display: 'flex', gap: 3, marginTop: 6 }} aria-hidden="true">
          {demo.phases.map((p, j) => (
            <div key={j} style={{ flex: p[1], height: 4, borderRadius: 2, background: t.surfaceAlt, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${j < ph.i ? 100 : j === ph.i ? Math.round(ph.p * 100) : 0}%`, background: t.mark }} />
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <Btn icon={paused ? Play : Pause} onClick={() => setPaused((v) => !v)} style={{ flex: 1 }}>{paused ? 'Seguir' : 'Pausa'}</Btn>
        <Btn onClick={() => { setSlow((v) => !v); reset(); }} style={{ flex: 1 }} aria-pressed={slow}>{slow ? 'Velocidad normal' : 'Más lento'}</Btn>
      </div>
      <Segmented label="Estilo del dibujo" value={look} onChange={setLook}
        options={[{ value: 'anat', label: 'Figura blanca' }, { value: 'line', label: 'Líneas blancas' }]} />
      {demo.ek ? (
        <div style={{ fontSize: 13, lineHeight: 1.4, padding: '8px 12px', borderRadius: 12, background: t.surfaceAlt, color: demo.note ? t.text : t.accentInk, fontWeight: 600 }}>
          {demo.note || 'Igual a tu ejercicio'}
        </div>
      ) : null}
      <div style={{ fontSize: 15, lineHeight: 1.45 }}>
        <span style={{ color: t.muted }}>Debes sentirlo en </span>{demo.feel}.
      </div>
      <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {demo.tips.map((tip, j) => (
          <li key={j} style={{ display: 'flex', gap: 10, fontSize: 15, lineHeight: 1.45 }}>
            <span aria-hidden="true" style={{ width: 24, height: 24, flex: 'none', borderRadius: 12, background: t.surfaceAlt, color: t.accentInk,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700 }}>{j + 1}</span>
            <span>{tip}</span>
          </li>
        ))}
      </ol>
      {demo.ek ? (
        <Muted style={{ lineHeight: 1.45 }}>
          Dibujo de <a href="https://github.com/everkinetic/data" target="_blank" rel="noreferrer" style={{ color: t.muted }}>Everkinetic</a>,
          licencia <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" target="_blank" rel="noreferrer" style={{ color: t.muted }}>CC BY-SA 4.0</a>.
          {' '}El color del músculo lo añadió la app.
        </Muted>
      ) : (
        <Muted style={{ lineHeight: 1.45 }}>Este ejercicio no tiene dibujo de ilustrador: el muñeco lo hace la app.</Muted>
      )}
    </>
  );
}

// Una postura del dibujo de ilustrador: silueta blanca (o nada), verde y líneas.
function EkLayer({ pose, id, uid, look, glow, w, h, op, mop }) {
  if (op <= 0.001) return null;
  const anat = look === 'anat';
  const fill = anat ? mix(glow, '#000000', 0.08) : glow;
  return (
    <g opacity={Math.round(op * 1000) / 1000}>
      <defs>
        <clipPath id={`${id}c`}><path d={pose.sil} clipRule="evenodd" /></clipPath>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
          <rect width={w} height={h} fill="#fff" />
          {pose.ex.map(([cx, cy, rx, ry, rot], i) => (
            <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${rot || 0} ${cx} ${cy})`} fill="#000" />
          ))}
        </mask>
      </defs>
      {anat ? <path d={pose.sil} fill={`url(#${uid}skin)`} fillRule="evenodd" stroke={INK} strokeWidth="0.9" strokeLinejoin="round" /> : null}
      <g clipPath={`url(#${id}c)`}>
        <g mask={`url(#${id}m)`}>
          <g filter={`url(#${uid}blur)`} opacity={Math.round(mop * 1000) / 1000}>
            {pose.blobs.map(([cx, cy, rx, ry, rot, k], i) => (
              <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${rot || 0} ${cx} ${cy})`} fill={fill} opacity={glowOp(k)} />
            ))}
          </g>
        </g>
      </g>
      <g fill={anat ? INK : LINE}>{pose.lines.map((d, i) => <path key={i} d={d} />)}</g>
    </g>
  );
}

// El muñeco: equipo de fondo, cada parte del cuerpo con su borde y su relleno, y el verde
// recortado a la forma de la parte que trabaja.
function PictoSvg({ f, uid, look, glow, pulse }) {
  const anat = look === 'anat';
  const [x, y, w, h] = f.vb;
  const fillNear = anat ? `url(#${uid}ps)` : STAGE;
  const fillFar = anat ? `url(#${uid}pd)` : STAGE;
  const edgeNear = anat ? INK : LINE;
  const edgeFar = anat ? INK : '#8E939B';
  const glowFill = anat ? mix(glow, '#000000', 0.08) : glow;
  const eq = (o, i) => {
    const st = { stroke: '#6E737C', strokeWidth: 1.6, fill: '#1D1F23' };
    if (o.kind === 'rect') return <rect key={i} x={o.x} y={o.y} width={o.w} height={o.h} rx={o.r} {...st} />;
    if (o.kind === 'pulley') return <circle key={i} cx={o.c[0]} cy={o.c[1]} r={o.r} {...st} />;
    if (o.kind === 'cable') return <line key={i} x1={o.a[0]} y1={o.a[1]} x2={o.b[0]} y2={o.b[1]} stroke="#9AA0A8" strokeWidth="1.3" />;
    if (o.kind === 'handle') return <circle key={i} cx={o.c[0]} cy={o.c[1]} r={o.r} fill="none" stroke="#9AA0A8" strokeWidth="2" />;
    if (o.kind === 'rope') return <path key={i} d={`M${o.c[0] - 2} ${o.c[1] - 6}l2 6 -2 6`} fill="none" stroke="#9AA0A8" strokeWidth="2.4" strokeLinecap="round" />;
    if (o.kind === 'plate') {
      return (
        <g key={i}>
          <circle cx={o.c[0]} cy={o.c[1]} r={o.r} fill="#26282D" stroke="#9AA0A8" strokeWidth="1.8" />
          <circle cx={o.c[0]} cy={o.c[1]} r="2.2" fill="#9AA0A8" />
        </g>
      );
    }
    return null;
  };
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}ps`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" /><stop offset=".55" stopColor="#E4E6E2" /><stop offset="1" stopColor="#B4B8BE" />
        </linearGradient>
        <linearGradient id={`${uid}pd`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#C9CCD0" /><stop offset="1" stopColor="#8F949B" />
        </linearGradient>
        <filter id={`${uid}pb`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" /></filter>
        {f.groups.map((g, gi) => g.glows.map((gl, wi) => (
          <clipPath key={`${gi}-${wi}`} id={`${uid}k${gi}_${wi}`}><path d={gl.clip} /></clipPath>
        )))}
      </defs>
      <line x1={x} y1={f.floor} x2={x + w} y2={f.floor} stroke="#2C2F35" strokeWidth="2" />
      {f.back.map(eq)}
      {f.groups.map((g, gi) => (
        <g key={gi}>
          {g.paths.map((d, i) => <path key={`s${i}`} d={d} fill="none" stroke={g.far ? edgeFar : edgeNear} strokeWidth={anat ? 3.2 : 3} strokeLinejoin="round" />)}
          {g.paths.map((d, i) => <path key={`f${i}`} d={d} fill={g.far ? fillFar : fillNear} />)}
          {g.glows.map((gl, wi) => (
            <g key={`g${wi}`} clipPath={`url(#${uid}k${gi}_${wi})`}>
              <ellipse cx={gl.cx} cy={gl.cy} rx={gl.rx} ry={gl.ry} transform={`rotate(${gl.rot} ${gl.cx} ${gl.cy})`}
                fill={glowFill} opacity={Math.round(glowOp(gl.k) * pulse * 1000) / 1000} filter={`url(#${uid}pb)`} />
            </g>
          ))}
        </g>
      ))}
      {f.front.map(eq)}
    </svg>
  );
}
