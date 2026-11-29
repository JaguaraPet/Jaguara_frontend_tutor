import createClient from 'openapi-fetch';
import { sessao } from '../sessao/sessao';
import { URL_API } from './config';
import type { paths } from './esquema';

export { URL_API };

/** Tempo máximo de uma chamada antes de avisar a pessoa, em vez de ficar carregando. */
export const LIMITE_MS = 20_000;

/**
 * Sem rede, sem resposta ou com erro inesperado, a chamada vira uma resposta de erro
 * comum (problem+json). Assim toda tela mostra a mensagem e o botão volta ao normal.
 */
export async function fetchComLimite(pedido: Request): Promise<Response> {
  try {
    return await fetch(pedido, { signal: AbortSignal.timeout(LIMITE_MS) });
  } catch (erro) {
    const tempoEsgotado = erro instanceof Error && (erro.name === 'TimeoutError' || erro.name === 'AbortError');
    const problema = {
      title: tempoEsgotado ? 'O servidor demorou para responder' : 'Sem conexão com o servidor',
      detail: tempoEsgotado
        ? 'Confira a internet e tente de novo em instantes.'
        : 'Confira se o celular está conectado à internet e tente de novo.',
      status: 503,
    };
    return new Response(JSON.stringify(problema), {
      status: 503,
      headers: { 'content-type': 'application/problem+json' },
    });
  }
}

/**
 * Cliente tipado gerado do contrato OpenAPI (JAG-95): rotas, parâmetros e respostas
 * vêm de src/api/esquema.ts, sem tipos escritos à mão.
 */
export const api = createClient<paths>({ baseUrl: URL_API, fetch: fetchComLimite });

const repetidas = new WeakSet<Request>();

api.use({
  onRequest({ request }) {
    if (sessao.accessToken) {
      request.headers.set('Authorization', `Bearer ${sessao.accessToken}`);
    }
    return request;
  },
  /** Access token vencido: renova pelo refresh token e repete a requisição uma vez. */
  async onResponse({ request, response }) {
    if (response.status !== 401 || repetidas.has(request) || !sessao.accessToken) {
      return response;
    }
    if (!(await sessao.renovar())) return response;
    const novamente = new Request(request, { headers: new Headers(request.headers) });
    novamente.headers.set('Authorization', `Bearer ${sessao.accessToken}`);
    repetidas.add(novamente);
    return fetchComLimite(novamente);
  },
});
