import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { api, ESPERAS_MS, fetchComLimite, LIMITE_MS } from './cliente';
import { urlDaApi } from './config';
import { sessao } from '../sessao/sessao';

describe('endereço da API no celular', () => {
  it('garante o /v1 quando o perfil do EAS vem sem ele', () => {
    expect(urlDaApi('android', undefined, 'https://api.jaguarapet.com.br')).toBe('https://api.jaguarapet.com.br/v1');
    expect(urlDaApi('android', undefined, 'https://api.jaguarapet.com.br/')).toBe('https://api.jaguarapet.com.br/v1');
  });

  it('mantém o endereço que já tem /v1', () => {
    expect(urlDaApi('android', undefined, 'https://api.jaguarapet.com.br/v1')).toBe('https://api.jaguarapet.com.br/v1');
  });
});

// As falhas de rede vão para o log (console.warn); nos testes, sem poluir a saída.
beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.restoreAllMocks();
});

describe('fetchComLimite', () => {
  const original = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = original;
  });

  it('sem conexão vira uma resposta de erro com mensagem, em vez de deixar a tela carregando', async () => {
    const chamadas = jest.fn<typeof fetch>().mockRejectedValue(new TypeError('Network request failed'));
    globalThis.fetch = chamadas as typeof fetch;
    const resposta = await fetchComLimite(
      new Request('https://api.jaguarapet.com.br/v1/auth/cadastro/tutor', { method: 'POST', body: '{}' }),
    );
    expect(resposta.status).toBe(503);
    // A pessoa vê o que fazer, sem o erro técnico do celular.
    await expect(resposta.json()).resolves.toEqual({
      title: 'Sem conexão com o servidor',
      detail: 'Confira se o celular está conectado à internet e tente de novo.',
      status: 503,
    });
    // Um POST que pode ter chegado ao servidor não é repetido.
    expect(chamadas).toHaveBeenCalledTimes(1);
  });

  it('foto enviada logo depois da galeria: nome do servidor não resolveu, tenta de novo com a mesma foto', async () => {
    jest.useFakeTimers();
    try {
      const corpos: string[] = [];
      const chamadas = jest
        .fn<typeof fetch>()
        .mockImplementationOnce(async () => {
          throw new Error('fetch failed: java.net.UnknownHostException: Unable to resolve host "api.jaguarapet.com.br"');
        })
        .mockImplementation(async (entrada) => {
          corpos.push(await (entrada as Request).text());
          return new Response('{}', { status: 201 });
        });
      globalThis.fetch = chamadas as typeof fetch;
      const pendente = fetchComLimite(
        new Request('https://api.jaguarapet.com.br/v1/pets/p1/foto', { method: 'POST', body: 'bytes-da-foto' }),
      );
      await jest.advanceTimersByTimeAsync(ESPERAS_MS[0]);
      const resposta = await pendente;
      expect(resposta.status).toBe(201);
      expect(chamadas).toHaveBeenCalledTimes(2);
      expect(corpos).toEqual(['bytes-da-foto']);
    } finally {
      jest.useRealTimers();
    }
  });

  it('consulta repete em qualquer falha de rede e desiste depois das tentativas', async () => {
    jest.useFakeTimers();
    try {
      const chamadas = jest.fn<typeof fetch>().mockRejectedValue(new TypeError('Network request failed'));
      globalThis.fetch = chamadas as typeof fetch;
      const pendente = fetchComLimite(new Request('https://api.jaguarapet.com.br/v1/pets'));
      for (const ms of ESPERAS_MS) await jest.advanceTimersByTimeAsync(ms);
      const resposta = await pendente;
      expect(resposta.status).toBe(503);
      expect(chamadas).toHaveBeenCalledTimes(ESPERAS_MS.length + 1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('resposta normal passa direto', async () => {
    globalThis.fetch = jest.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 201 })) as typeof fetch;
    const resposta = await fetchComLimite(new Request('https://api.jaguarapet.com.br/v1/auth/cadastro/tutor'));
    expect(resposta.status).toBe(201);
  });

  it('servidor que não responde vira erro depois do limite, mesmo sem AbortSignal.timeout', async () => {
    jest.useFakeTimers();
    const semTimeout = AbortSignal.timeout;
    // Alguns Android não têm AbortSignal.timeout.
    (AbortSignal as unknown as { timeout?: unknown }).timeout = undefined;
    try {
      globalThis.fetch = jest.fn<typeof fetch>().mockReturnValue(new Promise<Response>(() => {})) as typeof fetch;
      const pendente = fetchComLimite(new Request('https://api.jaguarapet.com.br/v1/auth/cadastro/tutor'));
      jest.advanceTimersByTime(LIMITE_MS);
      const resposta = await pendente;
      expect(resposta.status).toBe(503);
      await expect(resposta.json()).resolves.toMatchObject({ title: 'O servidor demorou para responder' });
    } finally {
      AbortSignal.timeout = semTimeout;
      jest.useRealTimers();
    }
  });
});

describe('api', () => {
  const original = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = original;
  });

  it('nunca rejeita: erro ao ler a resposta vira erro com mensagem para a tela', async () => {
    globalThis.fetch = jest.fn<typeof fetch>().mockResolvedValue(
      new Response('{quebrado', { status: 201, headers: { 'content-type': 'application/json' } }),
    ) as typeof fetch;
    const { error } = await api.POST('/auth/cadastro/tutor', {
      body: { nome: 'Ana', cpf: '12345678909', email: 'ana@exemplo.com', senha: 'senha1234', aceiteTermos: true },
    });
    expect(error).toMatchObject({ title: 'Não foi possível falar com o servidor' });
  });

  it('aceita a resposta do fetch do Android, que não é instância da classe Response global', async () => {
    // Como no APK: um objeto com a cara de Response, mas de outra classe.
    const respostaDoAndroid = () => {
      const r = new Response(JSON.stringify({ id: 'u1' }), { status: 201, headers: { 'content-type': 'application/json' } });
      return {
        ok: r.ok,
        status: r.status,
        statusText: r.statusText,
        headers: r.headers,
        url: r.url,
        text: () => r.text(),
        json: () => r.json(),
        clone: () => r.clone(),
      } as unknown as Response;
    };
    globalThis.fetch = jest.fn<typeof fetch>().mockImplementation(async () => respostaDoAndroid()) as typeof fetch;
    const { data, error } = await api.POST('/auth/cadastro/tutor', {
      body: { nome: 'Ana', cpf: '12345678909', email: 'ana@exemplo.com', senha: 'senha1234', aceiteTermos: true },
    });
    expect(error).toBeUndefined();
    expect(data).toMatchObject({ id: 'u1' });
  });

  it('login vencido ao salvar: renova e repete o pedido com os mesmos dados', async () => {
    let token = 'velho';
    const getter = jest.spyOn(sessao, 'accessToken', 'get').mockImplementation(() => token);
    const renovar = jest.spyOn(sessao, 'renovar').mockImplementation(() => {
      token = 'novo';
      return Promise.resolve(true);
    });
    const vistos: { auth: string; corpo: string }[] = [];
    globalThis.fetch = jest.fn<typeof fetch>().mockImplementation(async (entrada) => {
      const r = entrada as Request;
      vistos.push({ auth: r.headers.get('Authorization') ?? '', corpo: await r.text() });
      return vistos.length === 1
        ? new Response(JSON.stringify({ title: 'Sessão expirada', status: 401 }), { status: 401, headers: { 'content-type': 'application/problem+json' } })
        : new Response(JSON.stringify({ id: 'e1' }), { status: 201, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    const { data, error } = await api.POST('/pets/{petId}/eventos', {
      params: { path: { petId: 'p1' } },
      body: { titulo: 'Banho', tipo: 'BANHO_TOSA', dataHoraInicio: '2026-12-01T13:00:00.000Z' },
    });
    getter.mockRestore();
    renovar.mockRestore();
    expect(error).toBeUndefined();
    expect(data).toMatchObject({ id: 'e1' });
    expect(vistos.map((v) => v.auth)).toEqual(['Bearer velho', 'Bearer novo']);
    expect(vistos[1].corpo).toBe(vistos[0].corpo);
    expect(JSON.parse(vistos[1].corpo)).toMatchObject({ titulo: 'Banho' });
  });
});
