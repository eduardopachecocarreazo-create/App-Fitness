// Perfil, números del cuerpo y turno de rutinas (plan 4.0, 4.5, 5.6, 5.7 y 5.12).

import React, { useEffect, useState } from 'react';
import { ArrowUp, ArrowDown, X } from 'lucide-react';
import { useTheme } from '../ui/theme';
import { useApp, Sheet, Btn, IconBtn, NumInput, DateInput, Segmented, Chips, Label, Muted, Row } from '../ui/kit';
import { DEFAULT_PROFILE, todayISO, fmtNum, plural } from '../lib/data';
import { SEXES, GOALS, GOAL_ADJUST, DAILY, bodyStats, listText } from '../lib/body';
import { cycleRoutines, createDefaultPlan, DEFAULT_PLAN } from '../lib/workout';

const opts = (o) => Object.entries(o).map(([value, label]) => ({ value, label }));
const pct = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x)} %`;

// Campos del perfil en tres bloques, para la bienvenida (un bloque por paso) y Ajustes.
export function ProfileFields({ value, onChange, part }) {
  const set = (patch) => onChange({ ...value, ...patch });
  if (part === 'you') {
    return (
      <>
        <div>
          <Label>Sexo</Label>
          <Segmented label="Sexo" value={value.sex} onChange={(v) => set({ sex: v })} options={SEXES} />
          <Muted style={{ marginTop: 6 }}>Cambia las fórmulas de calorías y de % de grasa.</Muted>
        </div>
        <div>
          <Label htmlFor="pf-birth">Fecha de nacimiento</Label>
          <DateInput id="pf-birth" value={value.birthDate || ''} max={todayISO()} onChange={(v) => set({ birthDate: v })} />
        </div>
        <div>
          <Label htmlFor="pf-height">Estatura (cm)</Label>
          <NumInput id="pf-height" value={value.heightCm} onChange={(v) => set({ heightCm: v })} placeholder="175"
            style={{ textAlign: 'left', padding: '0 12px' }} />
        </div>
      </>
    );
  }
  if (part === 'goal') {
    return (
      <>
        <div>
          <Label>Objetivo</Label>
          <Chips label="Objetivo" value={value.goal} options={opts(GOALS)}
            onChange={(v) => set({ goal: v, kcalAdjust: GOAL_ADJUST[v] })} />
          {value.goal === 'recomp' ? (
            <Muted style={{ marginTop: 6, lineHeight: 1.45 }}>Perder grasa y ganar músculo a la vez: el peso casi no cambia, pero baja la cintura y sube la fuerza.</Muted>
          ) : null}
        </div>
        <div>
          <Label>Entrenos por semana</Label>
          <Chips label="Entrenos por semana" value={value.sessionsPerWeek} onChange={(v) => set({ sessionsPerWeek: v })}
            options={[2, 3, 4, 5, 6].map((x) => ({ value: x, label: String(x) }))} />
          <Muted style={{ marginTop: 6 }}>Si unas semanas haces 4 y otras 5, pon 4: el 5.º día cuenta como extra.</Muted>
        </div>
        <div>
          <Label>Fuera del entreno, tu día es…</Label>
          <Chips label="Actividad fuera del entreno" value={value.daily} onChange={(v) => set({ daily: v })} options={opts(DAILY)} />
        </div>
      </>
    );
  }
  return (
    <>
      <div>
        <Label>Calorías respecto a tu mantenimiento</Label>
        <Chips label="Ajuste de calorías" value={value.kcalAdjust} onChange={(v) => set({ kcalAdjust: v })}
          options={[-20, -15, -10, -5, 0, 5, 10].map((x) => ({ value: x, label: pct(x) }))} />
        <Muted style={{ marginTop: 6 }}>En recomposición, −10 %: un déficit pequeño que no frena el músculo.</Muted>
      </div>
      <div>
        <Label>Proteína por kg de peso</Label>
        <Chips label="Proteína por kg" value={value.proteinPerKg} onChange={(v) => set({ proteinPerKg: v })}
          options={[1.6, 1.8, 2, 2.2].map((x) => ({ value: x, label: `${fmtNum(x)} g` }))} />
      </div>
      <div>
        <Label htmlFor="pf-start">Día 0 (tu punto de partida)</Label>
        <DateInput id="pf-start" value={value.startDate || todayISO()} max={todayISO()} onChange={(v) => set({ startDate: v })} />
      </div>
    </>
  );
}

// Una cifra con su etiqueta y una nota debajo.
function Tile({ label, value, note }) {
  const t = useTheme();
  return (
    <div style={{ background: t.surfaceAlt, borderRadius: 12, padding: '10px 12px', minWidth: 0 }}>
      <div style={{ fontSize: 12, color: t.muted }}>{label}</div>
      <div style={{ fontFamily: t.fontDisplay, fontSize: 22, fontWeight: 600, lineHeight: 1.2 }}>{value ?? '—'}</div>
      {note ? <div style={{ fontSize: 12, color: t.muted, marginTop: 2 }}>{note}</div> : null}
    </div>
  );
}

// Los números del cuerpo y los objetivos de comida, con lo que falta para calcularlos.
export function BodyNumbers({ stats }) {
  const s = stats;
  const kcal = (v) => (v == null ? null : `${fmtNum(v, 0)} kcal`);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        <Tile label="Peso medio" value={s.weight ? `${fmtNum(s.weight.kg)} kg` : null}
          note={s.weight ? `${plural(s.weight.n, 'pesaje', 'pesajes')} en 7 días` : 'Apunta tu peso'} />
        <Tile label="Edad" value={s.age != null ? `${s.age} años` : null} />
        <Tile label="Cintura / estatura" value={s.whtr != null ? fmtNum(s.whtr, 2) : null}
          note={s.whtr == null ? 'Falta cintura o estatura' : s.whtr < 0.5 ? 'Saludable (menos de 0,5)' : 'Objetivo: menos de 0,5'} />
        <Tile label="% de grasa" value={s.bf != null ? `≈ ${fmtNum(Math.round(s.bf), 0)} %` : null}
          note={s.bf != null ? 'Estimado, ±3 puntos' : s.missingForFat.length ? `Falta: ${listText(s.missingForFat)}` : 'Falta sexo o estatura'} />
        <Tile label="Grasa" value={s.fatKg != null ? `${fmtNum(s.fatKg)} kg` : null} />
        <Tile label="Magro (músculo, huesos, agua)" value={s.leanKg != null ? `${fmtNum(s.leanKg)} kg` : null} />
        <Tile label="Mantenimiento" value={kcal(s.maintenance)} note="Estimado: la app lo afinará" />
        <Tile label="Calorías objetivo" value={kcal(s.kcal)}
          note={s.profile.kcalAdjust != null && s.kcal != null ? `${pct(s.profile.kcalAdjust)} sobre el mantenimiento` : null} />
        <Tile label="Proteína" value={s.protein != null ? `${s.protein} g` : null} note="Al día" />
        <Tile label="Grasa / carbohidratos" value={s.fat != null ? `${s.fat} g / ${s.carbs} g` : null} note="Al día" />
      </div>
      {s.missing.length ? <Muted style={{ lineHeight: 1.45 }}>Para calcular tus calorías falta: {listText(s.missing)}.</Muted> : null}
    </div>
  );
}

// ---------- perfil (Ajustes) ----------
export function ProfileSheet({ open, onClose }) {
  const { data, setData, toast } = useApp();
  const [p, setP] = useState(DEFAULT_PROFILE);
  useEffect(() => {
    if (open) setP({ ...DEFAULT_PROFILE, startDate: todayISO(), ...(data.profile || {}) });
  }, [open]);
  const save = () => {
    if (p.heightCm != null && (p.heightCm < 100 || p.heightCm > 250)) { toast('Escribe la estatura en cm, por ejemplo 175'); return; }
    setData((d) => ({ ...d, profile: p }));
    toast('Perfil guardado');
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Tu perfil" footer={<Btn full variant="primary" onClick={save}>Guardar</Btn>}>
      <ProfileFields part="you" value={p} onChange={setP} />
      <ProfileFields part="goal" value={p} onChange={setP} />
      <ProfileFields part="targets" value={p} onChange={setP} />
      <Label>Tus números con estos datos</Label>
      <BodyNumbers stats={bodyStats(data, todayISO(), p)} />
    </Sheet>
  );
}

// ---------- plan base Torso / Pierna ----------
export function PlanPreview() {
  const t = useTheme();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {DEFAULT_PLAN.map((p, i) => (
        <Row key={p.name} style={{ fontSize: 14, borderTop: i ? `1px solid ${t.surfaceAlt}` : 'none', paddingTop: i ? 6 : 0 }}>
          <span>{p.name}</span>
          <span style={{ color: t.muted, fontSize: 13 }}>{plural(p.items.length, 'ejercicio', 'ejercicios')} · {plural(p.items.reduce((a, it) => a + it[1], 0), 'serie', 'series')}</span>
        </Row>
      ))}
    </div>
  );
}

export function usePlanCreator() {
  const { setData, toast } = useApp();
  return () => {
    setData((d) => createDefaultPlan(d));
    toast('Plan creado: Torso A, Pierna A, Torso B, Pierna B y Extra');
  };
}

// ---------- turno de rutinas ----------
export function CycleSheet({ open, onClose }) {
  const t = useTheme();
  const { data, setData } = useApp();
  const createPlan = usePlanCreator();
  const ids = cycleRoutines(data).map((r) => r.id);
  const setSettings = (patch) => setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  const move = (i, dir) => {
    const to = i + dir;
    if (to < 0 || to >= ids.length) return;
    const c = [...ids];
    [c[i], c[to]] = [c[to], c[i]];
    setSettings({ cycle: c });
  };
  const extra = data.settings.extraRoutineId;
  const addable = data.routines.filter((r) => !ids.includes(r.id) && r.id !== extra);
  const nameOf = (id) => (data.routines.find((r) => r.id === id) || {}).name;
  return (
    <Sheet open={open} onClose={onClose} title="Turno de rutinas" footer={<Btn full variant="primary" onClick={onClose}>Listo</Btn>}>
      <Muted style={{ lineHeight: 1.45 }}>
        "Hoy toca" sigue este orden: después de la última que hiciste, la siguiente. Si un día no entrenas, no se descuadra nada.
      </Muted>
      {!data.routines.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <PlanPreview />
          <Btn variant="primary" full onClick={createPlan}>Crear plan Torso / Pierna</Btn>
        </div>
      ) : null}
      {ids.map((id, i) => (
        <Row key={id} gap={4} style={{ background: t.surfaceAlt, borderRadius: 12, padding: '4px 4px 4px 12px' }}>
          <span style={{ flex: 1, fontSize: 15 }}><b style={{ color: t.accent }}>{i + 1}.</b> {nameOf(id)}</span>
          <IconBtn icon={ArrowUp} label="Subir" onClick={() => move(i, -1)} disabled={i === 0} />
          <IconBtn icon={ArrowDown} label="Bajar" onClick={() => move(i, 1)} disabled={i === ids.length - 1} />
          <IconBtn icon={X} label={`Quitar ${nameOf(id)} del turno`} onClick={() => setSettings({ cycle: ids.filter((x) => x !== id) })} />
        </Row>
      ))}
      {data.routines.length && !ids.length ? <Muted>No hay rutinas en el turno. Añade las que quieras alternar.</Muted> : null}
      {addable.length ? (
        <div>
          <Label>Añadir al turno</Label>
          <Chips label="Añadir al turno" value={null} options={addable.map((r) => ({ value: r.id, label: `+ ${r.name}` }))}
            onChange={(id) => setSettings({ cycle: [...ids, id] })} />
        </div>
      ) : null}
      {data.routines.length ? (
        <div>
          <Label>Rutina extra (el 5.º día)</Label>
          <Chips label="Rutina extra" value={extra && !ids.includes(extra) ? extra : null}
            onChange={(v) => setSettings({ extraRoutineId: v })}
            options={[{ value: null, label: 'Ninguna' }, ...data.routines.filter((r) => !ids.includes(r.id)).map((r) => ({ value: r.id, label: r.name }))]} />
          <Muted style={{ marginTop: 6 }}>Se sugiere solo cuando ya cumpliste tus entrenos de la semana.</Muted>
        </div>
      ) : null}
    </Sheet>
  );
}
