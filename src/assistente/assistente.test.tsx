import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { api } from '../api/cliente';
import Assistente, { SUGESTOES, textoSimples } from '../app/assistente';
import Pantera from '../app/pantera';
import { sessao } from '../sessao/sessao';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

describe('PANTERA e assistente virtual no app (UC-43)', () => {
  beforeEach(() => {
    jest.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 't1',
      tipo: 'TUTOR',
      perfil: 'Tutor',
      permissoes: [],
    });
  });

  afterEach(async () => {
    await cleanup();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('CT-43-02: deve oferecer o PANTERA a quem não assina', async () => {
    jest
      .spyOn(api, 'POST')
      .mockImplementation(() => resposta({ codigo: 'RN25_ASSINATURA_PANTERA' }, 402) as never);
    jest.spyOn(api, 'GET').mockImplementation(() => resposta({ itens: [], total: 0 }));
    await render(<Assistente />);
    expect(await screen.findByText('Recurso do plano PANTERA')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tornar-se membro' }));
    expect(router.push).toHaveBeenCalledWith('/pantera');
  });

  it('deve enviar a pergunta e mostrar a resposta do assistente quando ela chega', async () => {
    jest.useFakeTimers();
    const aviso = { id: 'm0', conteudo: 'Olá! Sou o assistente.', remetenteId: null, dataHoraEnvio: '2026-11-21T12:00:00Z' };
    const pergunta = { id: 'm1', conteudo: 'Quantos passeios?', remetenteId: 't1', dataHoraEnvio: '2026-11-21T12:01:00Z' };
    const resposta2 = { id: 'm2', conteudo: 'Passeios diários ajudam.', remetenteId: null, dataHoraEnvio: '2026-11-21T12:01:05Z' };
    jest.spyOn(api, 'POST').mockImplementation(((caminho: string) =>
      caminho === '/conversas' ? resposta({ id: 'c1' }, 201) : resposta(pergunta, 201)) as never);
    const historicos = [[aviso], [pergunta, aviso]];
    const get = jest.spyOn(api, 'GET').mockImplementation(((caminho: string) =>
      caminho === '/pets'
        ? resposta({ itens: [], total: 0 })
        : resposta(historicos.shift() ?? [resposta2, pergunta, aviso])) as never);
    await render(<Assistente />);
    expect(await screen.findByText('Olá! Sou o assistente.')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Sua pergunta'), 'Quantos passeios?');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar' }));
    expect(await screen.findByText('A Pantera está respondendo…')).toBeOnTheScreen();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3500);
    });
    expect(await screen.findByText('Passeios diários ajudam.')).toBeOnTheScreen();
    expect(get).toHaveBeenCalledTimes(4);
  });

  it('deve assinar só um mês e pagar na página do Mercado Pago', async () => {
    jest
      .spyOn(api, 'GET')
      .mockImplementation(() => resposta({ plano: 'GRATUITO', vigente: false, precoMensal: 14.9 }));
    const post = jest.spyOn(api, 'POST').mockImplementation(((caminho: string) =>
      caminho === '/assinaturas'
        ? resposta({ id: 'as1', status: 'PENDENTE' }, 201)
        : resposta({ id: 'p1', status: 'ACEITO', valor: 14.9 }, 201)) as never);
    await render(<Pantera />);
    expect(await screen.findByText('R$ 14,90 por mês')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Pagar só este mês' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Pagar R$ 14,90' }));
    expect(post).toHaveBeenLastCalledWith('/pagamentos', { body: { assinaturaId: 'as1' } });
    expect(await screen.findByText('Pagamento confirmado')).toBeOnTheScreen();
  });

  it('deve ligar a renovação automática no cartão', async () => {
    jest
      .spyOn(api, 'GET')
      .mockImplementationOnce(() => resposta({ plano: 'GRATUITO', vigente: false, precoMensal: 14.9 }))
      .mockImplementation(() =>
        resposta({
          plano: 'PANTERA',
          vigente: true,
          precoMensal: 14.9,
          assinatura: { id: 'as1', status: 'ATIVA', dataFim: '2026-12-25', renovacaoAutomatica: true },
        }),
      );
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({ ativa: true }, 201) as never);
    await render(<Pantera />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Renovar sozinho no cartão' }));
    expect(post).toHaveBeenCalledWith('/assinaturas/automatica');
    expect(await screen.findByText(/Renova sozinho no cartão/)).toBeOnTheScreen();
  });

  it('deve sugerir três perguntas curtas e enviar a escolhida com um toque', async () => {
    const aviso = { id: 'm0', conteudo: 'Olá! Sou o assistente.', remetenteId: null, dataHoraEnvio: '2026-11-21T12:00:00Z' };
    const post = jest.spyOn(api, 'POST').mockImplementation(((caminho: string) =>
      caminho === '/conversas'
        ? resposta({ id: 'c1' }, 201)
        : resposta({ id: 'm1', conteudo: SUGESTOES[1], remetenteId: 't1', dataHoraEnvio: '2026-11-21T12:01:00Z' }, 201)) as never);
    jest.spyOn(api, 'GET').mockImplementation(((caminho: string) =>
      caminho === '/pets' ? resposta({ itens: [], total: 0 }) : resposta([aviso])) as never);
    await render(<Assistente />);
    expect(await screen.findByText('Olá! Sou o assistente.')).toBeOnTheScreen();
    for (const s of SUGESTOES) expect(screen.getByRole('button', { name: s })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: SUGESTOES[1] }));
    expect(post).toHaveBeenCalledWith('/conversas/{conversaId}/mensagens', {
      params: { path: { conversaId: 'c1' } },
      body: { conteudo: SUGESTOES[1] },
    });
    expect(screen.queryByRole('button', { name: SUGESTOES[0] })).toBeNull();
  });

  it('deve abrir a conversa sobre todos os pets e trocar para um pet escolhido', async () => {
    const pets = [
      { id: 'p1', nome: 'Bento', status: 'ATIVO' },
      { id: 'p2', nome: 'Luna', status: 'ATIVO' },
    ];
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({ id: 'c1' }, 201) as never);
    jest.spyOn(api, 'GET').mockImplementation(((caminho: string) =>
      caminho === '/pets'
        ? resposta({ itens: pets, total: 2 })
        : resposta([{ id: 'm0', conteudo: '**Olá!** Sou o assistente.', remetenteId: null, dataHoraEnvio: '2026-11-21T12:00:00Z' }])) as never);
    await render(<Assistente />);
    expect(await screen.findByText('Olá! Sou o assistente.')).toBeOnTheScreen();
    // Começa em "Todos": a conversa sem pet, em que a Pantera recebe o contexto de cada um.
    expect(post).toHaveBeenCalledWith('/conversas', { body: { tipo: 'ASSISTENTE_VIRTUAL' } });
    await fireEvent.press(screen.getByRole('radio', { name: 'Luna' }));
    expect(await screen.findByText('Olá! Sou o assistente.')).toBeOnTheScreen();
    expect(post).toHaveBeenLastCalledWith('/conversas', { body: { tipo: 'ASSISTENTE_VIRTUAL', petId: 'p2' } });
  });

  it('deve tirar a marcação de Markdown da resposta', () => {
    expect(textoSimples('**Cães:**\n* maçã\n## Evite')).toBe('Cães:\n- maçã\nEvite');
  });
});
