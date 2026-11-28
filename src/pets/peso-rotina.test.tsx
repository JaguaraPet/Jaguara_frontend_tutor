import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import Peso from '../app/pets/[petId]/peso';

// Vindo do botão "Pesar" da rotina "Pesar o pet" no Início.
jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ petId: 'p1', rotina: 'r1', horario: '09:00' }) }));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

describe('Rotina "Pesar o pet"', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve abrir o registro de peso direto e marcar a rotina de hoje como feita ao salvar', async () => {
    jest.spyOn(api, 'GET').mockImplementation(() => resposta({ pesos: [] }) as never);
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({}, 201) as never);
    await render(<Peso />);
    await fireEvent.changeText(await screen.findByLabelText('Peso (kg)'), '30');
    await fireEvent.press(screen.getByText('Salvar peso'));
    expect(await screen.findByText('A rotina "Pesar o pet" de hoje ficou como feita.')).toBeTruthy();
    expect(post).toHaveBeenCalledWith('/rotinas/{rotinaId}/feitos', {
      params: { path: { rotinaId: 'r1' } },
      body: { horario: '09:00' },
    });
  });
});
