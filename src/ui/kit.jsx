// Piezas de interfaz reutilizables: botones, tarjetas, hojas inferiores, campos numéricos…

import React, { useContext, useEffect, useRef, useState } from 'react';
import { X, Minus, Plus } from 'lucide-react';
import { useTheme } from './theme';
import { parseNum } from '../lib/data';

// ---------- contexto global de la app ----------
export const AppContext = React.createContext(null);
export const useApp = () => useContext(AppContext);

// ---------- texto ----------
export function H1({ children, style }) {
  const t = useTheme();
  return <h1 style={{ margin: 0, fontFamily: t.fontDisplay, fontSize: 30, lineHeight: 1.1, fontWeight: 600, ...style }}>{children}</h1>;
}
export function H2({ children, style }) {
  const t = useTheme();
  return <h2 style={{ margin: 0, fontFamily: t.fontDisplay, fontSize: 20, lineHeight: 1.2, fontWeight: 600, ...style }}>{children}</h2>;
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
    outline: { background: 'transparent', color: t.accent, border: `1px solid ${t.accent}`, fontWeight: 600 },
    ghost: { background: 'transparent', color: t.muted, border: 'none', fontWeight: 600 },
    danger: { background: 'transparent', color: t.danger, border: `1px solid ${t.danger}66`, fontWeight: 600 },
    dashed: { background: 'transparent', color: t.text, border: `1.5px dashed ${t.border}`, fontWeight: 600 },
  };
  return (
    <button
      type="button"
      disabled={disabled}
      style={{
        height: h, minHeight: h, padding: '0 16px', borderRadius: 12, fontSize: size === 'sm' ? 13 : 14,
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
export function Card({ children, style, onClick, as }) {
  const t = useTheme();
  const base = { background: t.surface, border: `1px solid ${t.border}`, borderRadius: t.radius, padding: 16, color: t.text };
  if (onClick || as === 'button') {
    return (
      <button type="button" onClick={onClick}
        style={{ ...base, display: 'block', width: '100%', textAlign: 'left', font: 'inherit', ...style }}>
        {children}
      </button>
    );
  }
  return <section style={{ ...base, ...style }}>{children}</section>;
}

export function Row({ children, style, gap = 12, align = 'center', justify = 'space-between' }) {
  return <div style={{ display: 'flex', alignItems: align, justifyContent: justify, gap, ...style }}>{children}</div>;
}

// ---------- selección ----------
export function Segmented({ options, value, onChange, label }) {
  const t = useTheme();
  return (
    <div role="radiogroup" aria-label={label}
      style={{ display: 'grid', gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`, gap: 4, padding: 4,
        background: t.surface, border: `1px solid ${t.border}`, borderRadius: 14 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(o.value)}
            style={{ minHeight: 40, padding: '6px 8px', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600,
              background: active ? t.surfaceAlt : 'transparent', color: active ? t.accent : t.muted }}>
            {o.label}
          </button>
        );
      })}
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
              border: `1px solid ${active ? t.accent : t.border}`, background: active ? t.surfaceAlt : 'transparent',
              color: active ? t.accent : t.text }}>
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
        color: t.text, fontSize: 16, padding: '0 12px', outline: 'none', colorScheme: 'dark' }} />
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
        style={{ border: 'none', background: 'transparent', fontFamily: t.fontDisplay, fontSize: 40, height: 52, padding: 0 }} />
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

export function Sheet({ open, onClose, title, children, footer, z = 50 }) {
  const t = useTheme();
  useEffect(() => {
    if (!open) return undefined;
    lockBody();
    const onKey = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); unlockBody(); };
  }, [open]);
  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={title}
      style={{ position: 'fixed', inset: 0, zIndex: z, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)' }} />
      <div style={{ position: 'relative', background: t.surface, color: t.text, borderTop: `1px solid ${t.border}`,
        borderRadius: '22px 22px 0 0', maxHeight: '90vh', display: 'flex', flexDirection: 'column',
        paddingBottom: 'env(safe-area-inset-bottom)', width: '100%', maxWidth: 640, margin: '0 auto' }}>
        <Row style={{ padding: '14px 8px 8px 16px' }}>
          <H2>{title}</H2>
          <IconBtn icon={X} label="Cerrar" onClick={onClose} />
        </Row>
        <div style={{ overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: '4px 16px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {children}
        </div>
        {footer ? <div style={{ padding: '12px 16px', borderTop: `1px solid ${t.border}`, display: 'flex', gap: 8 }}>{footer}</div> : null}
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
        padding: '10px 14px', fontSize: 14, boxShadow: '0 8px 24px rgba(0,0,0,0.45)', maxWidth: 420 }}>{message}</div>
    </div>
  );
}
