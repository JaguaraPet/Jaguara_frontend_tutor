import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import { RespostaRemarcacao } from './RespostaRemarcacao';

type Qualquer = Awaited<ReturnType<typeof api.POST>>;
const resposta = (status: number) =>
  Promise.resolve({
    data: status < 400 ? {} : undefined,
    error: status >= 400 ? { title: 'Erro' } : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

describe('UC-24 FA15 · Resposta do tutor à remarcação no app', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  const montar = (aoResponder: () => void) =>
    render(
      <RespostaRemarcacao
        agendamentoId="a1"
        remarcadoDe="2099-11-27T12:00:00Z"
        novoInicio="2099-11-28T12:00:00Z"
        empresa="Clínica Vida Animal"
        aoResponder={aoResponder}
      />,
    );

  it('deve aceitar o novo horário', async () => {
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta(201));
    const aoResponder = jest.fn();
    await montar(aoResponder);
    expect(screen.getByText('Clínica Vida Animal remarcou')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /Aceitar o novo horário/ }));
    await screen.findByText('Clínica Vida Animal remarcou');
    expect(post).toHaveBeenCalledWith('/agendamentos/{agendamentoId}/remarcacao/aceite', {
      params: { path: { agendamentoId: 'a1' } },
    });
    expect(aoResponder).toHaveBeenCalled();
  });

  it('deve cancelar quando o tutor não pode, depois de confirmar', async () => {
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta(204));
    const aoResponder = jest.fn();
    await montar(aoResponder);
    fireEvent.press(screen.getByRole('button', { name: 'Não posso' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Cancelar agendamento' }));
    await screen.findByText('Clínica Vida Animal remarcou');
    expect(post).toHaveBeenCalledWith('/agendamentos/{agendamentoId}/remarcacao/recusa', {
      params: { path: { agendamentoId: 'a1' } },
    });
    expect(aoResponder).toHaveBeenCalled();
  });
});
