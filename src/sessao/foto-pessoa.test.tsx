import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import { enviarFotoDaConta, FotoPessoa } from './FotoPessoa';

type Qualquer = Awaited<ReturnType<typeof api.POST>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

describe('Foto de perfil', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve mostrar a foto da pessoa ou, sem foto, a inicial do nome', async () => {
    await render(<FotoPessoa nome="Pedro" fotoUrl="https://s3/pedro.jpg" />);
    expect(screen.getByLabelText('Foto de Pedro')).toBeTruthy();
    await cleanup();
    await render(<FotoPessoa nome="Lia" />);
    expect(screen.getByLabelText('Lia, sem foto')).toBeTruthy();
    expect(screen.getByText('L')).toBeTruthy();
  });

  it('deve pedir a URL e enviar a foto, e desfazer quando o envio falha', async () => {
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({ urlEnvio: 'https://s3/envio' }, 201) as never);
    const del = jest.spyOn(api, 'DELETE').mockImplementation(() => resposta(undefined, 204) as never);
    const ok = jest.fn(async (url: string | URL | Request) =>
      String(url).startsWith('file:') ? new Response('img') : new Response(null, { status: 200 }),
    ) as unknown as typeof fetch;
    expect(await enviarFotoDaConta({ uri: 'file:///eu.jpg', name: 'eu.jpg', size: 10, mimeType: 'image/jpeg' }, ok)).toBeNull();
    expect(post).toHaveBeenCalledWith('/conta/foto', { body: { nomeArquivo: 'eu.jpg', tamanhoBytes: 10 } });
    expect(del).not.toHaveBeenCalled();

    const falha = jest.fn(async (url: string | URL | Request) =>
      String(url).startsWith('file:') ? new Response('img') : new Response(null, { status: 500 }),
    ) as unknown as typeof fetch;
    expect(await enviarFotoDaConta({ uri: 'file:///eu.jpg', name: 'eu.jpg', size: 10 }, falha)).toMatch(/Não foi possível/);
    expect(del).toHaveBeenCalledWith('/conta/foto');
    expect(await enviarFotoDaConta({ uri: 'file:///x.jpg', name: 'x.jpg', size: 9 * 1024 * 1024 })).toBe('A foto passa de 8 MB.');
  });
});
