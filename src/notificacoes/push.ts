import Constants from 'expo-constants';
import * as Device from 'expo-device';
import {
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
  DEFAULT_ACTION_IDENTIFIER,
  AndroidImportance,
  getExpoPushTokenAsync,
  getLastNotificationResponse,
  getPermissionsAsync,
  requestPermissionsAsync,
  setNotificationCategoryAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import type { NotificationResponse } from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from '../api/cliente';
import { zerarNaoLidas } from './naoLidas';

/** Token deste aparelho registrado na API nesta sessão, para tirar na saída. */
let tokenAtual: string | null = null;

/** Id do projeto no EAS, exigido pelo Expo para gerar o token de push (JAG-212). */
export function idDoProjeto(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

let handlerPronto = false;

/** Mostra a notificação também com o app aberto (configurado uma vez, no primeiro registro). */
function prepararHandler() {
  if (handlerPronto) return;
  handlerPronto = true;
  setNotificationHandler({
    handleNotification: () =>
      Promise.resolve({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        // O número no ícone vem da contagem de não lidas (naoLidas.ts).
        shouldSetBadge: true,
      }),
  });
}

/**
 * Pede a permissão e registra o aparelho para receber push (UC-31). Em emulador, sem o
 * projeto EAS configurado ou sem permissão, não registra e devolve null: as notificações
 * continuam na lista do app.
 */
export async function registrarAparelho(): Promise<string | null> {
  const projectId = idDoProjeto();
  if (!Device.isDevice || !projectId) return null;
  prepararHandler();
  // Botão "Lembrar em 15 min" nos lembretes (a API manda categoryId "lembrete").
  await setNotificationCategoryAsync(CATEGORIA_LEMBRETE, [
    { identifier: ACAO_ADIAR, buttonTitle: 'Lembrar em 15 min', options: { opensAppToForeground: true } },
  ]).catch(() => null);
  if (Platform.OS === 'android') {
    await setNotificationChannelAsync('lembretes', {
      name: 'Lembretes do pet',
      importance: AndroidImportance.HIGH,
    });
  }
  let { status } = await getPermissionsAsync();
  if (status !== 'granted') status = (await requestPermissionsAsync()).status;
  if (status !== 'granted') return null;
  const { data: token } = await getExpoPushTokenAsync({ projectId });
  const { error } = await api.POST('/dispositivos', {
    body: { token, plataforma: Platform.OS === 'ios' ? 'ios' : 'android' },
  });
  if (error) return null;
  tokenAtual = token;
  return token;
}

export const CATEGORIA_LEMBRETE = 'lembrete';
export const ACAO_ADIAR = 'ADIAR_15';

/** "Lembrar daqui a X min": o aviso recebido volta mais tarde, pelo mesmo canal. */
export async function adiarAviso(notificacaoId: string, minutos: number): Promise<boolean> {
  const { error } = await api.POST('/notificacoes/{notificacaoId}/adiamento', {
    params: { path: { notificacaoId } },
    body: { minutos },
  });
  return !error;
}

/** Respostas já tratadas, para o mesmo toque não adiar duas vezes (ao abrir o app de novo). */
const tratadas = new Set<string>();

async function tratarResposta(r: NotificationResponse | null, aoAdiar?: (ok: boolean) => void) {
  if (!r || r.actionIdentifier !== ACAO_ADIAR) return;
  const id = (r.notification.request.content.data as { notificacaoId?: string } | undefined)?.notificacaoId;
  const chave = `${r.notification.request.identifier}:${r.actionIdentifier}`;
  if (!id || tratadas.has(chave)) return;
  tratadas.add(chave);
  const ok = await adiarAviso(id, 15);
  aoAdiar?.(ok);
}

/**
 * Ouve o toque em "Lembrar em 15 min" do push, com o app aberto ou abrindo por ele. Devolve a
 * função que para de ouvir.
 */
export function ouvirAdiamentos(aoAdiar?: (ok: boolean) => void): () => void {
  // App aberto pelo próprio botão: a resposta já chegou antes de ouvir.
  let ultima: NotificationResponse | null = null;
  try {
    ultima = getLastNotificationResponse();
  } catch {
    ultima = null;
  }
  void tratarResposta(ultima, aoAdiar).catch(() => null);
  try {
    const inscricao = addNotificationResponseReceivedListener((r) => void tratarResposta(r, aoAdiar).catch(() => null));
    return () => inscricao?.remove?.();
  } catch {
    // Sem o módulo de notificações (web ou testes): nada para ouvir.
    return () => undefined;
  }
}

/** Tira o aparelho da conta antes de sair, para o push não chegar a quem saiu. */
export async function removerAparelho(): Promise<void> {
  // Quem sai não fica com o número de avisos da conta no sino nem no ícone.
  zerarNaoLidas();
  if (!tokenAtual) return;
  const token = tokenAtual;
  tokenAtual = null;
  await api.DELETE('/dispositivos/{token}', { params: { path: { token } } }).catch(() => undefined);
}

/** Toques no aviso já tratados (o mesmo toque volta ao abrir o app de novo). */
const abertas = new Set<string>();

/**
 * Avisos que chegam e que a pessoa toca (UC-31). Chegou com o app aberto: o sino atualiza o
 * número. Tocou no aviso: ele conta como lido e o app abre a lista de notificações. Devolve a
 * função que para de ouvir.
 */
export function ouvirAvisos(eventos: {
  aoChegar: () => void;
  aoAbrir: (notificacaoId: string | undefined) => void;
}): () => void {
  const abrir = (r: NotificationResponse | null) => {
    if (!r || r.actionIdentifier !== DEFAULT_ACTION_IDENTIFIER) return;
    const chave = r.notification.request.identifier;
    if (abertas.has(chave)) return;
    abertas.add(chave);
    eventos.aoAbrir((r.notification.request.content.data as { notificacaoId?: string } | undefined)?.notificacaoId);
  };
  try {
    abrir(getLastNotificationResponse());
  } catch {
    // Sem o módulo de notificações (web ou testes).
  }
  try {
    const chegada = addNotificationReceivedListener(() => eventos.aoChegar());
    const toque = addNotificationResponseReceivedListener(abrir);
    return () => {
      chegada?.remove?.();
      toque?.remove?.();
    };
  } catch {
    return () => undefined;
  }
}
