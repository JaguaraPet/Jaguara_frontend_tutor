import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import Cio from '../app/pets/[petId]/cio';
import { hojeBrasilia } from './datas';

jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ petId: 'p1' }) }));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

describe('Cio no app', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve mostrar a média dos ciclos, sem orientação médica', async () => {
    jest.spyOn(api, 'GET').mockImplementation(
      () =>
        resposta({
          ciclos: [
            { id: 'c2', inicio: '2026-06-01', fim: '2026-06-10', dias: 10, quem: 'Marina' },
            { id: 'c1', inicio: '2025-12-01', fim: '2025-12-12', dias: 12 },
          ],
          resumo: { emAndamento: false, mediaDuracaoDias: 11, mediaIntervaloDias: 182, proximoPelaMedia: '2026-11-30' },
        }) as never,
    );
    await render(<Cio />);
    expect(await screen.findByText('Fora do cio')).toBeTruthy();
    expect(screen.getByText('Pelos registros, dura em média 11 dias e um ciclo a cada 182 dias, em média.')).toBeTruthy();
    expect(screen.getByText('Se seguir a média, o próximo começa por volta de 30/11/2026.')).toBeTruthy();
    expect(screen.getByText('É só a conta dos registros, não uma orientação médica.')).toBeTruthy();
  });

  it('deve marcar o fim do cio em andamento com "Terminou hoje"', async () => {
    jest.spyOn(api, 'GET').mockImplementation(
      () => resposta({ ciclos: [{ id: 'c3', inicio: '2026-11-20', dias: 7 }], resumo: { emAndamento: true } }) as never,
    );
    const patch = jest.spyOn(api, 'PATCH').mockImplementation(() => resposta({}) as never);
    await render(<Cio />);
    expect(await screen.findByText('No cio desde 20/11/2026 (7 dias)')).toBeTruthy();
    await fireEvent.press(screen.getByText('Terminou hoje'));
    expect(patch).toHaveBeenCalledWith('/pets/{petId}/cios/{cicloId}', {
      params: { path: { petId: 'p1', cicloId: 'c3' } },
      body: { fim: hojeBrasilia() },
    });
    expect(await screen.findByText('Fim do cio registrado')).toBeTruthy();
  });
});
