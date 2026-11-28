import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import Suporte from '../app/suporte';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() } }));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

const aguardando = {
  id: 'c1',
  protocolo: 'SUP-20261125-AB12C',
  titulo: 'Lembrete não chegou',
  descricao: 'O lembrete do remédio não tocou.',
  status: 'AGUARDANDO_INFORMACAO',
  dataAbertura: '2026-11-25T12:00:00Z',
  respostaSuporte: 'Qual o modelo do seu celular?',
};

describe('UC-26 · Ajuda e suporte no app', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve mostrar a pergunta do suporte e enviar a resposta', async () => {
    jest.spyOn(api, 'GET').mockImplementation(() => resposta([aguardando]) as never);
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({ ...aguardando, status: 'EM_ANALISE' }) as never);
    await render(<Suporte />);
    expect(await screen.findByText('Esperando sua resposta')).toBeOnTheScreen();
    expect(screen.getAllByText('Qual o modelo do seu celular?').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByText('Responder ao suporte'));
    await fireEvent.changeText(screen.getByLabelText('Sua resposta'), 'Uso um Moto G.');
    await fireEvent.press(screen.getByText('Enviar resposta'));
    expect(post).toHaveBeenCalledWith('/chamados/{chamadoId}/complemento', {
      params: { path: { chamadoId: 'c1' } },
      body: { mensagem: 'Uso um Moto G.' },
    });
    expect(await screen.findByText('Resposta enviada. O chamado voltou para análise.')).toBeOnTheScreen();
  });

  it('deve abrir um chamado com assunto e descrição', async () => {
    jest.spyOn(api, 'GET').mockImplementation(() => resposta([]) as never);
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({ ...aguardando, status: 'ABERTO' }, 201) as never);
    await render(<Suporte />);
    await fireEvent.press(await screen.findByText('Abrir chamado'));
    await fireEvent.changeText(screen.getByLabelText('Assunto'), 'Foto não envia');
    await fireEvent.changeText(screen.getByLabelText('O que aconteceu'), 'A foto do pet fica carregando sem parar.');
    await fireEvent.press(screen.getByText('Enviar'));
    expect(post).toHaveBeenCalledWith('/chamados', {
      body: { titulo: 'Foto não envia', descricao: 'A foto do pet fica carregando sem parar.' },
    });
    expect(await screen.findByText(/SUP-20261125-AB12C aberto/)).toBeOnTheScreen();
  });
});
