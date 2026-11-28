import { kg } from './CurvaDePeso';

/** Período da curva: os últimos meses ou tudo. */
export type Periodo = 'tudo' | '12' | '6' | '3';

/** "4,25" ou "4.25" para 4.25; null se não for um peso. */
export const lerPeso = (texto: string) => {
  // As casas decimais são contadas no texto: 4,35 * 100 não dá 435 exato no computador.
  const limpo = texto.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(limpo)) return null;
  const n = Number(limpo);
  return n > 0 && n <= 200 ? n : null;
};

/** Diferença com sinal: "+0,2 kg", "-1 kg" ou "sem mudança". */
export function variacao(atual: number, antes: number) {
  const d = Math.round((atual - antes) * 100) / 100;
  if (d === 0) return 'sem mudança';
  return `${d > 0 ? '+' : '−'}${kg(Math.abs(d))}`;
}

/** Pesos a partir de N meses antes do último registro. */
export function noPeriodo<T extends { data: string }>(pesos: T[], periodo: Periodo): T[] {
  if (periodo === 'tudo' || pesos.length === 0) return pesos;
  const ultimo = new Date(`${pesos[pesos.length - 1].data}T12:00:00Z`);
  ultimo.setUTCMonth(ultimo.getUTCMonth() - Number(periodo));
  const corte = ultimo.toISOString().slice(0, 10);
  return pesos.filter((p) => p.data >= corte);
}
