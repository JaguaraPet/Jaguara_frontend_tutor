import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import Produtos from '../app/produtos';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({}),
}));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

const produto = (id: string, empresaId: string, empresa: string, nome: string, preco: number) => ({
  id,
  empresaId,
  empresa,
  nome,
  categoria: 'ALIMENTACAO',
  preco,
  disponivel: true,
  ativo: true,
});

describe('Produtos no app (sem marketplace)', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve montar a reserva numa loja e avisar ao tentar juntar outra loja', async () => {
    jest.spyOn(api, 'GET').mockImplementation(((c: string) =>
      resposta(
        c === '/produtos'
          ? [produto('p1', 'e1', 'Patas Felizes', 'Ração filhote 3 kg', 129.9), produto('p2', 'e2', 'Outra Loja', 'Bifinho', 24.9)]
          : [],
      )) as never);
    await render(<Produtos />);
    expect(await screen.findByText('Patas Felizes')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Pôr mais um Ração filhote 3 kg na reserva' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Pôr mais um Ração filhote 3 kg na reserva' }));
    expect(screen.getByRole('button', { name: 'Reservar 2 itens em Patas Felizes, R$ 259,80' })).toBeOnTheScreen();

    // Produto de outra loja: cada reserva é de uma loja só.
    await fireEvent.press(screen.getByRole('button', { name: 'Pôr mais um Bifinho na reserva' }));
    expect(await screen.findByText('Cada reserva é de uma loja')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar a atual' }));
    expect(screen.getByRole('button', { name: 'Reservar 2 itens em Patas Felizes, R$ 259,80' })).toBeOnTheScreen();
  });
});
