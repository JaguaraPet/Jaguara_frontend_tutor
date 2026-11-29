import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import Notificacoes from '../app/notificacoes';
import { PilulaGlobal } from '../sessao/BarraGlobal';
import { quandoCurto } from './ItemAviso';
import { atualizarNaoLidas } from './naoLidas';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useFocusEffect: jest.fn(),
  useGlobalSearchParams: () => ({}),
}));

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
      caminho === '/notificacoes/nao-lidas'
        ? resposta({ total: 1 })
        : caminho === '/notificacoes'
        ? resposta([
            { id: 'n1', titulo: 'Hora do remédio de Thor', mensagem: 'Vermífugo', status: 'AGENDADA', dataProgramada: '2026-11-25T22:30:00Z' },
            { id: 'n2', titulo: 'Vacina de Thor', mensagem: 'V10 amanhã', status: 'ENVIADA', dataEnvio: '2026-11-24T12:00:00Z', lida: true },
            { id: 'n3', titulo: 'Horário alterado', mensagem: 'Banho de Thor foi para 15:00', status: 'ENVIADA', dataEnvio: '2026-11-29T12:00:00Z', lida: false },
          ])
        : resposta([{ tipoEvento: 'MEDICAMENTO', canais: ['PUSH'], antecedencias: [0], ativa: true }])) as never);
  }

  it('deve mostrar os lembretes programados e os recebidos', async () => {
    api_();
    await render(<Notificacoes />);
    expect(await screen.findByText('Hora do remédio de Thor')).toBeOnTheScreen();
    expect(screen.getByText('Vacina de Thor')).toBeOnTheScreen();
  });

  it('deve destacar o aviso novo, marcar como lido e zerar o número do sino', async () => {
    api_();
    const post = jest.spyOn(api, 'POST').mockImplementation(((caminho: string) =>
      resposta({ total: caminho === '/notificacoes/leitura' ? 0 : 0 })) as never);
    await render(<Notificacoes />);
    const nova = await screen.findByRole('button', { name: /^Horário alterado\..*Não lida$/ });
    expect(screen.getByText('Recebidos · 1 nova')).toBeOnTheScreen();
    // O aviso já lido não é botão de marcar.
    expect(screen.queryByRole('button', { name: /^Vacina de Thor/ })).toBeNull();
    await fireEvent.press(nova);
    expect(post).toHaveBeenCalledWith('/notificacoes/{notificacaoId}/leitura', { params: { path: { notificacaoId: 'n3' } } });
    expect(await screen.findByText('Recebidos')).toBeOnTheScreen();
    expect(screen.queryByText('Marcar todas como lidas')).toBeNull();
  });

  it('deve mostrar no sino quantos avisos ainda não foram abertos', async () => {
    api_();
    await render(<PilulaGlobal />);
    await atualizarNaoLidas();
    expect(await screen.findByRole('button', { name: 'Notificações, 1 não lida' })).toBeOnTheScreen();
    expect(screen.getByText('1')).toBeOnTheScreen();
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
    await fireEvent.press(await screen.findByRole('button', { name: 'Lembrar de novo em 15 min: Vacina de Thor' }));
    expect(post).toHaveBeenCalledWith('/notificacoes/{notificacaoId}/adiamento', {
      params: { path: { notificacaoId: 'n2' } },
      body: { minutos: 15 },
    });
  });
});

describe('UC-31 · Horário curto dos avisos', () => {
  it('deve dizer há quanto tempo chegou, ontem ou a data', () => {
    const agora = new Date('2026-11-29T15:00:00-03:00');
    expect(quandoCurto('2026-11-29T14:59:40-03:00', agora)).toBe('agora');
    expect(quandoCurto('2026-11-29T14:50:00-03:00', agora)).toBe('há 10 min');
    expect(quandoCurto('2026-11-29T12:13:00-03:00', agora)).toBe('há 2 h');
    expect(quandoCurto('2026-11-28T09:30:00-03:00', agora)).toBe('ontem 09:30');
    expect(quandoCurto('2026-11-25T08:00:00-03:00', agora)).toBe('25/11 08:00');
  });
});
