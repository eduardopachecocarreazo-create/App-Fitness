// Demostraciones de los ejercicios precargados: qué dibujo usa cada uno, el ritmo del
// movimiento, qué se debe sentir y tres consejos.
//
// - ek: dibujo de ilustrador (Everkinetic, CC BY-SA 4.0) con el músculo marcado en verde.
//   Sus trazos están en demos/<id>.json y se cargan al abrir la demostración.
//   Solo traen dos posturas (inicio = 0 y final = 1): se pasa de una a otra a mitad de cada
//   movimiento. `note` dice en qué se diferencia el dibujo de tu ejercicio, si no es igual.
// - picto: muñeco hecho por la app (src/lib/pictos.js), con movimiento continuo.
//
// Fases: [texto, milisegundos, postura de salida, postura de llegada].

const UP = [['Sube', 1000, 0, 1], ['Arriba', 400, 1, 1], ['Baja', 2000, 1, 0], ['Abajo', 600, 0, 0]];
const DOWN = [['Baja', 2000, 0, 1], ['Abajo, sin rebotar', 400, 1, 1], ['Sube', 1000, 1, 0], ['Arriba', 600, 0, 0]];
const PULL = [['Tira', 1000, 0, 1], ['Aprieta', 400, 1, 1], ['Vuelve despacio', 2000, 1, 0], ['Brazos estirados', 600, 0, 0]];
const PUSH = [['Empuja', 1000, 0, 1], ['Aprieta', 400, 1, 1], ['Vuelve despacio', 2000, 1, 0], ['Atrás', 600, 0, 0]];
const HOLD = [['Aguanta la postura', 3000, 0, 0]];

export const DEMOS = {
  flexiones: {
    ek: true, phases: DOWN, feel: 'el pecho; en verde suave, los tríceps',
    tips: ['Manos un poco más abiertas que los hombros y el cuerpo recto de la cabeza a los talones.',
      'Baja hasta que el pecho quede cerca del suelo, con los codos a unos 45° del cuerpo.',
      'Empuja el suelo sin dejar caer la cadera. Si cuesta mucho, apoya las rodillas.'],
  },
  flexiones_inclinadas: {
    picto: true, phases: DOWN, feel: 'el pecho; en verde suave, tríceps y hombros',
    tips: ['Manos en el borde de un banco, una mesa o una silla firme contra la pared.',
      'Cuerpo recto de la cabeza a los talones; baja el pecho hacia el borde.',
      'Cuanto más alto el apoyo, más fácil. Bájalo cuando ya hagas todas las repeticiones.'],
  },
  fondos_silla: {
    ek: true, phases: DOWN, feel: 'la parte de atrás de los brazos (tríceps)',
    tips: ['Manos en el borde de una silla firme (contra la pared), con los dedos hacia adelante.',
      'Baja doblando los codos hacia atrás hasta unos 90°, con la espalda cerca de la silla.',
      'Sube estirando los brazos. Con las rodillas dobladas es más fácil.'],
  },
  press_hombros: {
    ek: true, note: 'Parecido: aquí con un brazo; tú subes las dos mancuernas a la vez', phases: UP,
    feel: 'los hombros; en verde suave, los tríceps',
    tips: ['De pie o sentado con respaldo, abdomen firme y sin arquear la espalda.',
      'Empieza con las mancuernas a la altura de las orejas y los codos un poco adelante.',
      'Sube hasta casi estirar los brazos, sin chocar las mancuernas, y baja despacio.'],
  },
  press_pecho_suelo: {
    picto: true, phases: UP, feel: 'el pecho; en verde suave, los tríceps',
    tips: ['Boca arriba en el suelo, rodillas dobladas y una mancuerna en cada mano sobre el pecho.',
      'Baja hasta que la parte de atrás de los brazos toque el suelo con suavidad.',
      'Empuja hacia arriba hasta casi estirar los brazos, sin chocar las mancuernas.'],
  },
  remo_mancuerna: {
    ek: true, phases: PULL, feel: 'la espalda (dorsales)',
    tips: ['Rodilla y mano del mismo lado sobre un banco o una silla; espalda recta.',
      'Tira de la mancuerna hacia la cadera llevando el codo atrás, cerca del cuerpo.',
      'Baja despacio hasta estirar el brazo, sin girar el tronco.'],
  },
  curl_biceps: {
    ek: true, phases: UP, feel: 'los bíceps (parte de adelante del brazo)',
    tips: ['Codos pegados a los costados: solo se mueven los antebrazos.',
      'Sube con las palmas hacia arriba, sin balancear el cuerpo.',
      'Baja despacio hasta estirar los brazos.'],
  },
  superman: {
    ek: true, phases: [['Sube', 1000, 0, 1], ['Aguanta', 1500, 1, 1], ['Baja', 1500, 1, 0], ['Descansa', 600, 0, 0]],
    feel: 'la zona lumbar; en verde suave, los glúteos',
    tips: ['Boca abajo, con los brazos estirados al frente.',
      'Sube a la vez brazos, pecho y piernas un poco, mirando al suelo.',
      'Aguanta 1–2 segundos arriba y baja despacio, sin tirones.'],
  },
  sentadillas: {
    ek: true, note: 'Parecido: aquí con mancuernas; tú las haces con tu peso', phases: DOWN,
    feel: 'los muslos (cuádriceps) y los glúteos',
    tips: ['Pies al ancho de los hombros, con las puntas un poco hacia afuera.',
      'Baja como si te sentaras atrás, con los talones en el suelo y el pecho arriba.',
      'Las rodillas van en la dirección de las puntas de los pies. Sube empujando el suelo.'],
  },
  sentadilla_salto: {
    picto: true,
    phases: [['Baja', 800, 0, 1], ['Salta', 350, 1, 2], ['En el aire', 250, 2, 2], ['Cae suave', 400, 2, 1], ['Sube', 700, 1, 0], ['Pausa', 500, 0, 0]],
    feel: 'los muslos y los glúteos; en verde suave, las pantorrillas',
    tips: ['Baja a una sentadilla con el pecho arriba.',
      'Salta empujando el suelo con fuerza y ayúdate con los brazos.',
      'Cae suave en la punta de los pies, doblando las rodillas, y sigue con la siguiente.'],
  },
  sentadilla_goblet: {
    ek: true, note: 'Parecido: aquí la mancuerna cuelga; tú la llevas pegada al pecho', phases: DOWN,
    feel: 'los muslos (cuádriceps) y los glúteos',
    tips: ['Mancuerna vertical pegada al pecho, con los codos hacia abajo.',
      'Baja como si te sentaras atrás: talones en el suelo y espalda recta.',
      'Las rodillas siguen las puntas de los pies. Baja hasta tener los muslos paralelos al suelo.'],
  },
  sentadilla_bulgara: {
    ek: true, note: 'Parecido: aquí con barra y vista de espaldas; tú con mancuernas', phases: DOWN,
    feel: 'el muslo y el glúteo de la pierna de adelante',
    tips: ['Empeine de la pierna de atrás sobre un banco o una silla; el pie de adelante, lejos.',
      'Baja recto hasta que el muslo de adelante quede casi paralelo al suelo.',
      'Sube empujando con el talón de adelante. Haz todas con una pierna y cambia.'],
  },
  zancadas: {
    ek: true, phases: DOWN, feel: 'los muslos (cuádriceps) y los glúteos',
    tips: ['Da un paso largo al frente y baja la rodilla de atrás hacia el suelo.',
      'Tronco recto; la rodilla de adelante no pasa mucho de la punta del pie.',
      'Empuja con el talón de adelante para volver y alterna las piernas.'],
  },
  zancada_lateral: {
    ek: true, note: 'Parecido: aquí con barra en la espalda; tú con mancuernas',
    phases: [['Abajo, a un lado', 1400, 0, 0], ['Cambia de lado', 1200, 0, 1], ['Abajo, al otro lado', 1400, 1, 1], ['Cambia de lado', 1200, 1, 0]],
    feel: 'el muslo de la pierna que se dobla; en verde suave, la cara interna del otro muslo',
    tips: ['Pies bien abiertos. Baja hacia un lado doblando esa rodilla.',
      'La otra pierna queda estirada, con el pie entero en el suelo.',
      'Cadera atrás y pecho arriba. Vuelve empujando y cambia de lado.'],
  },
  peso_muerto_rumano: {
    ek: true, phases: DOWN, feel: 'la parte de atrás de los muslos (femorales) y los glúteos',
    tips: ['Rodillas un poco dobladas y quietas; espalda recta todo el tiempo.',
      'Baja llevando la cadera atrás, con las mancuernas cerca de las piernas, hasta sentir que estira la parte de atrás del muslo.',
      'Sube apretando los glúteos, sin echarte hacia atrás al final.'],
  },
  puente_gluteo: {
    ek: true, phases: [['Sube', 1000, 0, 1], ['Aprieta', 1000, 1, 1], ['Baja', 2000, 1, 0], ['Abajo', 500, 0, 0]],
    feel: 'los glúteos; en verde suave, los femorales',
    tips: ['Boca arriba, rodillas dobladas y pies apoyados cerca de la cadera.',
      'Sube la cadera apretando los glúteos hasta formar una línea de las rodillas a los hombros.',
      'Aguanta un segundo arriba y baja despacio.'],
  },
  puente_gluteo_una: {
    ek: true, note: 'Parecido: aquí con las dos piernas; tú, con una estirada en el aire',
    phases: [['Sube', 1000, 0, 1], ['Aprieta', 1000, 1, 1], ['Baja', 2000, 1, 0], ['Abajo', 500, 0, 0]],
    feel: 'el glúteo de la pierna apoyada',
    tips: ['Un pie apoyado y la otra pierna estirada, a la altura del otro muslo.',
      'Sube empujando con el talón apoyado, sin que la cadera se ladee.',
      'Haz todas de un lado y luego cambia.'],
  },
  sentadilla_pared: {
    picto: true, phases: HOLD, feel: 'los muslos (cuádriceps)',
    tips: ['Espalda entera apoyada en la pared y pies a unos dos pasos de ella.',
      'Baja hasta que los muslos queden paralelos al suelo y las rodillas sobre los tobillos.',
      'Respira normal y aguanta el tiempo. Si arde mucho, sube un poco.'],
  },
  plancha: {
    picto: true, phases: HOLD, feel: 'el abdomen; en verde suave, glúteos y hombros',
    tips: ['Antebrazos en el suelo, con los codos debajo de los hombros.',
      'Cuerpo recto de la cabeza a los talones: ni cadera arriba ni hundida.',
      'Aprieta el abdomen y los glúteos y respira normal.'],
  },
  plancha_lateral: {
    ek: true, note: 'Parecido: aquí apoyado en la mano; también vale sobre el antebrazo', phases: HOLD,
    feel: 'los costados del abdomen (oblicuos)',
    tips: ['De lado, con el codo (o la mano) debajo del hombro y los pies uno sobre otro.',
      'Sube la cadera hasta que el cuerpo quede recto, sin dejarla caer.',
      'Respira normal y aguanta el tiempo. Luego cambia de lado.'],
  },
  crunch: {
    ek: true, phases: [['Sube', 1000, 0, 1], ['Aprieta', 400, 1, 1], ['Baja', 1500, 1, 0], ['Abajo', 500, 0, 0]],
    feel: 'el abdomen',
    tips: ['Boca arriba, rodillas dobladas (o piernas sobre un banco) y manos junto a la cabeza, sin halar el cuello.',
      'Sube despegando solo los hombros del suelo, acercando las costillas a la cadera.',
      'Baja despacio, sin descansar del todo abajo.'],
  },
  elevacion_piernas: {
    ek: true, phases: UP, feel: 'el abdomen, sobre todo la parte baja',
    tips: ['Boca arriba, manos bajo la cadera o a los lados, y la zona lumbar pegada al suelo.',
      'Sube las piernas estiradas (o un poco dobladas) hasta que apunten al techo.',
      'Baja despacio sin que toquen el suelo ni se arquee la espalda.'],
  },
  burpees: {
    picto: true,
    phases: [['Agáchate', 500, 0, 1], ['Patea atrás', 400, 1, 2], ['Plancha', 400, 2, 2], ['Recoge los pies', 400, 2, 1], ['Salta', 450, 1, 3], ['Cae suave', 400, 3, 0], ['Pausa', 300, 0, 0]],
    feel: 'todo el cuerpo: piernas, pecho y hombros',
    tips: ['Agáchate y apoya las manos en el suelo, delante de los pies.',
      'Lleva los pies atrás de un salto hasta quedar en plancha, con el cuerpo recto.',
      'Recoge los pies, levántate y salta con los brazos arriba. Cae suave.'],
  },
  jalon_pecho: {
    ek: true, note: 'Parecido: aquí con las palmas hacia ti; tú, con agarre abierto', phases: PULL,
    feel: 'los dorsales (los costados de la espalda)',
    tips: ['Agarre un poco más ancho que los hombros y pecho arriba.',
      'Tira llevando los codos hacia abajo y atrás, hasta la parte alta del pecho.',
      'Deja subir la barra despacio hasta estirar los brazos, sin soltarla de golpe.'],
  },
  jalon_estrecho: {
    ek: true, phases: PULL, feel: 'los dorsales (los costados de la espalda)',
    tips: ['Siéntate con los muslos bien sujetos bajo el rodillo y el pecho arriba.',
      'Tira llevando los codos hacia abajo, cerca del cuerpo, hasta la parte alta del pecho.',
      'Deja subir el agarre despacio hasta estirar los brazos.'],
  },
  remo_polea_baja: {
    ek: true, phases: PULL, feel: 'la mitad de la espalda y los dorsales',
    tips: ['Sentado, con los pies apoyados, las rodillas un poco dobladas y la espalda recta.',
      'Tira del agarre hacia el abdomen llevando los codos atrás y juntando los omóplatos.',
      'Vuelve despacio estirando los brazos, sin echar el tronco hacia adelante.'],
  },
  press_pecho_maquina: {
    ek: true, phases: PUSH, feel: 'el pecho; en verde suave, los tríceps',
    tips: ['Ajusta el asiento para que los agarres queden a la altura del pecho.',
      'Empuja hasta casi estirar los brazos, con la espalda apoyada.',
      'Vuelve despacio sin dejar que las placas choquen.'],
  },
  aperturas_contractor: {
    ek: true, note: 'Parecido: aquí de pie con dos poleas; en tu máquina vas sentado',
    phases: [['Cierra', 1000, 0, 1], ['Aprieta', 400, 1, 1], ['Abre despacio', 2000, 1, 0], ['Abierto', 600, 0, 0]],
    feel: 'el pecho',
    tips: ['Espalda apoyada y codos un poco doblados y quietos.',
      'Junta los brazos al frente como si abrazaras un árbol, apretando el pecho.',
      'Abre despacio hasta sentir que el pecho estira, sin pasar la línea de los hombros.'],
  },
  triceps_polea_alta: {
    ek: true, phases: [['Empuja abajo', 1000, 0, 1], ['Aprieta', 400, 1, 1], ['Sube despacio', 2000, 1, 0], ['Arriba', 600, 0, 0]],
    feel: 'la parte de atrás de los brazos (tríceps)',
    tips: ['Codos pegados a los costados y quietos todo el tiempo.',
      'Empuja la barra hacia abajo hasta estirar los brazos.',
      'Sube despacio hasta que los antebrazos queden paralelos al suelo.'],
  },
  curl_polea_baja: {
    ek: true, phases: UP, feel: 'los bíceps',
    tips: ['De pie frente a la polea baja, con los codos pegados a los costados.',
      'Sube la barra hacia el pecho sin mover los codos ni balancearte.',
      'Baja despacio hasta estirar los brazos.'],
  },
  lateral_polea_baja: {
    picto: true, phases: UP, feel: 'la parte de afuera del hombro',
    tips: ['De lado a la máquina; agarra el estribo con la mano más lejana, delante de la cadera.',
      'Sube el brazo hacia el lado, con el codo un poco doblado, hasta la altura del hombro.',
      'Baja despacio. Haz todas con un brazo y cambia de lado.'],
  },
  face_pull: {
    picto: true, phases: [['Tira hacia la cara', 1000, 0, 1], ['Aprieta', 600, 1, 1], ['Vuelve despacio', 2000, 1, 0], ['Brazos estirados', 600, 0, 0]],
    feel: 'la parte de atrás de los hombros y la espalda alta',
    tips: ['Polea a la altura de la cara, con la cuerda (o la barra) agarrada con las dos manos.',
      'Tira hacia la cara abriendo los codos hacia los lados, a la altura de los hombros.',
      'Junta los omóplatos un momento y vuelve despacio.'],
  },
  extension_cuadriceps: {
    ek: true, phases: [['Estira', 1000, 0, 1], ['Aprieta', 600, 1, 1], ['Baja', 2000, 1, 0], ['Abajo', 500, 0, 0]],
    feel: 'los muslos (cuádriceps)',
    tips: ['Espalda apoyada y el rodillo sobre los tobillos.',
      'Estira las piernas hasta arriba y aprieta los muslos un segundo.',
      'Baja despacio, sin dejar caer el peso.'],
  },
  curl_femoral: {
    ek: true, phases: [['Dobla', 1000, 0, 1], ['Aprieta', 400, 1, 1], ['Baja', 2000, 1, 0], ['Estira', 600, 0, 0]],
    feel: 'la parte de atrás de los muslos (femorales)',
    tips: ['Boca abajo (o de pie, según tu máquina) con el rodillo justo encima de los talones.',
      'Dobla las rodillas llevando los talones hacia los glúteos, sin despegar la cadera.',
      'Baja despacio hasta casi estirar las piernas.'],
  },
  crunch_polea: {
    ek: true, note: 'Parecido: aquí sentado; también se hace de rodillas',
    phases: [['Encógete', 1000, 0, 1], ['Aprieta', 400, 1, 1], ['Sube despacio', 2000, 1, 0], ['Arriba', 600, 0, 0]],
    feel: 'el abdomen',
    tips: ['Agarra la cuerda junto a la cabeza y no la muevas de ahí.',
      'Enrolla el tronco hacia abajo acercando los codos a los muslos; la cadera no se mueve.',
      'Vuelve despacio, sin dejar que el peso te jale hacia arriba.'],
  },
  elevaciones_laterales: {
    ek: true, phases: [['Sube', 1000, 0, 1], ['Arriba, pausa', 400, 1, 1], ['Baja', 2000, 1, 0], ['Abajo', 700, 0, 0]],
    feel: 'la parte de afuera del hombro',
    tips: ['Codos un poco doblados y fijos durante todo el movimiento.',
      'Sube solo hasta la altura de los hombros.',
      'Sin impulso: si tienes que balancear el cuerpo, baja el peso.'],
  },
  pajaros: {
    ek: true, note: 'Parecido: aquí con la frente apoyada en un banco',
    phases: [['Abre', 1000, 0, 1], ['Arriba', 400, 1, 1], ['Baja', 2000, 1, 0], ['Abajo', 600, 0, 0]],
    feel: 'la parte de atrás de los hombros; en verde suave, la espalda alta',
    tips: ['Inclínate hacia adelante con la espalda recta (o apoya el pecho en un banco inclinado).',
      'Abre los brazos hacia los lados, con los codos un poco doblados, hasta la altura de los hombros.',
      'Baja despacio. Usa poco peso: es un músculo pequeño.'],
  },
  curl_martillo: {
    ek: true, phases: UP, feel: 'los bíceps y el antebrazo',
    tips: ['Palmas mirándose entre sí, como si agarraras un martillo, todo el tiempo.',
      'Codos pegados al cuerpo; sube sin balancearte.',
      'Baja despacio hasta estirar los brazos.'],
  },
  triceps_sobre_cabeza: {
    ek: true, phases: [['Estira', 1000, 0, 1], ['Arriba', 400, 1, 1], ['Baja', 2000, 1, 0], ['Abajo', 600, 0, 0]],
    feel: 'la parte de atrás de los brazos (tríceps)',
    tips: ['Sentado con la espalda recta, sujeta una mancuerna con las dos manos detrás de la cabeza.',
      'Estira los brazos hacia arriba sin abrir los codos.',
      'Baja despacio detrás de la cabeza hasta sentir que estira el tríceps.'],
  },
  hip_thrust: {
    ek: true, note: 'Parecido: aquí en el suelo; tú apoyas la espalda en un banco y llevas la mancuerna en la cadera',
    phases: [['Sube', 1000, 0, 1], ['Aprieta', 1000, 1, 1], ['Baja', 2000, 1, 0], ['Abajo', 500, 0, 0]],
    feel: 'los glúteos',
    tips: ['Parte alta de la espalda en un banco o sofá y la mancuerna sobre la cadera, con una toalla.',
      'Sube la cadera hasta que el tronco quede recto, apretando los glúteos.',
      'Mentón hacia el pecho; baja despacio.'],
  },
};

// Demostración de un ejercicio (solo los precargados la tienen).
export function demoFor(exercise) {
  if (!exercise || exercise.custom) return null;
  const key = String(exercise.id || '').replace(/^ex_/, '');
  const d = DEMOS[key];
  return d ? { key, ...d } : null;
}
