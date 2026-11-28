import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import Sintomas from '../app/pets/[petId]/sintomas';

jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ petId: 'p1' }) }));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

const ANOTADO = {
  id: 's1',
  dataHora: new Date().toISOString(),
  tipo: 'COCEIRA',
  intensidade: 'MODERADA',
  descricao: 'Na orelha',
  quem: 'Pedro',
};

describe('Diário de sintomas no app', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve anotar um sintoma forte e lembrar de procurar o veterinário, sem diagnosticar', async () => {
    jest.spyOn(api, 'GET').mockImplementation(() => resposta([]) as never);
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({ ...ANOTADO, tipo: 'VOMITO', intensidade: 'FORTE' }, 201) as never);
    await render(<Sintomas />);
    await fireEvent.press(await screen.findByText('Anotar sintoma'));
    await fireEvent.press(screen.getByLabelText('Vômito'));
    await fireEvent.press(screen.getByLabelText('Forte'));
    await fireEvent.press(screen.getByText('Salvar'));
    expect(await screen.findByText('Sintoma forte anotado')).toBeTruthy();
    expect(screen.getByText(/procure um veterinário/)).toBeTruthy();
    const corpo = (post.mock.calls[0] as unknown as [string, { body: Record<string, unknown> }])[1].body;
    expect(corpo).toMatchObject({ tipo: 'VOMITO', intensidade: 'FORTE' });
    expect(corpo).not.toHaveProperty('foto');
  });

  it('deve pedir a descrição em "Outro" e listar o que a família anotou', async () => {
    jest.spyOn(api, 'GET').mockImplementation(() => resposta([ANOTADO]) as never);
    const post = jest.spyOn(api, 'POST');
    await render(<Sintomas />);
    expect(await screen.findByText('Coceira · moderada')).toBeTruthy();
    expect(screen.getByText(/Pedro · Na orelha/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Anotar sintoma'));
    await fireEvent.press(screen.getByLabelText('Outro'));
    await fireEvent.press(screen.getByText('Salvar'));
    expect(screen.getByText('Descreva o sintoma')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });
});
