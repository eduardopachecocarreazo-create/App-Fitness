// Pestaña "Comida" (plan 4.6): lo que comiste un día, contra tu objetivo. Cuatro bloques
// (desayuno, almuerzo, cena, snacks), comidas guardadas, días tipo y copiar de ayer.

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Copy, CalendarDays, Bookmark, Target, UserRound } from 'lucide-react';
import { useTheme, fieldTheme } from '../ui/theme';
import { useApp, H1, H2, Btn, Card, Row, Muted, Sheet, Label, NumInput, IconBtn, Ring } from '../ui/kit';
import { AddFoodSheet, AmountSheet, NameSheet, ListRow, macroLine } from './food-sheets';
import { ProfileSheet } from './perfil';
import { fmtDateLong, fmtNum, todayISO, addDays, daysBetween } from '../lib/data';
import { listText } from '../lib/body';
import {
  SLOTS, dayEntries, dayTotals, dayTargets, isIncomplete, toggleIncomplete, copyDay, saveMealFromSlot,
  saveDayTemplate, applyTemplate, templateValues, amountText, setKcalTarget, dismissTarget,
} from '../lib/food';
import { targetProposal } from '../lib/progress';

function dayName(date, today) {
  const diff = daysBetween(date, today);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  return fmtDateLong(date);
}

// Barra de progreso. Pasarse se pinta en el color de aviso solo en las calorías.
function Bar({ value, target, warn }) {
  const t = useTheme();
  const pct = target ? Math.min(100, (value / target) * 100) : 0;
  const over = warn && target && value > target * 1.05;
  return (
    <div aria-hidden="true" style={{ height: 8, borderRadius: 4, background: t.surfaceAlt, overflow: 'hidden' }}>
      <div style={{ width: `${pct}%`, height: '100%', borderRadius: 4, background: over ? t.danger : t.mark }} />
    </div>
  );
}

function MacroRow({ label, value, target, strong }) {
  const t = useTheme();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <Row style={{ fontSize: 13 }}>
        <span style={{ fontWeight: strong ? 700 : 500 }}>{label}</span>
        <span style={{ color: t.muted }}>
          <b style={{ color: t.text }}>{fmtNum(value, 0)}</b>{target ? ` / ${fmtNum(target, 0)} g` : ' g'}
        </span>
      </Row>
      <Bar value={value} target={target} />
    </div>
  );
}

export default function Comida({ date: dateProp, setDate }) {
  const t = useTheme();
  const h = fieldTheme(t); // colores dentro del bloque de la cifra principal
  const { data, food, setFood, toast } = useApp();
  const today = todayISO();
  const date = dateProp && dateProp <= today ? dateProp : today;
  const go = (n) => { const d = addDays(date, n); setDate(d >= today ? null : d); };

  const [adding, setAdding] = useState(null);      // slot
  const [editing, setEditing] = useState(null);    // entry
  const [saveMeal, setSaveMeal] = useState(null);  // slot
  const [saveDay, setSaveDay] = useState(false);
  const [templates, setTemplates] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const totals = dayTotals(food, date);
  const tg = dayTargets(data, food);
  const entries = dayEntries(food, date);
  const yesterday = addDays(date, -1);
  const yesterdayCount = dayEntries(food, yesterday).length;
  const incomplete = isIncomplete(food, date);
  const left = tg.kcal ? tg.kcal - totals.kcal : null;
  const profileMissing = tg.stats.missing.filter((x) => x !== 'peso');

  return (
    <main style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Row>
          <H1>Comida</H1>
          <Btn variant="ghost" size="sm" icon={Target} onClick={() => setTargetOpen(true)}>Objetivo</Btn>
        </Row>
        <Row gap={4} style={{ marginLeft: -10 }}>
          <IconBtn icon={ChevronLeft} label="Día anterior" onClick={() => go(-1)} />
          <div style={{ flex: 1, textAlign: 'center', fontSize: 15, fontWeight: 600 }} aria-live="polite">{dayName(date, today)}</div>
          <IconBtn icon={ChevronRight} label="Día siguiente" onClick={() => go(1)} disabled={date >= today} />
        </Row>
      </header>

      {date === today ? <TargetProposalCard /> : null}

      <Card hero style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {tg.kcal && t.rings ? (
          // D: anillo grande con lo que queda y los tres macros al lado.
          <Row align="center" gap={16}>
            <Ring value={totals.kcal} target={tg.kcal} size={128} stroke={12} warn>
              <span style={{ fontSize: 12, color: h.muted }}>{left >= 0 ? 'Te quedan' : 'Te pasaste'}</span>
              <span style={{ ...t.display, fontSize: 30, lineHeight: 1.05 }}>{fmtNum(Math.abs(left), 0)}</span>
              <span style={{ fontSize: 12, color: h.muted }}>kcal</span>
            </Ring>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13, color: h.muted, lineHeight: 1.4 }}>
                Comido <b style={{ color: h.text }}>{fmtNum(totals.kcal, 0)}</b> · Objetivo <b style={{ color: h.text }}>{fmtNum(tg.kcal, 0)}</b>
              </div>
              <MacroRow label="Proteína" value={totals.protein} target={tg.protein} strong />
              <MacroRow label="Carbos" value={totals.carbs} target={tg.carbs} />
              <MacroRow label="Grasa" value={totals.fat} target={tg.fat} />
            </div>
          </Row>
        ) : tg.kcal ? (
          <>
            <Row align="flex-end">
              <div>
                <Muted>{left >= 0 ? 'Te quedan' : 'Te pasaste'}</Muted>
                <div style={{ ...t.display, fontSize: 36 * t.displayScale, lineHeight: 1.05, textShadow: t.glow }}>
                  {fmtNum(Math.abs(left), 0)} <span style={{ fontSize: 16 }}>kcal</span>
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 13, color: h.muted, lineHeight: 1.4 }}>
                Comido <b style={{ color: h.text }}>{fmtNum(totals.kcal, 0)}</b><br />
                Objetivo <b style={{ color: h.text }}>{fmtNum(tg.kcal, 0)}</b>
              </div>
            </Row>
            <Bar value={totals.kcal} target={tg.kcal} warn />
          </>
        ) : (
          <>
            <div style={{ ...t.display, fontSize: 32 * t.displayScale, lineHeight: 1.05 }}>
              {fmtNum(totals.kcal, 0)} <span style={{ fontSize: 16 }}>kcal</span>
            </div>
            <Muted style={{ lineHeight: 1.45 }}>
              {profileMissing.length
                ? `Para calcular cuánto comer falta en tu perfil: ${listText(profileMissing)}.${tg.stats.weight ? '' : ' Y apunta tu peso en Hoy.'}`
                : 'Apunta tu peso en Hoy y la app calculará cuánto comer.'}
            </Muted>
            {profileMissing.length ? <Btn variant="outline" size="sm" icon={UserRound} onClick={() => setProfileOpen(true)}>Completar perfil</Btn> : null}
          </>
        )}
        {tg.kcal && t.rings ? null : (
          <>
            <MacroRow label="Proteína" value={totals.protein} target={tg.protein} strong />
            <MacroRow label="Carbohidratos" value={totals.carbs} target={tg.carbs} />
            <MacroRow label="Grasa" value={totals.fat} target={tg.fat} />
          </>
        )}
        {tg.protein && totals.protein < tg.protein && entries.length ? (
          <Muted>Te faltan {fmtNum(tg.protein - totals.protein, 0)} g de proteína.</Muted>
        ) : null}
      </Card>

      {SLOTS.map(({ key, label }) => {
        const list = dayEntries(food, date, key);
        const sum = dayTotals(food, date, key);
        const prev = list.length ? 0 : dayEntries(food, yesterday, key).length;
        return (
          <Card key={key} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '12px 14px' }}>
            <Row style={{ marginBottom: 4 }}>
              <H2 style={{ fontSize: 18 }}>{label}</H2>
              <span style={{ fontSize: 13, color: t.muted }}>
                {list.length ? <><b style={{ color: t.text }}>{fmtNum(sum.kcal, 0)}</b> kcal · P {fmtNum(sum.protein, 0)} g</> : ''}
              </span>
            </Row>
            {list.map((e) => (
              <ListRow key={e.id} title={e.name} note={[amountText(food, e), `P ${fmtNum(e.protein, 1)} g`].filter(Boolean).join(' · ')}
                right={`${fmtNum(e.kcal, 0)}`} onClick={() => setEditing(e)} />
            ))}
            <Row gap={8} style={{ marginTop: 6 }}>
              <Btn variant="dashed" size="sm" icon={Plus} onClick={() => setAdding(key)} style={{ flex: 1 }}>Añadir</Btn>
              {list.length ? (
                <Btn variant="ghost" size="sm" icon={Bookmark} onClick={() => setSaveMeal(key)}>Guardar comida</Btn>
              ) : prev ? (
                <Btn variant="ghost" size="sm" icon={Copy} onClick={() => {
                  setFood((fd) => copyDay(fd, yesterday, date, key));
                  toast(`${label}: copiado del día anterior`);
                }}>Como el día anterior</Btn>
              ) : null}
            </Row>
          </Card>
        );
      })}

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 8 }}>
        <H2 style={{ fontSize: 18 }}>El día</H2>
        {yesterdayCount ? (
          <Btn full icon={Copy} onClick={() => {
            setFood((fd) => copyDay(fd, yesterday, date));
            toast(`Copiado del día anterior: ${yesterdayCount} ${yesterdayCount === 1 ? 'cosa' : 'cosas'}`);
          }}>Copiar el día anterior ({yesterdayCount})</Btn>
        ) : null}
        {food.dayTemplates.length ? <Btn full icon={CalendarDays} onClick={() => setTemplates(true)}>Aplicar un día tipo</Btn> : null}
        {entries.length ? <Btn variant="ghost" full icon={Bookmark} onClick={() => setSaveDay(true)}>Guardar como día tipo</Btn> : null}
        <button type="button" role="switch" aria-checked={incomplete} onClick={() => setFood((fd) => toggleIncomplete(fd, date))}
          style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 48, padding: '6px 0', background: 'transparent', border: 'none',
            borderTop: `1px solid ${t.line}`, color: t.text, textAlign: 'left', fontSize: 15 }}>
          <span aria-hidden="true" style={{ width: 44, height: 26, borderRadius: 13, flex: 'none', position: 'relative',
            background: incomplete ? t.accent : t.surfaceAlt, border: `1px solid ${t.border}` }}>
            <span style={{ position: 'absolute', top: 2, left: incomplete ? 20 : 2, width: 20, height: 20, borderRadius: 10, background: incomplete ? t.accentText : t.muted }} />
          </span>
          <span style={{ flex: 1 }}>
            No lo anoté todo
            <span style={{ display: 'block', fontSize: 12, color: t.muted, marginTop: 2 }}>Este día no se usará para calcular tu mantenimiento real.</span>
          </span>
        </button>
      </Card>

      <AddFoodSheet open={!!adding} date={date} slot={adding || 'snack'} onClose={() => setAdding(null)} />
      <AmountSheet open={!!editing} entry={editing} slot={editing ? editing.slot : 'snack'} onDone={{ date }} onClose={() => setEditing(null)} />
      <NameSheet open={!!saveMeal} title="Guardar comida" label="Nombre"
        initial={saveMeal ? `Mi ${SLOTS.find((s) => s.key === saveMeal).label.toLowerCase()}` : ''}
        onSave={(name) => { setFood((fd) => saveMealFromSlot(fd, date, saveMeal, name)); toast('Comida guardada: la tienes al tocar "Añadir"'); }}
        onClose={() => setSaveMeal(null)} />
      <NameSheet open={saveDay} title="Guardar día tipo" label="Nombre" initial="Mi día normal"
        onSave={(name) => { setFood((fd) => saveDayTemplate(fd, date, name)); toast('Día tipo guardado'); }}
        onClose={() => setSaveDay(false)} />
      <Sheet open={templates} onClose={() => setTemplates(false)} title="Aplicar un día tipo">
        <Muted style={{ lineHeight: 1.45 }}>Se añade todo a {dayName(date, today).toLowerCase()}. Luego puedes cambiar o quitar lo que no comiste.</Muted>
        <div>
          {food.dayTemplates.map((d) => (
            <ListRow key={d.id} title={d.name} note={macroLine(templateValues(food, d))}
              onClick={() => { setFood((fd) => applyTemplate(fd, d, date)); toast(`${d.name}: aplicado`); setTemplates(false); }} />
          ))}
        </div>
      </Sheet>
      <TargetSheet open={targetOpen} onClose={() => setTargetOpen(false)} />
      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
    </main>
  );
}

// Objetivo de calorías: el calculado con tu perfil o uno a mano.
export function TargetSheet({ open, onClose }) {
  const t = useTheme();
  const { data, food, setFood, toast } = useApp();
  const [kcal, setKcal] = useState(null);
  React.useEffect(() => { if (open) setKcal(food.settings.kcalTarget); }, [open]);
  if (!open) return null;
  const tg = dayTargets(data, food);
  const calc = tg.stats.kcal;
  return (
    <Sheet open onClose={onClose} title="Tu objetivo"
      footer={<Btn full variant="primary" onClick={() => {
        setFood((fd) => setKcalTarget(fd, kcal));
        toast(kcal == null ? 'Usando las calorías de tu perfil' : 'Objetivo guardado');
        onClose();
      }}>Guardar</Btn>}>
      <div style={{ background: t.surfaceAlt, borderRadius: 12, padding: '10px 12px', fontSize: 14, lineHeight: 1.5 }}>
        {calc ? (
          <>
            Según tu perfil: <b>{fmtNum(calc, 0)} kcal</b> (mantenimiento estimado {fmtNum(tg.stats.maintenance, 0)} kcal).
            <br />Proteína {fmtNum(tg.stats.protein, 0)} g al día.
          </>
        ) : 'Completa tu perfil y apunta tu peso para que la app te proponga las calorías.'}
      </div>
      <div>
        <Label htmlFor="kcal-target">Calorías al día (déjalo vacío para usar las del perfil)</Label>
        <NumInput id="kcal-target" decimal={false} value={kcal} onChange={setKcal} placeholder={calc ? String(calc) : 'kcal'} />
      </div>
      {kcal != null && calc ? (
        <Btn variant="ghost" size="sm" onClick={() => setKcal(null)} style={{ alignSelf: 'flex-start' }}>Volver a las de tu perfil</Btn>
      ) : null}
      <Muted style={{ lineHeight: 1.45 }}>
        La proteína sale de tu peso; la grasa, al menos 0,8 g por kilo; los carbohidratos, el resto. Con unas semanas de
        datos, Progreso te dirá si conviene ajustar las calorías según tu peso real.
      </Muted>
    </Sheet>
  );
}

// Propuesta de calorías con el mantenimiento real (plan 5.8). Nunca se aplica sola.
export function TargetProposalCard() {
  const t = useTheme();
  const { data, food, setFood, toast } = useApp();
  const today = todayISO();
  const p = targetProposal(data, food, today);
  if (!p) return null;
  const { rm } = p;
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 10, borderColor: `${t.accentInk}99` }}>
      <Row justify="flex-start" gap={10}>
        <Target size={20} color={t.accentInk} aria-hidden="true" />
        <H2 style={{ fontSize: 18 }}>Ajusta tus calorías</H2>
      </Row>
      <div style={{ fontSize: 14, lineHeight: 1.5 }}>
        Con {rm.days} días completos y {rm.weighIns} pesajes, tu mantenimiento real está en unas <b>{fmtNum(p.maintenance, 0)} kcal</b>
        {' '}(comes {fmtNum(rm.avgKcal, 0)} de media y tu peso {rm.perWeek < 0 ? 'baja' : 'sube'} {fmtNum(Math.abs(rm.perWeek), 2)} kg por semana).
        {' '}Para tu objetivo ({p.adj > 0 ? '+' : ''}{p.adj} %) toca:
      </div>
      <div style={{ ...t.display, fontSize: 30 * t.displayScale, lineHeight: 1.1 }}>
        {fmtNum(p.proposed, 0)} kcal
        {p.current ? <span style={{ fontFamily: t.fontBody, fontSize: 14, fontWeight: 500, color: t.muted }}> · ahora {fmtNum(p.current, 0)}</span> : null}
      </div>
      <Row gap={8}>
        <Btn full onClick={() => { setFood((fd) => dismissTarget(fd, p.proposed, today)); toast('Vale. Lo volverás a ver dentro de una semana.'); }}>Ahora no</Btn>
        <Btn full variant="primary" onClick={() => { setFood((fd) => setKcalTarget(fd, p.proposed, today)); toast(`Objetivo nuevo: ${fmtNum(p.proposed, 0)} kcal`); }}>Aceptar</Btn>
      </Row>
    </Card>
  );
}
