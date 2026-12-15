// Pestaña "Progreso". Los gráficos, récords y comparativas llegan en la fase 2
// (plan, sección 4.3). Mientras tanto muestra lo que ya se está guardando.

import React from 'react';
import { useTheme } from '../ui/theme';
import { useApp, H1, Card, Muted } from '../ui/kit';

export default function Progreso() {
  const t = useTheme();
  const { data } = useApp();
  const sessions = data.sessions.filter((s) => s.endedAt != null).length;
  const sets = data.sets.filter((x) => x.done).length;
  const stats = [
    { label: 'Entrenos', value: sessions },
    { label: 'Series', value: sets },
    { label: 'Pesajes', value: data.bodyweight.length },
    { label: 'Medidas', value: data.measurements.length },
  ];
  return (
    <main style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <H1>Progreso</H1>
      <Card style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 15, lineHeight: 1.5 }}>
          Los gráficos, los récords y las comparativas llegan en la siguiente fase.
        </div>
        <Muted style={{ lineHeight: 1.45 }}>Todo lo que apuntes desde hoy ya se guarda, así que cuando lleguen tendrás tu historial completo desde el primer día.</Muted>
      </Card>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        {stats.map((s) => (
          <Card key={s.label} style={{ padding: 12 }}>
            <Muted size={12}>{s.label}</Muted>
            <div style={{ fontFamily: t.fontDisplay, fontSize: 28, fontWeight: 600, lineHeight: 1.2 }}>{s.value}</div>
          </Card>
        ))}
      </div>
    </main>
  );
}
