// Pestaña "Ajustes": un menú corto por grupos (Tú, Entreno, Comida, App), como los
// Ajustes del iPhone. Cada fila muestra su valor actual y abre su apartado: una página
// con botón para volver, o la hoja que ya existía (objetivo, alimentos, ejercicios).
// Plan, sección 4.5.

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight, ChevronLeft, Plus, Download, Upload, RefreshCw, Check, Activity, UserRound, ListOrdered, Dumbbell, Timer, Weight,
  Target, Utensils, Palette, HardDrive,
} from 'lucide-react';
import { useTheme, makeTheme, contrast, STYLES, accentOptions } from '../ui/theme';
import { useApp, H1, H2, Btn, Card, Row, Muted, Label, Segmented, Chips, ConfirmSheet } from '../ui/kit';
import { ExercisesSheet, RoutineEditorSheet } from './sheets';
import { ProfileSheet, CycleSheet, BodyNumbers, usePlanCreator } from './perfil';
import { fmtDateLong, fmtSec, fmtNum, todayISO, plural, ageOn, daysBetween } from '../lib/data';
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

function targetText(data, food) {
  const tg = dayTargets(data, food);
  if (!tg.kcal) return 'falta tu perfil o tu peso';
  return `${fmtNum(tg.kcal, 0)} kcal${tg.manual ? ' (a mano)' : ''}${tg.protein ? ` · ${fmtNum(tg.protein, 0)} g de proteína` : ''}`;
}

function storageText(data, food) {
  const kb = (JSON.stringify(data).length + JSON.stringify(food).length) / 1024;
  return kb < 1024 ? `${fmtNum(kb, 0)} KB` : `${fmtNum(kb / 1024, 1)} MB`;
}

const MODE_LABEL = { dark: 'oscuro', light: 'claro', system: 'como el iPhone' };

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

export default function Ajustes({ onStartTest, onRepeatOnboarding, initialPage = null }) {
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
  // Apartado abierto (null = el menú) y la pregunta antes de empezar la prueba de fuerza.
  const [page, setPage] = useState(initialPage);
  const [testAsk, setTestAsk] = useState(false);
  useEffect(() => { window.scrollTo(0, 0); }, [page]);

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

  const back = () => setPage(null);
  const goals = data.profile ? GOALS[data.profile.goal] || GOALS.recomp : null;
  const weight = bodyStats(data).weight;
  const accentName = (accentOptions(style, t.mode).find((a) => a.key === currentAccent) || {}).label;
  const backupAge = s.lastBackupDate ? daysBetween(s.lastBackupDate, todayISO()) : null;
  const sheets = (
    <>
      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
      <FoodsSheet open={foodsOpen} onClose={() => setFoodsOpen(false)} />
      <TargetSheet open={targetOpen} onClose={() => setTargetOpen(false)} />
      <CycleSheet open={cycleOpen} onClose={() => setCycleOpen(false)} />
      <ExercisesSheet open={exOpen} onClose={() => setExOpen(false)} />
      <RoutineEditorSheet open={routine !== undefined} routine={routine || null} onClose={() => setRoutine(undefined)} />
      <ConfirmSheet open={testAsk} onClose={() => setTestAsk(false)} title="Prueba de fuerza"
        message="Se abre un entreno con los ejercicios de la prueba. Hazla con energía, no después de otro entreno. Repítela cada 4 a 8 semanas para comparar."
        confirmLabel="Empezar la prueba" onConfirm={() => onStartTest && onStartTest()} />
      <ConfirmSheet open={!!imported} onClose={() => setImported(null)} danger title="Importar copia"
        message={imported ? importText(imported) : ''}
        confirmLabel="Reemplazar" onConfirm={() => {
          setData(imported.data);
          if (imported.food) setFood(imported.food);
          toast('Copia importada');
        }} />
    </>
  );

  // ---------- páginas de cada apartado ----------
  if (page === 'perfil') {
    return (
      <SubPage title="Perfil" onBack={back}>
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Row>
            <H2>Tu perfil</H2>
            <Btn variant="outline" size="sm" onClick={() => setProfileOpen(true)}>Editar</Btn>
          </Row>
          <div style={{ fontSize: 15, lineHeight: 1.45 }}>{profileSummary(data.profile)}</div>
          {data.profile && data.profile.startDate ? <Muted>Día 0: {fmtDateLong(data.profile.startDate)}</Muted> : null}
          <BodyNumbers stats={bodyStats(data)} />
        </Card>
        {onRepeatOnboarding ? <Btn variant="ghost" size="sm" onClick={onRepeatOnboarding} style={{ alignSelf: 'center' }}>Repetir la bienvenida</Btn> : null}
        {sheets}
      </SubPage>
    );
  }
  if (page === 'registro') {
    return (
      <SubPage title="Registro y descanso" onBack={back}>
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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
        </Card>
        {sheets}
      </SubPage>
    );
  }
  if (page === 'equipo') {
    return (
      <SubPage title="Máquina y mancuernas" onBack={back}>
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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
          <div>
            <Label>Con mancuernas, el peso sube y baja de</Label>
            <Chips label="Paso de kg" value={s.weightStepKg} onChange={(v) => setSetting({ weightStepKg: v })}
              options={[1, 2, 2.5, 5].map((x) => ({ value: x, label: `${String(x).replace('.', ',')} kg` }))} />
          </div>
        </Card>
        {sheets}
      </SubPage>
    );
  }
  if (page === 'rutinas') {
    return (
      <SubPage title="Rutinas y turno" onBack={back}>
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <MenuRow first label="Turno de rutinas" value={cycle.length ? cycle.map((r) => r.name).join(', ') : 'Sin turno: elige el orden de tus rutinas'} onClick={() => setCycleOpen(true)} />
          {!data.routines.length ? (
            <Btn variant="primary" full onClick={createPlan} style={{ margin: '4px 0' }}>Crear plan Torso / Pierna</Btn>
          ) : null}
          {data.routines.map((r) => (
            <MenuRow key={r.id} label={r.name} value={plural(r.items.length, 'ejercicio', 'ejercicios')} onClick={() => setRoutine(r)} />
          ))}
          <Btn variant="dashed" full icon={Plus} onClick={() => setRoutine(null)} style={{ margin: '8px 0 4px' }}>Nueva rutina</Btn>
        </Card>
        {sheets}
      </SubPage>
    );
  }
  if (page === 'apariencia') {
    return (
      <SubPage title="Apariencia" onBack={back}>
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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
                const on = currentAccent === a.key;
                const ink = contrast(a.color, '#0B0B10') >= contrast(a.color, '#FFFFFF') ? '#0B0B10' : '#FFFFFF';
                return (
                  <button key={a.key} type="button" role="radio" aria-checked={on} aria-label={a.label} onClick={() => setSetting({ [accentKey]: a.key })}
                    style={{ width: 44, height: 44, borderRadius: 22, border: on ? `2px solid ${t.text}` : `2px solid ${t.surface}`,
                      background: a.bg || a.color, boxShadow: `0 0 0 1px ${t.border}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: ink }}>
                    {on ? <Check size={18} aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        </Card>
        {sheets}
      </SubPage>
    );
  }
  if (page === 'datos') {
    return (
      <SubPage title="Copia de seguridad" onBack={back}>
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Muted style={{ lineHeight: 1.45 }}>
            Tus datos se guardan solo en este iPhone. Haz una copia de vez en cuando y guárdala en Archivos o iCloud Drive.
            Si borras el icono de la app de la pantalla de inicio, se pueden borrar sus datos.
          </Muted>
          <div style={{ fontSize: 14 }}>{s.lastBackupDate ? `Última copia: ${fmtDateLong(s.lastBackupDate)}` : 'Aún no has hecho ninguna copia.'}</div>
          <Btn variant="primary" full icon={Download} onClick={doBackup}>Exportar copia (JSON)</Btn>
          <Btn full icon={Upload} onClick={() => fileRef.current && fileRef.current.click()}>Importar copia</Btn>
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} style={{ display: 'none' }} aria-hidden="true" tabIndex={-1} />
        </Card>
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <H2>Exportar a CSV</H2>
          <Muted>Para abrir tus datos en Excel o Google Sheets.</Muted>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
            <Btn onClick={() => csv(exportSetsCSV, 'Series')}>Series</Btn>
            <Btn onClick={() => csv(exportBodyweightCSV, 'Peso')}>Peso</Btn>
            <Btn onClick={() => csv(exportMeasurementsCSV, 'Medidas')}>Medidas</Btn>
            <Btn onClick={() => csv(exportFoodCSV, 'Comida', food)}>Comida</Btn>
          </div>
          <Muted>Ocupan {storageText(data, food)} en el iPhone.</Muted>
        </Card>
        {sheets}
      </SubPage>
    );
  }

  // ---------- menú ----------
  return (
    <main style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <H1>Ajustes</H1>

      <Group title="Tú">
        <MenuRow first icon={UserRound} label="Perfil y punto de partida" onClick={() => setPage('perfil')}
          warn={!data.profile}
          value={data.profile ? [goals, weight ? `${fmtNum(weight.kg)} kg` : null, `${data.profile.sessionsPerWeek} entrenos por semana`].filter(Boolean).join(' · ') : 'Complétalo para calcular tus calorías'} />
        <MenuRow icon={Activity} label="Prueba de fuerza"
          value={active ? 'Termina antes el entreno en curso' : lastTest ? `Última: ${fmtDateLong(lastTest.date)}` : 'Aún no la has hecho: es tu punto de partida'}
          onClick={() => (active ? toast('Termina antes el entreno en curso') : onStartTest ? setTestAsk(true) : null)} />
      </Group>

      <Group title="Entreno">
        <MenuRow first icon={ListOrdered} label="Rutinas y turno" onClick={() => setPage('rutinas')}
          value={cycle.length ? cycle.map((r) => r.name).join(', ') : data.routines.length ? `${plural(data.routines.length, 'rutina', 'rutinas')} · sin turno` : 'Crea tu plan Torso / Pierna'} />
        <MenuRow icon={Dumbbell} label="Ejercicios" value={plural(data.exercises.filter((e) => !e.archived).length, 'ejercicio', 'ejercicios')} onClick={() => setExOpen(true)} />
        <MenuRow icon={Timer} label="Registro y descanso" onClick={() => setPage('registro')}
          value={`${s.logMode === 'single' ? 'Una serie cada vez' : 'Lista de series'} · descanso ${fmtSec(s.restSec)}`} />
        <MenuRow icon={Weight} label="Máquina y mancuernas" onClick={() => setPage('equipo')}
          value={`${s.stack.plates} placas de ${s.stack.plateLb} lb · mancuernas de ${fmtNum(s.weightStepKg)} en ${fmtNum(s.weightStepKg)} kg`} />
      </Group>

      <Group title="Comida">
        <MenuRow first icon={Target} label="Objetivo del día" value={targetText(data, food)} onClick={() => setTargetOpen(true)} />
        <MenuRow icon={Utensils} label="Alimentos, recetas y comidas" onClick={() => setFoodsOpen(true)}
          value={`${food.foods.filter((f) => !f.archived).length} alimentos · ${food.recipes.filter((r) => !r.archived).length} recetas`} />
      </Group>

      <Group title="App">
        <MenuRow first icon={Palette} label="Apariencia" onClick={() => setPage('apariencia')}
          value={[STYLES[style].short, accentName, MODE_LABEL[s.mode || 'dark']].filter(Boolean).join(' · ')} />
        <MenuRow icon={HardDrive} label="Copia de seguridad" onClick={() => setPage('datos')}
          warn={backupAge == null || backupAge > 7}
          value={s.lastBackupDate ? `Última: ${fmtDateLong(s.lastBackupDate)}${backupAge > 7 ? ` (hace ${backupAge} días)` : ''}` : 'Aún no has hecho ninguna'} />
        <MenuRow icon={RefreshCw} label={upd.busy ? 'Buscando…' : 'Buscar actualización'} value={`Versión ${APP_VERSION}`}
          onClick={upd.busy ? undefined : checkUpdate} right={null} />
        {upd.msg ? <div role="status" aria-live="polite" style={{ fontSize: 14, textAlign: 'center', padding: '0 0 10px' }}>{upd.msg}</div> : null}
        {upd.latest ? (
          <Btn variant="ghost" size="sm" onClick={() => forceUpdate('Reinstalando…')} style={{ alignSelf: 'center', marginBottom: 8 }}>Reinstalar igualmente</Btn>
        ) : null}
      </Group>

      <Muted style={{ textAlign: 'center', lineHeight: 1.45, marginBottom: 8 }}>
        Los alimentos precargados traen valores aproximados. Si la etiqueta del empaque dice otra cosa, corrígelo en Alimentos.
      </Muted>
      <Muted style={{ textAlign: 'center', lineHeight: 1.45, marginBottom: 8 }}>
        Dibujos de los ejercicios: Everkinetic (CC BY-SA 4.0), con el músculo marcado por la app. Los muñecos los hace la app.
      </Muted>
      {sheets}
    </main>
  );
}

// Página de un apartado de Ajustes, con su botón para volver al menú.
function SubPage({ title, onBack, children }) {
  const t = useTheme();
  return (
    <main style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <button type="button" onClick={onBack}
          style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', gap: 2, margin: '0 0 0 -8px', padding: '0 8px', background: 'transparent',
            border: 'none', color: t.accentInk, fontSize: 15, fontWeight: 600 }}>
          <ChevronLeft size={22} aria-hidden="true" />Ajustes
        </button>
        <H1>{title}</H1>
      </div>
      {children}
    </main>
  );
}

// Un grupo del menú: título pequeño y sus filas en una tarjeta.
function Group({ title, children }) {
  const t = useTheme();
  return (
    <div>
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: t.muted, margin: '0 4px 6px' }}>{title}</div>
      <Card style={{ display: 'flex', flexDirection: 'column', padding: '2px 16px' }}>{children}</Card>
    </div>
  );
}

// Una fila del menú: icono, nombre y su valor actual debajo. Al tocarla abre el apartado.
function MenuRow({ icon: Icon, label, value, onClick, first, warn, right }) {
  const t = useTheme();
  return (
    <button type="button" onClick={onClick}
      style={{ width: '100%', minHeight: 60, display: 'flex', alignItems: 'center', gap: 12, background: 'transparent', border: 'none',
        borderTop: first ? 'none' : `1px solid ${t.line}`, color: t.text, padding: '10px 0', textAlign: 'left', font: 'inherit' }}>
      {Icon ? (
        <span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: 10, flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          background: t.surfaceAlt, color: t.accentInk }}>
          <Icon size={18} />
        </span>
      ) : null}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 600 }}>{label}</span>
        {value ? (
          <span style={{ display: 'block', fontSize: 13, color: warn ? t.danger : t.muted, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</span>
        ) : null}
      </span>
      {right !== undefined ? right : <ChevronRight size={18} color={t.muted} aria-hidden="true" style={{ flex: 'none' }} />}
    </button>
  );
}
