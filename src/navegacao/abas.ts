import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

type NomeIcone = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Abas do app do tutor (UX-01, seção 3), na ordem da dock. */
export const ABAS: { nome: string; titulo: string; icone: NomeIcone; caminho: string }[] = [
  { nome: 'index', titulo: 'Início', icone: 'home', caminho: '/' },
  { nome: 'pets', titulo: 'Pets', icone: 'paw', caminho: '/pets' },
  { nome: 'agenda', titulo: 'Agenda', icone: 'calendar-month', caminho: '/agenda' },
  { nome: 'servicos', titulo: 'Serviços', icone: 'storefront', caminho: '/servicos' },
  { nome: 'perfil', titulo: 'Perfil', icone: 'account-circle', caminho: '/perfil' },
];

/** Telas que ficam sem dock: entrada e cadastro (sem login) e conversas (a caixa de mensagem fica embaixo). */
const SEM_DOCK = [
  /^\/boas-vindas/,
  /^\/entrar/,
  /^\/cadastro/,
  /^\/recuperar-senha/,
  /^\/redefinir-senha/,
  /^\/termos-pendentes/,
  /^\/demonstracao/,
  /^\/componentes/,
  /^\/assistente/,
  /^\/chat\//,
  // Cadastros abrem como janela por cima (sem dock, como qualquer janela).
  /^\/pets\/novo$/,
  /^\/eventos\/novo$/,
  /^\/solicitar\//,
];

/** As telas das abas já têm a dock delas. */
const DAS_ABAS = new Set(ABAS.map((a) => a.caminho));

/** A tela fora das abas mostra a dock global? */
export function mostraDockGlobal(caminho: string): boolean {
  return !DAS_ABAS.has(caminho) && !SEM_DOCK.some((r) => r.test(caminho));
}

/** De que aba a tela faz parte, para a dock destacar a seção certa (-1: nenhuma). */
export function abaDaTela(caminho: string): number {
  const indice = (nome: string) => ABAS.findIndex((a) => a.nome === nome);
  if (/^\/pets\b/.test(caminho)) return indice('pets');
  if (/^\/(calendario|eventos|solicitacoes|solicitar|pagar)\b/.test(caminho)) return indice('agenda');
  if (/^\/empresa\b/.test(caminho)) return indice('servicos');
  if (/^\/(configuracoes|meus-dados|pagamentos|privacidade|pantera)\b/.test(caminho)) return indice('perfil');
  if (/^\/notificacoes\b/.test(caminho)) return indice('index');
  return -1;
}
