/** Contas do passeio no app: distância, tempo e ritmo, para mostrar enquanto anda. */

export type Ponto = [number, number];

const RAIO_TERRA_M = 6_371_000;
const rad = (g: number) => (g * Math.PI) / 180;

/** Distância em metros entre dois pontos (haversine). */
export function distancia(a: Ponto, b: Ponto): number {
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * RAIO_TERRA_M * Math.asin(Math.sqrt(h));
}

/** Soma do trajeto, ignorando saltos impossíveis a pé (mais de 200 m de uma vez: erro do GPS). */
export function distanciaDoTrajeto(trajeto: Ponto[]): number {
  let total = 0;
  for (let i = 1; i < trajeto.length; i++) {
    const d = distancia(trajeto[i - 1], trajeto[i]);
    if (d <= 200) total += d;
  }
  return total;
}

/** "1,35 km" ou "850 m". */
export const km = (metros: number) =>
  metros >= 1000 ? `${(metros / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km` : `${Math.round(metros)} m`;

/** "12:05" (minutos:segundos) ou "1:02:05". */
export function tempo(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Ritmo "12 min/km"; vazio com menos de 50 m andados. */
export function ritmo(segundos: number, metros: number): string {
  if (metros < 50) return '';
  return `${Math.round(segundos / 60 / (metros / 1000))} min/km`;
}

/** "45 min" ou "1 h 20 min", para os totais da semana. */
export function duracaoCurta(segundos: number): string {
  const min = Math.round(segundos / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
}
