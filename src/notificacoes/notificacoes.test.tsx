import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import Notificacoes from '../app/notificacoes';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() } }));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

describe('UC-31 · Notificações no app', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  function api_() {
    jest.spyOn(api, 'GET').mockImplementation(((caminho: string) =>
      caminho === '/notificacoes'
        ? resposta([
            { id: 'n1', titulo: 'Hora do remédio de Thor', mensagem: 'Vermífugo', status: 'AGENDADA', dataProgramada: '2026-11-25T22:30:00Z' },
            { id: 'n2', titulo: 'Vacina de Thor', mensagem: 'V10 amanhã', status: 'ENVIADA', dataEnvio: '2026-11-24T12:00:00Z' },
          ])
        : resposta([{ tipoEvento: 'MEDICAMENTO', canais: ['PUSH'], antecedencias: [0], ativa: true }])) as never);
  }

  it('deve mostrar os lembretes programados e os recebidos', async () => {
    api_();
    await render(<Notificacoes />);
    expect(await screen.findByText('Hora do remédio de Thor')).toBeOnTheScreen();
    expect(screen.getByText('Vacina de Thor')).toBeOnTheScreen();
  });

  it('CT-31-01: deve avisar 30 minutos antes e também na hora, no celular e por e-mail', async () => {
    api_();
    const put = jest.spyOn(api, 'PUT').mockImplementation(() => resposta({}) as never);
    await render(<Notificacoes />);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Preferências' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: '30 min antes' }));
    expect(put).toHaveBeenLastCalledWith('/notificacoes/configuracoes/{tipoEvento}', {
      params: { path: { tipoEvento: 'MEDICAMENTO' } },
      body: { canais: ['PUSH'], antecedencias: [30, 0], ativa: true },
    });
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Por e-mail' }));
    expect(put).toHaveBeenLastCalledWith('/notificacoes/configuracoes/{tipoEvento}', {
      params: { path: { tipoEvento: 'MEDICAMENTO' } },
      body: { canais: ['PUSH', 'EMAIL'], antecedencias: [30, 0], ativa: true },
    });
    expect(screen.getByRole('checkbox', { name: 'No celular' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Por e-mail' })).toBeChecked();
  });

  it('deve aceitar um tempo próprio e não deixar sem nenhum jeito de receber', async () => {
    api_();
    const put = jest.spyOn(api, 'PUT').mockImplementation(() => resposta({}) as never);
    await render(<Notificacoes />);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Preferências' }));
    await fireEvent.press(screen.getByText('Outro tempo'));
    await fireEvent.changeText(screen.getByLabelText('Quanto antes'), '45');
    await fireEvent.press(screen.getByText('Adicionar aviso'));
    expect(put).toHaveBeenLastCalledWith('/notificacoes/configuracoes/{tipoEvento}', {
      params: { path: { tipoEvento: 'MEDICAMENTO' } },
      body: { canais: ['PUSH'], antecedencias: [45, 0], ativa: true },
    });
    expect(screen.getByRole('checkbox', { name: '45 min antes' })).toBeChecked();
    put.mockClear();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'No celular' }));
    expect(put).not.toHaveBeenCalled();
  });

  it('deve voltar a preferência quando a API recusa e desligar sem o botão de alavanca', async () => {
    api_();
    const put = jest.spyOn(api, 'PUT').mockImplementation(() => resposta({ title: 'Não foi possível salvar' }, 503) as never);
    await render(<Notificacoes />);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Preferências' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Por e-mail' }));
    expect(await screen.findByRole('checkbox', { name: 'Por e-mail' })).not.toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Não avisar' }));
    expect(put).toHaveBeenLastCalledWith('/notificacoes/configuracoes/{tipoEvento}', {
      params: { path: { tipoEvento: 'MEDICAMENTO' } },
      body: { canais: ['PUSH'], antecedencias: [0], ativa: false },
    });
  });

  it('deve adiar um aviso recebido para daqui a 15 minutos', async () => {
    api_();
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({ id: 'n3', status: 'AGENDADA' }, 201) as never);
    await render(<Notificacoes />);
    await fireEvent.press(await screen.findByText('Em 15 min'));
    expect(post).toHaveBeenCalledWith('/notificacoes/{notificacaoId}/adiamento', {
      params: { path: { notificacaoId: 'n2' } },
      body: { minutos: 15 },
    });
  });
});
