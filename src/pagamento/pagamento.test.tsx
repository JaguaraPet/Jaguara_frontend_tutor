import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { api } from '../api/cliente';
import Pagar from '../app/pagar/[agendamentoId]';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({ agendamentoId: 'a1', servico: 'Banho', valor: '60' }),
}));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'dismiss' })) }));

type Qualquer = Awaited<ReturnType<typeof api.POST>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

describe('UC-44 · Pagar pelo Mercado Pago no app', () => {
  afterEach(async () => {
    await cleanup();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('CT-44-01: deve abrir a página do Mercado Pago e confirmar quando o pagamento chega', async () => {
    jest.useFakeTimers();
    const post = jest.spyOn(api, 'POST').mockImplementation(
      () =>
        resposta(
          { id: 'pg1', status: 'PENDENTE', metodo: 'MERCADO_PAGO', valor: 60, urlPagamento: 'https://mp/checkout/1' },
          201,
        ) as never,
    );
    const get = jest
      .spyOn(api, 'GET')
      .mockImplementationOnce(() => resposta({ id: 'pg1', status: 'PENDENTE', valor: 60 }) as never)
      .mockImplementation(() => resposta({ id: 'pg1', status: 'ACEITO', metodo: 'PIX', valor: 60 }) as never);
    await render(<Pagar />);
    await fireEvent.press(screen.getByRole('button', { name: 'Pagar R$ 60,00' }));
    expect(post).toHaveBeenCalledWith('/pagamentos', { body: { agendamentoId: 'a1' } });
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://mp/checkout/1');
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3000);
    });
    expect(await screen.findByText('Pagamento confirmado')).toBeOnTheScreen();
    expect(get).toHaveBeenCalledWith('/pagamentos/{pagamentoId}', { params: { path: { pagamentoId: 'pg1' } } });
  });

  it('deve mandar pagar no local quando a empresa não recebe pelo app', async () => {
    jest.spyOn(api, 'POST').mockImplementation(
      () =>
        resposta(
          { title: 'Esta empresa ainda não recebe pelo app. Pague no local.', codigo: 'EMPRESA_SEM_RECEBIMENTO' },
          409,
        ) as never,
    );
    await render(<Pagar />);
    await fireEvent.press(screen.getByRole('button', { name: 'Pagar R$ 60,00' }));
    expect(await screen.findByText('Não deu para pagar pelo app')).toBeOnTheScreen();
    expect(screen.getByText(/Pague no local/)).toBeOnTheScreen();
  });

  it('deve mostrar confirmado na hora no modo simulado', async () => {
    jest
      .spyOn(api, 'POST')
      .mockImplementation(() => resposta({ id: 'pg2', status: 'ACEITO', metodo: 'PIX', valor: 60 }, 201) as never);
    await render(<Pagar />);
    await fireEvent.press(screen.getByRole('button', { name: 'Pagar R$ 60,00' }));
    expect(await screen.findByText('Pagamento confirmado')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen();
  });
});
