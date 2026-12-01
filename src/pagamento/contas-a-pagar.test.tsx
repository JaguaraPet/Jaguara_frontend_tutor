import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { api } from '../api/cliente';
import { ContasAPagar } from './ContasAPagar';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
}));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown) =>
  Promise.resolve({ data, error: undefined, response: new Response(null, { status: 200 }) } as unknown as Qualquer);

const conta = (extra: object) => ({
  tipo: 'ATENDIMENTO',
  id: 'a1',
  descricao: 'Banho',
  empresa: 'Pet Shop',
  empresaId: 'e1',
  data: '2026-12-01T12:00:00Z',
  total: 80,
  pago: 0,
  saldo: 80,
  situacao: 'A_PAGAR',
  pagavelNoApp: true,
  ...extra,
});

describe('UC-45 · Pagamentos pendentes no Início', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve mostrar quanto falta pagar e levar direto para "A pagar"', async () => {
    jest
      .spyOn(api, 'GET')
      .mockImplementation((() => resposta([conta({}), conta({ id: 'a2', saldo: 45.5 }), conta({ id: 'a3', saldo: 0, situacao: 'PAGA' })])) as never);
    await render(<ContasAPagar versao={0} />);
    expect(await screen.findByText('Pagamentos pendentes')).toBeOnTheScreen();
    expect(screen.getByText('R$ 125,50 em 2 contas')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Ver e pagar'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/pagamentos', params: { parte: 'apagar' } });
  });

  it('não deve aparecer quando está tudo pago', async () => {
    const get = jest.spyOn(api, 'GET').mockImplementation((() => resposta([conta({ saldo: 0, situacao: 'PAGA' })])) as never);
    await render(<ContasAPagar versao={0} />);
    expect(get).toHaveBeenCalledWith('/contas');
    expect(screen.queryByText('Pagamentos pendentes')).toBeNull();
  });
});
