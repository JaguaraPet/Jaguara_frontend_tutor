import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import { hojeBrasilia } from './datas';
import { lerKg, RacaoDoPacote } from './RacaoDoPacote';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

const LOJAS = [{ empresaId: 'e1', nome: 'Pet Shop Bom Pelo' }];

describe('Quando a ração acaba', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve ler o pacote em kg com vírgula', () => {
    expect(lerKg('10')).toBe(10);
    expect(lerKg('2,5')).toBe(2.5);
    expect(lerKg('0')).toBeNull();
    expect(lerKg('80')).toBeNull();
  });

  it('deve acompanhar o pacote com a loja sugerida ou só avisar', async () => {
    jest.spyOn(api, 'GET').mockImplementation(
      () => resposta({ lojas: LOJAS, lojaSugerida: 'e1', consumoDiarioGramas: 250, origemDoConsumo: 'PLANO' }) as never,
    );
    const put = jest.spyOn(api, 'PUT').mockImplementation(() => resposta({ lojas: LOJAS }) as never);
    await render(<RacaoDoPacote petId="p1" />);
    await fireEvent.press(await screen.findByText('Acompanhar a ração'));
    await fireEvent.changeText(screen.getByLabelText('Tamanho do pacote (kg)'), '10');
    // A loja do último pedido vem marcada; dá para escolher "só avisar".
    expect(screen.getByLabelText('Pet Shop Bom Pelo').props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(screen.getByLabelText('Nenhuma, só avisar'));
    await fireEvent.press(screen.getByText('Salvar'));
    expect(put).toHaveBeenCalledWith('/pets/{petId}/racao', {
      params: { path: { petId: 'p1' } },
      body: { pacoteKg: 10, abertoEm: hojeBrasilia(), consumoDiarioGramas: null, empresaId: null },
    });
  });

  it('deve mostrar quando acaba e recomeçar com o pacote novo', async () => {
    jest.spyOn(api, 'GET').mockImplementation(
      () =>
        resposta({
          lojas: LOJAS,
          consumoDiarioGramas: 250,
          origemDoConsumo: 'PLANO',
          estoque: { pacoteGramas: 10000, abertoEm: '2026-11-01', empresaId: 'e1', lojaNome: 'Pet Shop Bom Pelo', acabaEm: '2026-12-11', diasRestantes: 9 },
        }) as never,
    );
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({ lojas: LOJAS }, 201) as never);
    await render(<RacaoDoPacote petId="p1" />);
    expect(await screen.findByText('A ração acaba por volta de 11/12 (9 dias)')).toBeTruthy();
    expect(screen.getByText(/250 g por dia, pela meta do plano alimentar · lembrete com a Pet Shop Bom Pelo/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Abri um pacote novo'));
    expect(post).toHaveBeenCalledWith('/pets/{petId}/racao/pacote-novo', { params: { path: { petId: 'p1' } } });
  });
});
