import createClient from 'openapi-fetch';
import { sessao } from '../sessao/sessao';
import { URL_API } from './config';
import type { paths } from './esquema';

export { URL_API };

/** Tempo máximo de uma chamada antes de avisar a pessoa, em vez de ficar carregando. */
export const LIMITE_MS = 20_000;

function problema(title: string, detail: string): Response {
  return new Response(JSON.stringify({ title, detail, status: 503 }), {
    status: 503,
    headers: { 'content-type': 'application/problem+json' },
  });
}

const SEM_CONEXAO = 'Sem conexão com o servidor';
const DEMOROU = 'O servidor demorou para responder';

/**
 * Sem rede, sem resposta ou com erro inesperado, a chamada vira uma resposta de erro
 * comum (problem+json). Assim toda tela mostra a mensagem e o botão volta ao normal.
 * O limite de tempo usa um cronômetro próprio, porque nem todo Android tem AbortSignal.timeout.
 */
export async function fetchComLimite(pedido: Request): Promise<Response> {
  const controle = typeof AbortController === 'function' ? new AbortController() : undefined;
  let cronometro: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<Response>((resolver) => {
    cronometro = setTimeout(() => {
      controle?.abort();
      resolver(problema(DEMOROU, 'Confira a internet e tente de novo em instantes.'));
    }, LIMITE_MS);
  });
  const chamada = (async () => {
    try {
      return await fetch(pedido, controle ? { signal: controle.signal } : undefined);
    } catch (erro) {
      return problema(SEM_CONEXAO, `Confira se o celular está conectado à internet e tente de novo. (${descrever(erro)})`);
    }
  })();
  try {
    return await Promise.race([chamada, limite]);
  } finally {
    clearTimeout(cronometro);
  }
}

/** A resposta como instância da classe Response global, que o openapi-fetch exige ao trocar a resposta. */
export async function comoResponse(r: {
  text(): Promise<string>;
  status: number;
  statusText: string;
  headers: Headers;
}): Promise<Response> {
  if (r instanceof Response) return r;
  return new Response(await r.text(), { status: r.status, statusText: r.statusText, headers: r.headers });
}

function descrever(erro: unknown): string {
  return erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro);
}

/**
 * Cliente tipado gerado do contrato OpenAPI (JAG-95): rotas, parâmetros e respostas
 * vêm de src/api/esquema.ts, sem tipos escritos à mão.
 */
const bruto = createClient<paths>({ baseUrl: URL_API, fetch: fetchComLimite });

const repetidas = new WeakSet<Request>();
/**
 * Cópia de cada pedido antes de ir para a rede: o fetch consome o corpo (os dados do formulário),
 * e sem a cópia não daria para repetir o pedido depois de renovar o login.
 */
const copias = new WeakMap<Request, Request>();

bruto.use({
  onRequest({ request }) {
    if (sessao.accessToken) {
      request.headers.set('Authorization', `Bearer ${sessao.accessToken}`);
      if (!repetidas.has(request)) {
        try {
          copias.set(request, request.clone());
        } catch {
          // Sem cópia: a repetição usa o próprio pedido (sem corpo, funciona igual).
        }
      }
    }
    return request;
  },
  /**
   * Access token vencido: renova pelo refresh token e repete a requisição uma vez.
   * Sem mudança, não devolve nada: no Android a resposta do fetch não é instância da classe
   * Response global, e o openapi-fetch recusava a mesma resposta devolvida ("onResponse: must
   * return new Response()"), o que travava o criar conta e qualquer outra chamada.
   */
  async onResponse({ request, response }) {
    if (response.status !== 401 || repetidas.has(request) || !sessao.accessToken) {
      return undefined;
    }
    if (!(await sessao.renovar())) return undefined;
    try {
      const base = copias.get(request) ?? request;
      const novamente = new Request(base, { headers: new Headers(base.headers) });
      novamente.headers.set('Authorization', `Bearer ${sessao.accessToken}`);
      repetidas.add(novamente);
      return comoResponse(await fetchComLimite(novamente));
    } catch {
      return undefined;
    }
  },
});

type Cliente = typeof bruto;
const METODOS = ['GET', 'PUT', 'POST', 'DELETE', 'OPTIONS', 'HEAD', 'PATCH', 'TRACE', 'request'] as const;

/**
 * Nenhuma chamada rejeita: se algo falhar antes ou depois da rede (montar o pedido, ler a
 * resposta), a tela recebe um erro com mensagem, e o botão nunca fica carregando para sempre.
 */
function blindar(cliente: Cliente): Cliente {
  const blindado = { ...cliente } as Record<string, unknown>;
  for (const metodo of METODOS) {
    const original = cliente[metodo] as (...args: unknown[]) => Promise<unknown>;
    blindado[metodo] = async (...args: unknown[]) => {
      try {
        return await original(...args);
      } catch (erro) {
        return {
          error: { title: 'Não foi possível falar com o servidor', detail: `Tente de novo em instantes. (${descrever(erro)})` },
          response: undefined,
        };
      }
    };
  }
  return blindado as unknown as Cliente;
}

export const api = blindar(bruto);
