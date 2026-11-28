import type { components } from '../api/esquema';

export type TipoSintoma = components['schemas']['TipoSintoma'];
export type Intensidade = components['schemas']['Sintoma']['intensidade'];

/** Sintomas que a família anota; o app não diagnostica. */
export const SINTOMAS: { valor: TipoSintoma; rotulo: string }[] = [
  { valor: 'VOMITO', rotulo: 'Vômito' },
  { valor: 'DIARREIA', rotulo: 'Diarreia' },
  { valor: 'COCEIRA', rotulo: 'Coceira' },
  { valor: 'FALTA_DE_APETITE', rotulo: 'Sem apetite' },
  { valor: 'TOSSE', rotulo: 'Tosse' },
  { valor: 'ESPIRRO', rotulo: 'Espirro' },
  { valor: 'APATIA', rotulo: 'Quieto, sem energia' },
  { valor: 'MANCANDO', rotulo: 'Mancando' },
  { valor: 'OUTRO', rotulo: 'Outro' },
];

export const INTENSIDADES: { valor: Intensidade; rotulo: string }[] = [
  { valor: 'LEVE', rotulo: 'Leve' },
  { valor: 'MODERADA', rotulo: 'Moderada' },
  { valor: 'FORTE', rotulo: 'Forte' },
];

export const rotuloSintoma = (t: TipoSintoma) => SINTOMAS.find((s) => s.valor === t)?.rotulo ?? t;
