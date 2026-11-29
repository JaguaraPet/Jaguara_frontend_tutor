import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { fetchComLimite } from './cliente';
import { urlDaApi } from './config';

describe('endereço da API no celular', () => {
  it('garante o /v1 quando o perfil do EAS vem sem ele', () => {
    expect(urlDaApi('android', undefined, 'https://api.jaguarapet.com.br')).toBe('https://api.jaguarapet.com.br/v1');
    expect(urlDaApi('android', undefined, 'https://api.jaguarapet.com.br/')).toBe('https://api.jaguarapet.com.br/v1');
  });

  it('mantém o endereço que já tem /v1', () => {
    expect(urlDaApi('android', undefined, 'https://api.jaguarapet.com.br/v1')).toBe('https://api.jaguarapet.com.br/v1');
  });
});

describe('fetchComLimite', () => {
  const original = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = original;
  });

  it('sem conexão vira uma resposta de erro com mensagem, em vez de deixar a tela carregando', async () => {
    globalThis.fetch = jest.fn<typeof fetch>().mockRejectedValue(new TypeError('Network request failed')) as typeof fetch;
    const resposta = await fetchComLimite(new Request('https://api.jaguarapet.com.br/v1/auth/cadastro/tutor'));
    expect(resposta.status).toBe(503);
    await expect(resposta.json()).resolves.toMatchObject({ title: 'Sem conexão com o servidor' });
  });

  it('resposta normal passa direto', async () => {
    globalThis.fetch = jest.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 201 })) as typeof fetch;
    const resposta = await fetchComLimite(new Request('https://api.jaguarapet.com.br/v1/auth/cadastro/tutor'));
    expect(resposta.status).toBe(201);
  });
});
