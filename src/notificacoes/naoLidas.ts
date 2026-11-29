import { setBadgeCountAsync } from 'expo-notifications';
import { useSyncExternalStore } from 'react';
import { api } from '../api/cliente';

/**
 * Avisos recebidos e ainda não abertos (UC-31): o número do sino e do ícone do app. Fica guardado
 * aqui para todas as telas mostrarem o mesmo número sem buscar cada uma por conta própria.
 */
let total = 0;
const ouvintes = new Set<(n: number) => void>();

function definir(n: number) {
  total = Math.max(0, n);
  ouvintes.forEach((avisar) => avisar(total));
  // Número no ícone do app (onde o aparelho mostra); na web e nos testes não faz nada.
  try {
    void setBadgeCountAsync(total).catch(() => false);
  } catch {
    // Sem o módulo de notificações.
  }
}

/** Busca de novo na API: ao abrir o app, ao voltar para ele e quando chega um push. */
export async function atualizarNaoLidas(): Promise<number> {
  const { data } = await api.GET('/notificacoes/nao-lidas');
  if (typeof data?.total === 'number') definir(data.total);
  return total;
}

/** Abre um aviso: sai da contagem. */
export async function marcarLida(notificacaoId: string): Promise<boolean> {
  const { data, error } = await api.POST('/notificacoes/{notificacaoId}/leitura', {
    params: { path: { notificacaoId } },
  });
  if (typeof data?.total === 'number') definir(data.total);
  return !error;
}

/** "Marcar todas como lidas": o sino fica zerado. */
export async function marcarTodasLidas(): Promise<boolean> {
  const { data, error } = await api.POST('/notificacoes/leitura');
  if (typeof data?.total === 'number') definir(data.total);
  return !error;
}

/** Saiu da conta: o número some do sino e do ícone. */
export function zerarNaoLidas() {
  definir(0);
}

/** O número atual, que muda sozinho quando outra tela marca como lido ou chega um aviso. */
export function useNaoLidas(): number {
  return useSyncExternalStore(
    (mudou) => {
      ouvintes.add(mudou);
      return () => {
        ouvintes.delete(mudou);
      };
    },
    () => total,
  );
}
