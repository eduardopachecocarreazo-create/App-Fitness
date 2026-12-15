// Pestaña "Ajustes": perfil, modo de registro, descanso, máquina, estilo, ejercicios,
// rutinas y datos. Plan, sección 4.5.

import React, { useRef, useState } from 'react';
import { ChevronRight, Plus, Download, Upload, RefreshCw, Check, Activity } from 'lucide-react';
import { useTheme, makeTheme, contrast, STYLES, accentOptions } from '../ui/theme';
import { useApp, H1, H2, Btn, Card, Row, Muted, Label, Segmented, Chips, ConfirmSheet } from '../ui/kit';
import { ExercisesSheet, RoutineEditorSheet } from './sheets';
import { ProfileSheet, CycleSheet, BodyNumbers, usePlanCreator } from './perfil';
import { fmtDateLong, fmtSec, fmtNum, todayISO, plural, ageOn } from '../lib/data';
import { updateStack, plateKg, cycleRoutines, activeSession, strengthTests } from '../lib/workout';
import { bodyStats, GOALS, SEXES } from '../lib/body';
import { exportFullBackup, readFullBackupFile, exportSetsCSV, exportBodyweightCSV, exportMeasurementsCSV, exportFoodCSV } from '../lib/backup';
import { FoodsSheet } from './food-sheets';
import { TargetSheet } from './Comida';
import { dayTargets } from '../lib/food';

const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

// "Hombre · 32 años · 175 cm · Recomposición · 4 entrenos por semana"
function profileSummary(p) {
  if (!p) return 'Aún no has completado tu perfil.';
  const parts = [];
  if (p.sex) parts.push(SEXES.find((x) => x.value === p.sex).label);
  const age = ageOn(p.birthDate);
  if (age != null) parts.push(`${age} años`);
  if (p.heightCm) parts.push(`${fmtNum(p.heightCm)} cm`);
  parts.push(GOALS[p.goal] || GOALS.recomp);
  parts.push(`${p.sessionsPerWeek} entrenos por semana`);
  return parts.join(' · ');
}

const rowStyle = (t, border) => ({
  minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, background: 'transparent', border: 'none',
  borderTop: border ? `1px solid ${t.line}` : 'none', color: t.text, fontSize: 15, padding: '8px 0', textAlign: 'left',
});

function targetText(data, food) {
  const tg = dayTargets(data, food);
  if (!tg.kcal) return 'falta tu perfil o tu peso';
  return `${fmtNum(tg.kcal, 0)} kcal${tg.manual ? ' (a mano)' : ''}${tg.protein ? ` · ${fmtNum(tg.protein, 0)} g de proteína` : ''}`;
}

function storageText(data, food) {
  const kb = (JSON.stringify(data).length + JSON.stringify(food).length) / 1024;
  return kb < 1024 ? `${fmtNum(kb, 0)} KB` : `${fmtNum(kb / 1024, 1)} MB`;
}

const STYLE_NOTES = {
  D: 'Negro y neón, con degradados y anillos de progreso. El de entrenar.',
  A: 'Oscuro y dorado, con títulos de libro. El de Mis Finanzas.',
  B: 'Blanco, letra geométrica y un bloque de color para la cifra principal.',
  C: 'Póster de gym: títulos en mayúsculas, bordes gruesos y colores fuertes.',
};

// Muestra de un estilo: su fondo, su bloque de color y "Aa" con su letra, en el modo actual.
function StyleTile({ styleKey, settings, mode, active, onPick }) {
  const t = useTheme();
  const pt = makeTheme({ ...settings, style: styleKey, mode });
  const block = pt.field
    ? { background: pt.fieldBg, color: pt.fieldText, border: styleKey === 'C' ? `2px solid ${pt.border}` : 'none' }
    : { background: pt.surface, color: pt.accentInk, border: `1px solid ${pt.border}` };
  return (
    <button type="button" role="radio" aria-checked={active} aria-label={STYLES[styleKey].label} onClick={onPick}
      style={{ flex: 1, minWidth: 0, minHeight: 104, padding: 8, borderRadius: 14, background: pt.bg, color: pt.text, textAlign: 'left',
        border: active ? `2px solid ${t.text}` : `2px solid ${t.surface}`, boxShadow: `0 0 0 1px ${t.border}`,
        display: 'flex', flexDirection: 'column', gap: 6, position: 'relative' }}>
      <span aria-hidden="true" style={{ ...block, borderRadius: Math.min(pt.radius, 10), height: 52, display: 'flex', alignItems: 'center', justifyContent: 'center',
        ...pt.display, fontSize: 24 * pt.displayScale, lineHeight: 1 }}>Aa</span>
      <span style={{ fontSize: 12, lineHeight: 1.25, fontWeight: 600 }}>{styleKey} · {STYLES[styleKey].short}</span>
      {active ? (
        <span aria-hidden="true" style={{ position: 'absolute', top: 4, right: 4, width: 20, height: 20, borderRadius: 10, background: t.text, color: t.bg,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Check size={13} /></span>
      ) : null}
    </button>
  );
}

function importText({ data, food }) {
  const days = food ? new Set(food.log.map((e) => e.date)).size : 0;
  const parts = [
    `${data.sessions.filter((x) => x.endedAt != null).length} entrenos`,
    `${data.bodyweight.length} registros de peso`,
    `${data.measurements.length} de medidas`,
  ];
  const what = food ? `${parts.join(', ')} y ${days} días de comida` : `${parts.join(', ')} (sin comida: la tuya se conserva)`;
  return `La copia tiene ${what}. Reemplazará los datos actuales de la app.`;
}

export default function Ajustes({ onStartTest, onRepeatOnboarding }) {
  const t = useTheme();
  const { data, setData, food, setFood, toast } = useApp();
  const s = data.settings;
  const [foodsOpen, setFoodsOpen] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const setSetting = (patch) => setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  const style = STYLES[s.style] ? s.style : 'A';
  const accentKey = STYLES[style].accentKey;
  const currentAccent = s[accentKey] || STYLES[style].defaultAccent;
  const [profileOpen, setProfileOpen] = useState(false);
  const [cycleOpen, setCycleOpen] = useState(false);
  const createPlan = usePlanCreator();
  const active = activeSession(data);
  const lastTest = strengthTests(data)[0];
  const cycle = cycleRoutines(data);
  const [exOpen, setExOpen] = useState(false);
  const [routine, setRoutine] = useState(undefined); // undefined = cerrado, null = nueva
  const [imported, setImported] = useState(null);
  // Estado del botón de actualizar: busy = trabajando; msg = qué decirle al usuario;
  // latest = ya tiene la última (se ofrece reinstalar igualmente).
  const [upd, setUpd] = useState({ busy: false, msg: '', latest: false });
  const fileRef = useRef(null);

  const doBackup = () => {
    exportFullBackup(data, food);
    setSetting({ lastBackupDate: todayISO() });
    toast('Copia descargada. Guárdala en Archivos o iCloud Drive.');
  };
  const onFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      setImported(await readFullBackupFile(file));
    } catch (err) {
      toast(err.message || 'No se pudo leer la copia');
    }
  };
  const csv = (fn, what, src = data) => {
    const n = fn(src);
    toast(n ? `${what}: ${n} filas exportadas` : `${what}: no hay datos todavía`);
  };

  // Reinstala la versión publicada: igual que en Mis Finanzas, pero tocando SOLO las
  // cachés y el service worker de esta app. Los datos no se tocan.
  const forceUpdate = async (label = 'Actualizando…') => {
    setUpd({ busy: true, msg: label, latest: false });
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith('app-fitness-')).map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const myScope = new URL('./', window.location.href).href;
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.filter((r) => r.scope === myScope).map((r) => r.unregister()));
      }
      await Promise.all(['./', './index.html', './bundle.js', './sw.js', './manifest.json']
        .map((u) => fetch(u, { cache: 'reload' }).catch(() => {})));
    } catch (e) { /* sin conexión: se recarga igual */ }
    setTimeout(() => window.location.reload(), 400);
  };

  // Mira qué versión está publicada (la línea CACHE_NAME de sw.js) y solo actualiza
  // si es distinta de la que estás usando.
  const checkUpdate = async () => {
    setUpd({ busy: true, msg: 'Buscando versión nueva…', latest: false });
    let remote = null;
    try {
      const res = await fetch(`./sw.js?comprobar=${Date.now()}`, { cache: 'no-store' });
      const m = res.ok ? (await res.text()).match(/CACHE_NAME = 'app-fitness-([^']+)'/) : null;
      remote = m ? m[1] : null;
    } catch (e) { /* sin conexión */ }
    if (!remote) {
      setUpd({ busy: false, msg: 'No se pudo comprobar. Revisa que tengas internet.', latest: false });
    } else if (remote === APP_VERSION) {
      setUpd({ busy: false, msg: 'Ya tienes la última versión.', latest: true });
    } else {
      forceUpdate(`Instalando la versión ${remote}…`);
    }
  };

  return (
    <main style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <H1>Ajustes</H1>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Row>
          <H2>Tu perfil</H2>
          <Btn variant="outline" size="sm" onClick={() => setProfileOpen(true)}>Editar</Btn>
        </Row>
        <div style={{ fontSize: 15, lineHeight: 1.45 }}>{profileSummary(data.profile)}</div>
        {data.profile && data.profile.startDate ? <Muted>Día 0: {fmtDateLong(data.profile.startDate)}</Muted> : null}
        <BodyNumbers stats={bodyStats(data)} />
        <div style={{ borderTop: `1px solid ${t.line}`, paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Btn full icon={Activity} onClick={onStartTest} disabled={!!active || !onStartTest}>Hacer la prueba de fuerza</Btn>
          <Muted style={{ textAlign: 'center' }}>
            {active ? 'Termina antes el entreno en curso.' : lastTest ? `Última: ${fmtDateLong(lastTest.date)}. Repítela cada 4 a 8 semanas.` : 'Aún no la has hecho: es parte de tu punto de partida.'}
          </Muted>
          {onRepeatOnboarding ? <Btn variant="ghost" size="sm" onClick={onRepeatOnboarding} style={{ alignSelf: 'center' }}>Repetir la bienvenida</Btn> : null}
        </div>
      </Card>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <H2>Entreno</H2>
        <div>
          <Label>Modo de registro</Label>
          <Segmented label="Modo de registro" value={s.logMode} onChange={(v) => setSetting({ logMode: v })}
            options={[{ value: 'list', label: 'Lista de series' }, { value: 'single', label: 'Una serie cada vez' }]} />
          <Muted style={{ marginTop: 8, lineHeight: 1.45 }}>
            {s.logMode === 'list'
              ? 'Ves todas las series del ejercicio en una tabla y marcas cada una con ✓.'
              : 'Ves solo la serie actual, en grande, con botones de − y +. Cómodo con las manos cansadas.'}
          </Muted>
        </div>
        <div>
          <Label>Descanso entre series</Label>
          <Chips label="Descanso entre series" value={s.restSec} onChange={(v) => setSetting({ restSec: v })}
            options={[45, 60, 90, 120, 150, 180].map((x) => ({ value: x, label: fmtSec(x) }))} />
        </div>
        <div>
          <Label>Con mancuernas, el peso sube y baja de</Label>
          <Chips label="Paso de kg" value={s.weightStepKg} onChange={(v) => setSetting({ weightStepKg: v })}
            options={[1, 2, 2.5, 5].map((x) => ({ value: x, label: `${String(x).replace('.', ',')} kg` }))} />
        </div>
        <div>
          <Label>Máquina: peso de cada placa</Label>
          <Chips label="Peso de cada placa" value={s.stack.plateLb} onChange={(v) => setData((d) => updateStack(d, { plateLb: v }))}
            options={[5, 10, 15, 20].map((x) => ({ value: x, label: `${x} lb` }))} />
          <Muted style={{ marginTop: 6 }}>Cada placa son {fmtNum(plateKg(s), 2)} kg. La placa de arriba (contrapeso) no se cuenta.</Muted>
        </div>
        <div>
          <Label>Máquina: número de placas</Label>
          <Chips label="Número de placas" value={s.stack.plates} onChange={(v) => setData((d) => updateStack(d, { plates: v }))}
            options={[8, 10, 12, 14, 16, 20].map((x) => ({ value: x, label: String(x) }))} />
        </div>
      </Card>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <H2 style={{ marginBottom: 6 }}>Comida</H2>
        <button type="button" onClick={() => setTargetOpen(true)} style={rowStyle(t, false)}>
          <span>Objetivo <span style={{ color: t.muted }}>· {targetText(data, food)}</span></span>
          <ChevronRight size={18} color={t.muted} aria-hidden="true" style={{ flex: 'none' }} />
        </button>
        <button type="button" onClick={() => setFoodsOpen(true)} style={rowStyle(t, true)}>
          <span>Alimentos, recetas y comidas <span style={{ color: t.muted }}>({food.foods.filter((f) => !f.archived).length})</span></span>
          <ChevronRight size={18} color={t.muted} aria-hidden="true" style={{ flex: 'none' }} />
        </button>
        <Muted style={{ lineHeight: 1.45, marginTop: 4 }}>
          Los alimentos precargados traen valores aproximados de tablas de composición. Si la etiqueta del empaque dice otra cosa, corrígelo con esos datos.
        </Muted>
      </Card>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <H2>Apariencia</H2>
        <div>
          <Label>Modo</Label>
          <Segmented label="Modo" value={s.mode || 'dark'} onChange={(v) => setSetting({ mode: v })}
            options={[{ value: 'dark', label: 'Oscuro' }, { value: 'light', label: 'Claro' }, { value: 'system', label: 'Sistema' }]} />
          {s.mode === 'system' ? (
            <Muted style={{ marginTop: 8, lineHeight: 1.45 }}>Sigue al iPhone: claro de día y oscuro de noche si lo tienes en automático.</Muted>
          ) : null}
        </div>
        <div>
          <Label>Estilo</Label>
          <div role="radiogroup" aria-label="Estilo" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
            {Object.keys(STYLES).map((key) => (
              <StyleTile key={key} styleKey={key} settings={s} mode={t.mode} active={style === key} onPick={() => setSetting({ style: key })} />
            ))}
          </div>
          <Muted style={{ marginTop: 8, lineHeight: 1.45 }}>{STYLE_NOTES[style]}</Muted>
        </div>
        <div>
          <Label>{style === 'B' ? 'Color del bloque' : 'Color de acento'}</Label>
          <div role="radiogroup" aria-label={style === 'B' ? 'Color del bloque' : 'Color de acento'} style={{ display: 'flex', gap: 10 }}>
            {accentOptions(style, t.mode).map((a) => {
              const active = currentAccent === a.key;
              const ink = contrast(a.color, '#0B0B10') >= contrast(a.color, '#FFFFFF') ? '#0B0B10' : '#FFFFFF';
              return (
                <button key={a.key} type="button" role="radio" aria-checked={active} aria-label={a.label} onClick={() => setSetting({ [accentKey]: a.key })}
                  style={{ width: 44, height: 44, borderRadius: 22, border: active ? `2px solid ${t.text}` : `2px solid ${t.surface}`,
                    background: a.bg || a.color, boxShadow: `0 0 0 1px ${t.border}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: ink }}>
                  {active ? <Check size={18} aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <H2 style={{ marginBottom: 6 }}>Ejercicios y rutinas</H2>
        <button type="button" onClick={() => setExOpen(true)}
          style={{ minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'transparent', border: 'none', color: t.text, fontSize: 15, padding: '8px 0' }}>
          <span>Ejercicios <span style={{ color: t.muted }}>({data.exercises.filter((e) => !e.archived).length})</span></span>
          <ChevronRight size={18} color={t.muted} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => setCycleOpen(true)}
          style={{ minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, background: 'transparent', border: 'none', borderTop: `1px solid ${t.line}`, color: t.text, fontSize: 15, padding: '8px 0', textAlign: 'left' }}>
          <span>Turno de rutinas <span style={{ color: t.muted }}>{cycle.length ? `· ${cycle.map((r) => r.name).join(', ')}` : '· sin turno'}</span></span>
          <ChevronRight size={18} color={t.muted} aria-hidden="true" style={{ flex: 'none' }} />
        </button>
        {!data.routines.length ? (
          <Btn variant="primary" full onClick={createPlan} style={{ margin: '4px 0' }}>Crear plan Torso / Pierna</Btn>
        ) : null}
        {data.routines.map((r) => (
          <button key={r.id} type="button" onClick={() => setRoutine(r)}
            style={{ minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'transparent', border: 'none', borderTop: `1px solid ${t.line}`, color: t.text, fontSize: 15, padding: '8px 0', textAlign: 'left' }}>
            <span>{r.name} <span style={{ color: t.muted }}>· {plural(r.items.length, 'ejercicio', 'ejercicios')}</span></span>
            <ChevronRight size={18} color={t.muted} aria-hidden="true" />
          </button>
        ))}
        <Btn variant="dashed" full icon={Plus} onClick={() => setRoutine(null)} style={{ marginTop: 8 }}>Nueva rutina</Btn>
      </Card>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <H2>Tus datos</H2>
        <Muted style={{ lineHeight: 1.45 }}>
          Se guardan solo en este iPhone. Haz una copia de vez en cuando y guárdala en Archivos o iCloud Drive.
          Si borras el icono de la app de la pantalla de inicio, se pueden borrar sus datos.
        </Muted>
        <div style={{ fontSize: 14 }}>{s.lastBackupDate ? `Última copia: ${fmtDateLong(s.lastBackupDate)}` : 'Aún no has hecho ninguna copia.'}</div>
        <Btn variant="primary" full icon={Download} onClick={doBackup}>Exportar copia (JSON)</Btn>
        <Btn full icon={Upload} onClick={() => fileRef.current && fileRef.current.click()}>Importar copia</Btn>
        <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} style={{ display: 'none' }} aria-hidden="true" tabIndex={-1} />
        <Label>Exportar a CSV (para Excel o Google Sheets)</Label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          <Btn onClick={() => csv(exportSetsCSV, 'Series')}>Series</Btn>
          <Btn onClick={() => csv(exportBodyweightCSV, 'Peso')}>Peso</Btn>
          <Btn onClick={() => csv(exportMeasurementsCSV, 'Medidas')}>Medidas</Btn>
          <Btn onClick={() => csv(exportFoodCSV, 'Comida', food)}>Comida</Btn>
        </div>
        <Muted>Ocupan {storageText(data, food)} en el iPhone.</Muted>
      </Card>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 8 }}>
        <H2>App</H2>
        <Muted style={{ lineHeight: 1.45 }}>
          Versión {APP_VERSION}. La app se actualiza sola al abrirla con internet; si no ves un cambio, búscalo aquí.
          Tus datos no se tocan.
        </Muted>
        <Btn variant="outline" full icon={RefreshCw} onClick={checkUpdate} disabled={upd.busy}>Buscar actualización</Btn>
        {upd.msg ? <div role="status" aria-live="polite" style={{ fontSize: 14, textAlign: 'center' }}>{upd.msg}</div> : null}
        {upd.latest ? (
          <Btn variant="ghost" size="sm" onClick={() => forceUpdate('Reinstalando…')} style={{ alignSelf: 'center' }}>Reinstalar igualmente</Btn>
        ) : null}
      </Card>

      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
      <FoodsSheet open={foodsOpen} onClose={() => setFoodsOpen(false)} />
      <TargetSheet open={targetOpen} onClose={() => setTargetOpen(false)} />
      <CycleSheet open={cycleOpen} onClose={() => setCycleOpen(false)} />
      <ExercisesSheet open={exOpen} onClose={() => setExOpen(false)} />
      <RoutineEditorSheet open={routine !== undefined} routine={routine || null} onClose={() => setRoutine(undefined)} />
      <ConfirmSheet open={!!imported} onClose={() => setImported(null)} danger title="Importar copia"
        message={imported ? importText(imported) : ''}
        confirmLabel="Reemplazar" onConfirm={() => {
          setData(imported.data);
          if (imported.food) setFood(imported.food);
          toast('Copia importada');
        }} />
    </main>
  );
}
