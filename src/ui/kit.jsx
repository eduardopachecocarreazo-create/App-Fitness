// Piezas de interfaz reutilizables: botones, tarjetas, hojas inferiores, campos numéricos…

import React, { useContext, useEffect, useId, useRef, useState } from 'react';
import { X, Minus, Plus } from 'lucide-react';
import { useTheme, ThemeContext, fieldTheme } from './theme';
import { parseNum } from '../lib/data';

// ---------- contexto global de la app ----------
export const AppContext = React.createContext(null);
export const useApp = () => useContext(AppContext);

// ---------- texto ----------
// Títulos con la tipografía del estilo (Fraunces, Space Grotesk o Barlow Condensed).
// `fontSize` en `style` se escala igual que el tamaño por defecto.
export function H1({ children, style }) {
  const t = useTheme();
  const size = ((style && style.fontSize) || 30) * t.displayScale;
  return <h1 style={{ margin: 0, lineHeight: 1.1, ...t.display, ...style, fontSize: size }}>{children}</h1>;
}
export function H2({ children, style }) {
  const t = useTheme();
  const size = ((style && style.fontSize) || 20) * t.displayScale;
  return <h2 style={{ margin: 0, lineHeight: 1.2, ...t.display, ...style, fontSize: size }}>{children}</h2>;
}
// Una cifra grande con la tipografía del estilo.
export function BigNum({ children, size = 36, style }) {
  const t = useTheme();
  return <div style={{ ...t.display, fontSize: size * t.displayScale, lineHeight: 1, textShadow: t.glow, ...style }}>{children}</div>;
}
export function Muted({ children, style, size = 13 }) {
  const t = useTheme();
  return <div style={{ fontSize: size, color: t.muted, ...style }}>{children}</div>;
}
export function Label({ children, htmlFor }) {
  const t = useTheme();
  return <label htmlFor={htmlFor} style={{ display: 'block', fontSize: 13, color: t.muted, marginBottom: 6 }}>{children}</label>;
}

// ---------- botones ----------
export function Btn({ variant = 'secondary', size = 'md', full, icon: Icon, children, style, disabled, ...rest }) {
  const t = useTheme();
  const h = size === 'lg' ? 52 : size === 'sm' ? 36 : 44;
  const variants = {
    primary: { background: t.accent, color: t.accentText, border: 'none', fontWeight: 700 },
    secondary: { background: t.surfaceAlt, color: t.text, border: 'none', fontWeight: 600 },
    outline: { background: 'transparent', color: t.accentInk, border: `${t.name === 'A' ? 1 : 1.5}px solid ${t.accentInk}`, fontWeight: 600 },
    ghost: { background: 'transparent', color: t.muted, border: 'none', fontWeight: 600 },
    danger: { background: 'transparent', color: t.danger, border: `1px solid ${t.danger}66`, fontWeight: 600 },
    dashed: { background: 'transparent', color: t.text, border: `1.5px dashed ${t.border}`, fontWeight: 600 },
  };
  return (
    <button
      type="button"
      disabled={disabled}
      style={{
        height: h, minHeight: h, padding: '0 16px', borderRadius: t.btnRadius, fontSize: size === 'sm' ? 13 : 14,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        width: full ? '100%' : undefined, opacity: disabled ? 0.45 : 1, flex: full ? undefined : 'none',
        ...variants[variant], ...style,
      }}
      {...rest}
    >
      {Icon ? <Icon size={18} aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

export function IconBtn({ icon: Icon, label, onClick, style, color, size = 44, disabled }) {
  const t = useTheme();
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      style={{ width: size, height: size, flex: 'none', borderRadius: 12, border: 'none', background: 'transparent',
        color: color || t.muted, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1, ...style }}>
      <Icon size={20} aria-hidden="true" />
    </button>
  );
}

// ---------- contenedores ----------
// Tarjeta. En el estilo B no hay cajas: cada sección va separada por una línea.
// `hero`: la cifra principal sobre el bloque de color (B, C y D; en D con degradado);
// en A es una tarjeta normal.
export function Card({ children, style, onClick, as, hero }) {
  const t = useTheme();
  const ruled = t.sections === 'ruled';
  let base = ruled
    ? { background: 'transparent', border: 'none', borderTop: `1px solid ${t.line}`, borderRadius: 0, padding: '16px 0', color: t.text }
    : { background: t.cardBg, border: `${t.borderWidth}px solid ${t.border}`, borderRadius: t.radius, padding: 16, color: t.text, boxShadow: t.cardShadow };
  let extra = style;
  if (hero && t.field) {
    base = {
      background: t.fieldBg, color: t.fieldText, border: 'none', borderRadius: ruled ? 0 : t.radius,
      padding: 16, margin: ruled ? '0 -16px' : 0, boxShadow: t.heroShadow,
    };
    // En el bloque de color no se usan bordes de acento.
    if (style) { const { borderColor, ...rest } = style; extra = rest; }
  } else if (ruled && style) {
    // En B las secciones van a todo el ancho (sin relleno a los lados) y un borde de
    // acento se queda en la línea de arriba.
    const { borderColor, padding, ...rest } = style;
    extra = borderColor ? { ...rest, borderTop: `2px solid ${t.accentInk}` } : rest;
  }
  const el = onClick || as === 'button' ? (
    <button type="button" onClick={onClick}
      style={{ ...base, display: 'block', width: ruled && !hero ? '100%' : base.margin ? 'auto' : '100%', textAlign: 'left', font: 'inherit', ...extra }}>
      {children}
    </button>
  ) : <section style={{ ...base, ...extra }}>{children}</section>;
  return hero && t.field ? <ThemeContext.Provider value={fieldTheme(t)}>{el}</ThemeContext.Provider> : el;
}

export function Row({ children, style, gap = 12, align = 'center', justify = 'space-between' }) {
  return <div style={{ display: 'flex', alignItems: align, justifyContent: justify, gap, ...style }}>{children}</div>;
}

// ---------- selección ----------
export function Segmented({ options, value, onChange, label }) {
  const t = useTheme();
  if (t.segmented === 'underline') {
    return (
      <div role="radiogroup" aria-label={label}
        style={{ display: 'grid', gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`, gap: 12, borderBottom: `1px solid ${t.line}` }}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button key={o.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(o.value)}
              style={{ minHeight: 44, padding: '6px 2px', border: 'none', borderBottom: `2px solid ${active ? t.text : 'transparent'}`,
                marginBottom: -1, background: 'transparent', fontSize: 15, fontWeight: active ? 700 : 500, color: active ? t.text : t.muted }}>
              {o.label}
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <div role="radiogroup" aria-label={label}
      style={{ display: 'grid', gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`, gap: 4, padding: 4,
        background: t.surface, border: `1px solid ${t.border}`, borderRadius: 14 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(o.value)}
            style={{ minHeight: 40, padding: '6px 8px', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600,
              background: active ? (t.name === 'C' ? t.text : t.name === 'D' ? t.accent : t.surfaceAlt) : 'transparent',
              color: active ? (t.name === 'C' ? t.bg : t.name === 'D' ? t.accentText : t.accentInk) : t.muted }}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// Anillo de progreso (estilo D): `value` sobre `target`, con lo que vaya en `children`
// en el centro (en tinta, nunca del color del anillo). Pasado el 105 % con `warn`, rojo.
export function Ring({ value, target, size = 96, stroke = 10, warn, children, label }) {
  const t = useTheme();
  const gid = `rg${useId().replace(/:/g, '')}`;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = target ? Math.max(0, Math.min(1, value / target)) : 0;
  const over = warn && target && value > target * 1.05;
  const color = over ? t.danger : t.ringStops ? `url(#${gid})` : t.mark;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 0 }}>
      <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ display: 'block', transform: 'rotate(-90deg)' }}>
          {t.ringStops ? (
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
                {t.ringStops.map((st, i) => <stop key={st} offset={`${(i / (t.ringStops.length - 1)) * 100}%`} stopColor={st} />)}
              </linearGradient>
            </defs>
          ) : null}
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={t.surfaceAlt} strokeWidth={stroke} />
          {pct > 0 ? (
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
              strokeDasharray={`${Math.max(0.01, c * pct)} ${c}`} />
          ) : null}
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', lineHeight: 1.05 }}>
          {children}
        </div>
      </div>
      {label ? <div style={{ fontSize: 12, color: t.muted, textAlign: 'center' }}>{label}</div> : null}
    </div>
  );
}

export function Chips({ options, value, onChange, label }) {
  const t = useTheme();
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={String(o.value)} type="button" role="radio" aria-checked={active} onClick={() => onChange(o.value)}
            style={{ minHeight: 40, padding: '0 14px', borderRadius: 999, fontSize: 14, fontWeight: 600,
              border: `${t.name === 'A' ? 1 : 1.5}px solid ${active ? t.accentInk : t.name === 'C' ? t.line : t.border}`,
              background: active ? (t.name === 'A' ? t.surfaceAlt : t.accent) : 'transparent',
              color: active ? (t.name === 'A' ? t.accentInk : t.accentText) : t.text }}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ---------- campos ----------
const toText = (v) => (v === null || v === undefined ? '' : String(v).replace('.', ','));

// Campo numérico que acepta coma o punto. Guarda el texto mientras escribes y avisa
// con el número (o null si está vacío).
export function NumInput({ value, onChange, placeholder, decimal = true, ariaLabel, id, style }) {
  const t = useTheme();
  const [text, setText] = useState(toText(value));
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setText(toText(value)); }, [value]);
  return (
    <input
      id={id}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={text}
      placeholder={placeholder === null || placeholder === undefined ? '' : toText(placeholder)}
      aria-label={ariaLabel}
      onFocus={() => { focused.current = true; }}
      onBlur={() => { focused.current = false; setText(toText(value)); }}
      onChange={(e) => {
        const v = e.target.value.replace(decimal ? /[^0-9.,]/g : /[^0-9]/g, '');
        setText(v);
        if (v === '') onChange(null);
        else {
          const n = parseNum(v);
          if (n !== null) onChange(n);
        }
      }}
      style={{ width: '100%', height: 44, borderRadius: 10, border: `1.5px solid ${t.border}`, background: t.bg,
        color: t.text, textAlign: 'center', fontSize: 16, fontWeight: 600, outline: 'none', padding: '0 6px', ...style }}
    />
  );
}

export function TextInput({ value, onChange, placeholder, id, ariaLabel, style, autoFocus }) {
  const t = useTheme();
  return (
    <input id={id} type="text" value={value} placeholder={placeholder} aria-label={ariaLabel} autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
      style={{ width: '100%', height: 44, borderRadius: 12, border: `1px solid ${t.border}`, background: t.bg,
        color: t.text, fontSize: 16, padding: '0 12px', outline: 'none', ...style }} />
  );
}

export function TextArea({ value, onChange, placeholder, id, rows = 3 }) {
  const t = useTheme();
  return (
    <textarea id={id} value={value} placeholder={placeholder} rows={rows} onChange={(e) => onChange(e.target.value)}
      style={{ width: '100%', borderRadius: 12, border: `1px solid ${t.border}`, background: t.bg, color: t.text,
        fontSize: 16, padding: '10px 12px', outline: 'none', resize: 'vertical', fontFamily: 'inherit' }} />
  );
}

export function DateInput({ value, onChange, id, max }) {
  const t = useTheme();
  return (
    <input id={id} type="date" value={value} max={max} onChange={(e) => e.target.value && onChange(e.target.value)}
      style={{ width: '100%', height: 44, borderRadius: 12, border: `1px solid ${t.border}`, background: t.bg,
        color: t.text, fontSize: 16, padding: '0 12px', outline: 'none', colorScheme: t.mode || 'dark' }} />
  );
}

// Control grande (modo "una serie cada vez"): el número arriba, editable, y debajo
// los botones de − y +, anchos para tocarlos sin mirar.
export function Stepper({ label, value, onChange, step = 1, min = 0, decimal = false, id }) {
  const t = useTheme();
  const round = (x) => Math.round(x * 100) / 100;
  const base = value ?? 0;
  const btn = {
    height: 52, borderRadius: 12, border: 'none', background: t.surface, color: t.text,
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  };
  const stepText = String(step).replace('.', ',');
  return (
    <div style={{ background: t.surfaceAlt, borderRadius: 14, padding: 8, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
      <label htmlFor={id} style={{ fontSize: 12, fontWeight: 600, color: t.muted, paddingLeft: 4 }}>{label}</label>
      <NumInput id={id} value={value} onChange={onChange} decimal={decimal}
        style={{ border: 'none', background: 'transparent', ...t.display, fontSize: 40 * t.displayScale, height: 52, padding: 0 }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
        <button type="button" aria-label={`Restar ${stepText} a ${label}`} style={btn}
          onClick={() => onChange(Math.max(min, round(base - step)))}><Minus size={24} aria-hidden="true" /></button>
        <button type="button" aria-label={`Sumar ${stepText} a ${label}`} style={btn}
          onClick={() => onChange(round(base + step))}><Plus size={24} aria-hidden="true" /></button>
      </div>
    </div>
  );
}

// ---------- hoja inferior (modal) ----------
let lockCount = 0;
let savedScrollY = 0;
function lockBody() {
  lockCount += 1;
  if (lockCount > 1) return;
  savedScrollY = window.scrollY;
  const b = document.body.style;
  b.position = 'fixed'; b.top = `-${savedScrollY}px`; b.left = '0'; b.right = '0'; b.width = '100%';
}
function unlockBody() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount > 0) return;
  const b = document.body.style;
  b.position = ''; b.top = ''; b.left = ''; b.right = ''; b.width = '';
  window.scrollTo(0, savedScrollY);
}

// La parte de la pantalla que se ve. En el iPhone el teclado no empuja lo que está fijo
// abajo: se pone encima y lo tapa. El "visual viewport" dice cuánto queda libre, y la
// hoja se coloca ahí, justo encima del teclado. null = sin datos (se usa la pantalla entera).
function useVisibleArea(active) {
  const [area, setArea] = useState(null);
  useEffect(() => {
    const v = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!active || !v) return undefined;
    const update = () => {
      const full = document.documentElement.clientHeight || window.innerHeight;
      setArea({ top: v.offsetTop, height: v.height, keyboard: full - v.height > 120 });
    };
    update();
    v.addEventListener('resize', update);
    v.addEventListener('scroll', update);
    return () => { v.removeEventListener('resize', update); v.removeEventListener('scroll', update); };
  }, [active]);
  return area;
}

export function Sheet({ open, onClose, title, children, footer, z = 50 }) {
  const t = useTheme();
  const area = useVisibleArea(open);
  const kb = !!(area && area.keyboard);
  useEffect(() => {
    if (!open) return undefined;
    lockBody();
    const onKey = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); unlockBody(); };
  }, [open]);
  if (!open) return null;
  // Al escribir en un campo que quedó abajo, se trae a la vista cuando el teclado ya subió.
  const onFocus = (e) => {
    const el = e.target;
    if (el && el.matches && el.matches('input, textarea, select')) setTimeout(() => el.scrollIntoView({ block: 'nearest' }), 320);
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={title}
      style={{ position: 'fixed', zIndex: z, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
        ...(area ? { left: 0, right: 0, top: area.top, height: area.height } : { inset: 0 }) }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: t.scrim }} />
      <div style={{ position: 'relative', background: t.surface, color: t.text, borderTop: `1px solid ${t.border}`,
        borderRadius: '22px 22px 0 0', maxHeight: kb ? 'calc(100% - 8px)' : '90%', display: 'flex', flexDirection: 'column',
        paddingBottom: kb ? 0 : 'env(safe-area-inset-bottom)', width: '100%', maxWidth: 640, margin: '0 auto' }}>
        <Row style={{ padding: '14px 8px 8px 16px' }}>
          <H2>{title}</H2>
          <IconBtn icon={X} label="Cerrar" onClick={onClose} />
        </Row>
        <div onFocus={onFocus}
          style={{ overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: '4px 16px 16px', display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
          {children}
        </div>
        {footer ? <div style={{ padding: '12px 16px', borderTop: `1px solid ${t.line}`, display: 'flex', gap: 8 }}>{footer}</div> : null}
      </div>
    </div>
  );
}

export function ConfirmSheet({ open, title, message, confirmLabel = 'Confirmar', danger, onConfirm, onClose, z = 70 }) {
  return (
    <Sheet open={open} onClose={onClose} title={title} z={z}
      footer={<>
        <Btn full onClick={onClose}>Cancelar</Btn>
        <Btn full variant={danger ? 'danger' : 'primary'} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Btn>
      </>}>
      <div style={{ fontSize: 15, lineHeight: 1.5 }}>{message}</div>
    </Sheet>
  );
}

// ---------- aviso flotante ----------
export function Toast({ message }) {
  const t = useTheme();
  if (!message) return null;
  return (
    <div role="status" aria-live="polite"
      style={{ position: 'fixed', left: 16, right: 16, bottom: 'calc(96px + env(safe-area-inset-bottom))', zIndex: 100,
        display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <div style={{ background: t.surfaceAlt, color: t.text, border: `1px solid ${t.border}`, borderRadius: 12,
        padding: '10px 14px', fontSize: 14, boxShadow: t.shadow, maxWidth: 420 }}>{message}</div>
    </div>
  );
}
