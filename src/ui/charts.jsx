// Gráficos en SVG, sin librerías: línea (peso por semana), columnas (un ejercicio por
// semana) y barras horizontales (series por músculo con la franja 10–20).
// Una sola serie: el color de acento, sin leyenda. Líneas de 2 px, puntos de 8 px con
// anillo del color de la tarjeta, columnas de 24 px como mucho con la punta redondeada,
// rejilla fina y continua. Tocar (o pasar el ratón, o las flechas del teclado) muestra
// el valor de esa semana arriba; "Ver datos" enseña la tabla con todos los valores.

import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from './theme';

function useWidth(initial = 320) {
  const ref = useRef(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(220, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

// Marcas de eje "redondas": 1, 2, 2,5 o 5 por potencia de 10.
function niceTicks(min, max, count = 4) {
  if (min === max) { min -= 1; max += 1; }
  const raw = (max - min) / (count - 1);
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) || 10 * p;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 1000; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return ticks;
}

const fmtTick = (v) => Number(v).toLocaleString('es', { maximumFractionDigits: 1 });

// Selección compartida: puntero (toque o ratón) y teclado.
function useSelection(n, lastIndex) {
  const [sel, setSel] = useState(null);
  const onKeyDown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const cur = sel == null ? lastIndex : sel;
    setSel(Math.max(0, Math.min(n - 1, cur + (e.key === 'ArrowRight' ? 1 : -1))));
  };
  return { sel, setSel, onKeyDown };
}

// Valor de la semana elegida (en negrita) o, sin elegir, una pista en gris.
function Readout({ text, hint }) {
  const t = useTheme();
  return (
    <div aria-live="polite" style={{ minHeight: 20, fontSize: 13, color: hint ? t.muted : t.text, fontWeight: hint ? 500 : 600 }}>{text}</div>
  );
}

// Tabla con todos los valores, plegada por defecto.
export function DataTable({ rows, head }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        style={{ background: 'transparent', border: 'none', color: t.muted, fontSize: 13, fontWeight: 600, padding: '6px 0', minHeight: 32 }}>
        {open ? 'Ocultar datos' : 'Ver datos'}
      </button>
      {open ? (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
          <thead>
            <tr>{head.map((h, i) => <th key={h} style={{ textAlign: i ? 'right' : 'left', color: t.muted, fontWeight: 500, padding: '4px 0' }}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} style={{ borderTop: `1px solid ${t.surfaceAlt}` }}>
                {r.map((c, i) => <td key={i} style={{ textAlign: i ? 'right' : 'left', padding: '5px 0' }}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}

const PAD = { top: 14, right: 52, bottom: 26, left: 38 };

// points: [{ key, label, value|null, note }] · format(v) → texto con unidad.
export function LineChart({ points, format, height = 170, ariaLabel, emptyText = 'Sin datos todavía' }) {
  const t = useTheme();
  const [ref, width] = useWidth();
  const vals = points.map((p) => p.value).filter((v) => v != null);
  const lastIndex = points.reduce((a, p, i) => (p.value != null ? i : a), -1);
  const { sel, setSel, onKeyDown } = useSelection(points.length, lastIndex);
  const iw = width - PAD.left - PAD.right;
  const ih = height - PAD.top - PAD.bottom;
  const min = vals.length ? Math.min(...vals) : 0;
  const max = vals.length ? Math.max(...vals) : 1;
  const spread = Math.max(max - min, 1);
  const ticks = niceTicks(min - spread * 0.15, max + spread * 0.15, 3);
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const x = (i) => PAD.left + (points.length === 1 ? iw / 2 : (i * iw) / (points.length - 1));
  const y = (v) => PAD.top + ih - ((v - lo) / (hi - lo || 1)) * ih;

  // Tramos sin huecos: una semana sin datos corta la línea.
  const segs = [];
  let cur = [];
  points.forEach((p, i) => {
    if (p.value == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push([x(i), y(p.value)]);
  });
  if (cur.length) segs.push(cur);

  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * width;
    const i = Math.round(((px - PAD.left) / (iw || 1)) * (points.length - 1));
    setSel(Math.max(0, Math.min(points.length - 1, i)));
  };
  const shown = sel != null ? points[sel] : null;
  const readout = shown
    ? `${shown.label}: ${shown.value != null ? format(shown.value) : 'sin datos'}${shown.note ? ` · ${shown.note}` : ''}`
    : lastIndex >= 0 ? 'Toca el gráfico para ver cada semana' : '';
  const step = points.length > 6 && iw < 360 ? 2 : 1;

  return (
    <div ref={ref} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <Readout text={readout} hint={!shown} />
      {vals.length ? (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label={ariaLabel} tabIndex={0}
          onKeyDown={onKeyDown} onBlur={() => setSel(null)}
          style={{ display: 'block', touchAction: 'pan-y', outline: 'none', overflow: 'visible' }}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} stroke={t.border} strokeWidth={1} />
              <text x={PAD.left - 6} y={y(v)} dy="0.35em" textAnchor="end" fontSize={11} fill={t.muted}>{fmtTick(v)}</text>
            </g>
          ))}
          {points.map((p, i) => (i % step === (points.length - 1) % step ? (
            <text key={p.key} x={x(i)} y={height - 6} textAnchor="middle" fontSize={11} fill={t.muted}>{p.label}</text>
          ) : null))}
          {sel != null ? <line x1={x(sel)} x2={x(sel)} y1={PAD.top} y2={PAD.top + ih} stroke={t.muted} strokeWidth={1} /> : null}
          {segs.map((s, i) => (
            <path key={i} d={s.map(([a, b], j) => `${j ? 'L' : 'M'}${a},${b}`).join(' ')} fill="none" stroke={t.accent}
              strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {points.map((p, i) => (p.value != null ? (
            <circle key={p.key} cx={x(i)} cy={y(p.value)} r={sel === i || i === lastIndex ? 5 : 4} fill={t.accent} stroke={t.surface} strokeWidth={2} />
          ) : null))}
          {lastIndex >= 0 ? (
            <text x={x(lastIndex) + 9} y={y(points[lastIndex].value)} dy="0.35em" fontSize={12} fontWeight={700} fill={t.text}>
              {format(points[lastIndex].value)}
            </text>
          ) : null}
          <rect x={0} y={0} width={width} height={height} fill="transparent"
            onPointerDown={pick} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) pick(e); }}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') setSel(null); }} />
        </svg>
      ) : (
        <div style={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: t.muted }}>{emptyText}</div>
      )}
    </div>
  );
}

// Columnas desde 0, punta redondeada de 4 px y base recta.
const columnPath = (x, y, w, base) => {
  const r = Math.min(4, (base - y) / 2, w / 2);
  return `M${x},${base} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${base} Z`;
};

export function ColumnChart({ points, format, height = 170, ariaLabel, emptyText = 'Sin datos todavía' }) {
  const t = useTheme();
  const [ref, width] = useWidth();
  const vals = points.map((p) => p.value).filter((v) => v != null);
  const lastIndex = points.reduce((a, p, i) => (p.value != null ? i : a), -1);
  const { sel, setSel, onKeyDown } = useSelection(points.length, lastIndex);
  const pad = { ...PAD, right: 12 };
  const iw = width - pad.left - pad.right;
  const ih = height - pad.top - pad.bottom;
  const ticks = niceTicks(0, vals.length ? Math.max(...vals) * 1.12 : 1, 3);
  const hi = ticks[ticks.length - 1] || 1;
  const slot = iw / points.length;
  const bw = Math.min(24, slot * 0.6);
  const cx = (i) => pad.left + slot * i + slot / 2;
  const y = (v) => pad.top + ih - (v / hi) * ih;
  const base = pad.top + ih;
  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * width;
    setSel(Math.max(0, Math.min(points.length - 1, Math.floor((px - pad.left) / slot))));
  };
  const shown = sel != null ? points[sel] : null;
  const readout = shown
    ? `${shown.label}: ${shown.value != null ? format(shown.value) : 'sin entrenar'}${shown.note ? ` · ${shown.note}` : ''}`
    : lastIndex >= 0 ? 'Toca una columna para ver esa semana' : '';
  const step = points.length > 6 && iw < 360 ? 2 : 1;

  return (
    <div ref={ref} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <Readout text={readout} hint={!shown} />
      {vals.length ? (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label={ariaLabel} tabIndex={0}
          onKeyDown={onKeyDown} onBlur={() => setSel(null)} style={{ display: 'block', touchAction: 'pan-y', outline: 'none', overflow: 'visible' }}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={pad.left} x2={width - pad.right} y1={y(v)} y2={y(v)} stroke={t.border} strokeWidth={1} />
              <text x={pad.left - 6} y={y(v)} dy="0.35em" textAnchor="end" fontSize={11} fill={t.muted}>{fmtTick(v)}</text>
            </g>
          ))}
          {points.map((p, i) => (i % step === (points.length - 1) % step ? (
            <text key={p.key} x={cx(i)} y={height - 6} textAnchor="middle" fontSize={11} fill={t.muted}>{p.label}</text>
          ) : null))}
          {points.map((p, i) => (p.value != null && p.value > 0 ? (
            <path key={p.key} d={columnPath(cx(i) - bw / 2, y(p.value), bw, base)} fill={t.accent}
              opacity={sel != null && sel !== i ? 0.45 : 1} />
          ) : null))}
          {lastIndex >= 0 ? (
            <text x={cx(lastIndex)} y={y(points[lastIndex].value) - 6} textAnchor="middle" fontSize={12} fontWeight={700} fill={t.text}>
              {fmtTick(points[lastIndex].value)}
            </text>
          ) : null}
          <rect x={0} y={0} width={width} height={height} fill="transparent"
            onPointerDown={pick} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) pick(e); }}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') setSel(null); }} />
        </svg>
      ) : (
        <div style={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: t.muted }}>{emptyText}</div>
      )}
    </div>
  );
}

// rows: [{ label, value }] · franja recomendada [low, high] con líneas de referencia.
export function BandBars({ rows, low = 10, high = 20, ariaLabel }) {
  const t = useTheme();
  const [ref, width] = useWidth();
  const labelW = 118;
  const rowH = 28;
  const top = 20;
  const right = 28;
  const max = Math.max(high + 4, ...rows.map((r) => r.value + 2));
  const iw = width - labelW - right;
  const x = (v) => labelW + (v / max) * iw;
  const height = top + rows.length * rowH + 4;
  const bar = 12;
  return (
    <div ref={ref}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} style={{ display: 'block' }}>
        <line x1={labelW} x2={labelW} y1={top - 4} y2={height - 4} stroke={t.border} strokeWidth={1} />
        {rows.map((r, i) => {
          const cy = top + i * rowH + rowH / 2;
          const w = Math.max(0, x(r.value) - labelW);
          const rr = Math.min(4, w / 2, bar / 2);
          const d = w > 0
            ? `M${labelW},${cy - bar / 2} L${labelW + w - rr},${cy - bar / 2} Q${labelW + w},${cy - bar / 2} ${labelW + w},${cy - bar / 2 + rr} L${labelW + w},${cy + bar / 2 - rr} Q${labelW + w},${cy + bar / 2} ${labelW + w - rr},${cy + bar / 2} L${labelW},${cy + bar / 2} Z`
            : null;
          return (
            <g key={r.label}>
              <text x={labelW - 8} y={cy} dy="0.35em" textAnchor="end" fontSize={12} fill={t.text}>{r.label}</text>
              {d ? <path d={d} fill={t.accent} /> : null}
              <text x={labelW + w + 6} y={cy} dy="0.35em" fontSize={12} fontWeight={700} fill={r.value ? t.text : t.muted}>{r.value}</text>
            </g>
          );
        })}
        {[low, high].map((v) => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={top - 4} y2={height - 4} stroke={t.muted} strokeWidth={1.5} strokeDasharray="6 4" />
            <text x={x(v)} y={11} textAnchor="middle" fontSize={11} fill={t.muted}>{v}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
