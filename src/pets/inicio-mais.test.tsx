import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { api } from '../api/cliente';
import Inicio from '../app/(abas)/index';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useFocusEffect: (efeito: () => void) => require('react').useEffect(efeito, [efeito]),
  useGlobalSearchParams: () => ({}),
}));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown) =>
  Promise.resolve({ data, error: undefined, response: new Response(null, { status: 200 }) } as unknown as Qualquer);

const pet = (id: string, nome: string) => ({ id, nome, especie: 'Cachorro', fotoUrl: null, itens: [], responsaveis: [], cuidadorHoje: null });

describe('Início · botão +', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve deixar escolher o pet dentro da gaveta antes de registrar', async () => {
    jest.spyOn(api, 'GET').mockImplementation(((caminho: string) =>
      caminho === '/tutor/hoje'
        ? resposta({ data: '2026-11-26', pets: [pet('p1', 'Bento'), pet('p2', 'Luna')], agendamentos: [], vacinas: [] })
        : caminho === '/conta'
          ? resposta({ nome: 'Marina' })
          : resposta([])) as never);
    await render(<Inicio />);
    await fireEvent.press(await screen.findByLabelText('Ações principais'));
    const escolha = screen.getByLabelText('Registrar para qual pet');
    expect(escolha).toBeTruthy();
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Luna' }).at(-1)!);
    await fireEvent.press(screen.getByText('Nova rotina'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/pets/[petId]/rotinas', params: { petId: 'p2' } });
  });
});
