/** Telas do começo (antes de entrar) e de fluxo obrigatório: sem histórico, não têm para onde voltar. */
const SEM_VOLTAR = new Set([
  '/',
  '/boas-vindas',
  '/entrar',
  '/cadastro',
  '/cadastro-social',
  '/recuperar-senha',
  '/redefinir-senha',
  '/demonstracao',
  '/termos-pendentes',
]);

/** Telas que se abrem a partir do Perfil. */
const DO_PERFIL = new Set(['/meus-dados', '/configuracoes', '/pagamentos', '/pantera', '/privacidade', '/calendario']);

/** Caminhos que existem como tela, para o voltar não cair numa rota vazia. */
const TELAS_PAI = [/^\/pets$/, /^\/pets\/[^/]+$/, /^\/solicitacoes$/];

/**
 * Para onde o voltar leva quando não há tela anterior no histórico: na web, depois de recarregar a
 * página ou abrir um link direto. Sobe um nível pelo endereço (o álbum volta para o pet); se esse
 * nível não for uma tela, vai para o Perfil ou o Início. `null` quando a tela não tem voltar.
 */
export function destinoDoVoltar(caminho: string): string | null {
  const limpo = caminho.replace(/\/+$/, '') || '/';
  if (SEM_VOLTAR.has(limpo)) return null;
  if (DO_PERFIL.has(limpo)) return '/perfil';
  const pai = limpo.slice(0, limpo.lastIndexOf('/')) || '/';
  return TELAS_PAI.some((tela) => tela.test(pai)) ? pai : '/';
}
