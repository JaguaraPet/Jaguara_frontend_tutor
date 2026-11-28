import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import PasseioDoPet from '../app/pets/[petId]/passeio';
import { distanciaDoTrajeto, duracaoCurta, km, ritmo, tempo } from './passeio';

jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ petId: 'p1' }) }));
jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(() => Promise.resolve()), deactivateKeepAwake: jest.fn() }));

type Ouvinte = (p: { coords: { latitude: number; longitude: number } }) => void;
let ouvinte: Ouvinte | null = null;
jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  watchPositionAsync: jest.fn((_o: unknown, f: Ouvinte) => {
    ouvinte = f;
    return Promise.resolve({ remove: jest.fn() });
  }),
}));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

describe('Passeio com trajeto', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve medir a distância ignorando saltos do GPS e mostrar tempo e ritmo', () => {
    const d = distanciaDoTrajeto([
      [-23.5, -46.6],
      [-23.499, -46.6],
      [-23.4, -46.6],
      [-23.498, -46.6],
    ]);
    expect(Math.round(d)).toBe(111);
    expect(km(850)).toBe('850 m');
    expect(km(1350)).toBe('1,35 km');
    expect(tempo(725)).toBe('12:05');
    expect(tempo(3725)).toBe('1:02:05');
    expect(ritmo(600, 1000)).toBe('10 min/km');
    expect(ritmo(60, 20)).toBe('');
    expect(duracaoCurta(4800)).toBe('1 h 20 min');
  });

  it('deve gravar o passeio, marcar xixi e salvar com a observação', async () => {
    jest.spyOn(api, 'GET').mockImplementation(() => resposta({ passeios: [], semana: { passeios: 0, metros: 0, segundos: 0 } }) as never);
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({}, 201) as never);
    await render(<PasseioDoPet />);
    await fireEvent.press(await screen.findByText('Começar passeio'));
    await act(async () => {
      ouvinte?.({ coords: { latitude: -23.5, longitude: -46.6 } });
      ouvinte?.({ coords: { latitude: -23.499, longitude: -46.6 } });
    });
    expect(screen.getByText('111 m')).toBeTruthy();
    await fireEvent.press(screen.getByText('Xixi'));
    expect(screen.getByText('Xixi (1)')).toBeTruthy();
    await fireEvent.press(screen.getByText('Terminar'));
    expect(screen.getByText('1 xixi e 0 cocôs marcados.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Observação (opcional)'), 'Encontrou outro cão');
    await fireEvent.press(screen.getByText('Salvar passeio'));
    const corpo = (post.mock.calls[0] as unknown as [string, { body: Record<string, unknown> }])[1].body;
    expect(corpo).toMatchObject({
      trajeto: [
        [-23.5, -46.6],
        [-23.499, -46.6],
      ],
      marcas: [expect.objectContaining({ tipo: 'XIXI', lat: -23.499 })],
      observacao: 'Encontrou outro cão',
    });
    expect(await screen.findByText('Passeio salvo')).toBeTruthy();
  });
});
