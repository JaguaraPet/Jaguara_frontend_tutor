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
/** Datas relativas a hoje: Recentes vai até 7 dias e Antigas de 8 a 30. */
const diasAtras = (dias: number) => new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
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
            { id: 'n3', titulo: 'Horário alterado', mensagem: 'Banho de Thor foi para 15:00', status: 'ENVIADA', dataEnvio: diasAtras(1), lida: false },
            { id: 'n2', titulo: 'Vacina de Thor', mensagem: 'V10 amanhã', status: 'ENVIADA', dataEnvio: diasAtras(2), lida: true },
            { id: 'n4', titulo: 'Pedido aceito', mensagem: 'A clínica aceitou o banho', status: 'ENVIADA', dataEnvio: diasAtras(12), lida: true },
            { id: 'n1', titulo: 'Hora do remédio de Thor', mensagem: 'Vermífugo', status: 'AGENDADA', dataProgramada: diasAtras(-1) },
          ])
        : resposta([{ tipoEvento: 'MEDICAMENTO', canais: ['PUSH'], antecedencias: [0], ativa: true }])) as never);
  }

  it('deve separar os recentes, os antigos e os próximos lembretes', async () => {
    api_();
    await render(<Notificacoes />);
    expect(await screen.findByText('Vacina de Thor')).toBeOnTheScreen();
    expect(screen.getByText('Horário alterado')).toBeOnTheScreen();
    expect(screen.queryByText('Pedido aceito')).toBeNull();
    expect(screen.queryByText('Hora do remédio de Thor')).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'Antigas' }));
    expect(await screen.findByText('Pedido aceito')).toBeOnTheScreen();
    expect(screen.getByText(/apagados sozinhos/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('tab', { name: 'Próximos' }));
    expect(await screen.findByText('Hora do remédio de Thor')).toBeOnTheScreen();
  });

  it('deve apagar um aviso e depois todos os lidos', async () => {
    api_();
    const del = jest.spyOn(api, 'DELETE').mockImplementation(((caminho: string) =>
      resposta(caminho === '/notificacoes/lidas' ? { total: 1, apagadas: 1 } : { total: 1 })) as never);
    // O sino já tem o número do aviso novo, como quando o app abre.
    await atualizarNaoLidas();
    await render(<Notificacoes />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar o aviso: Vacina de Thor' }));
    expect(del).toHaveBeenCalledWith('/notificacoes/{notificacaoId}', { params: { path: { notificacaoId: 'n2' } } });
    expect(screen.queryByText('Vacina de Thor')).toBeNull();
    await fireEvent.press(screen.getByText('Apagar as lidas'));
    expect(del).toHaveBeenLastCalledWith('/notificacoes/lidas');
    // Sem aviso lido na lista, o botão some; o aviso novo continua.
    expect(screen.queryByText('Apagar as lidas')).toBeNull();
    expect(screen.getByText('Horário alterado')).toBeOnTheScreen();
  });

  it('deve trazer o aviso de volta quando a API não apaga', async () => {
    api_();
    jest.spyOn(api, 'DELETE').mockImplementation(() => resposta({ title: 'Fora do ar' }, 503) as never);
    await render(<Notificacoes />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar o aviso: Vacina de Thor' }));
    expect(await screen.findByText('Vacina de Thor')).toBeOnTheScreen();
  });

  it('deve destacar o aviso novo, marcar como lido e zerar o número do sino', async () => {
    api_();
    const post = jest.spyOn(api, 'POST').mockImplementation(((caminho: string) =>
      resposta({ total: caminho === '/notificacoes/leitura' ? 0 : 0 })) as never);
    await render(<Notificacoes />);
    const nova = await screen.findByRole('button', { name: /^Horário alterado\..*Não lida$/ });
    expect(screen.getByRole('tab', { name: 'Recentes, 1' })).toBeOnTheScreen();
    // O aviso já lido não é botão de marcar.
    expect(screen.queryByRole('button', { name: /^Vacina de Thor/ })).toBeNull();
    await fireEvent.press(nova);
    expect(post).toHaveBeenCalledWith('/notificacoes/{notificacaoId}/leitura', { params: { path: { notificacaoId: 'n3' } } });
    expect(await screen.findByRole('tab', { name: 'Recentes' })).toBeOnTheScreen();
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
    await fireEvent.press(await screen.findByRole('tab', { name: 'Preferências' }));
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
    await fireEvent.press(await screen.findByRole('tab', { name: 'Preferências' }));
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
    await fireEvent.press(await screen.findByRole('tab', { name: 'Preferências' }));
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
