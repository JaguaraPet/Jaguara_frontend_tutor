import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { api } from '../api/cliente';
import { LembretesDeServico, QuemCuidaHoje, QuemFazATarefa } from './QuemCuidaHoje';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

type Qualquer = Awaited<ReturnType<typeof api.PUT>>;
const ok = () => Promise.resolve({ data: {}, response: new Response(null, { status: 200 }) } as unknown as Qualquer);

const pet = {
  id: 'p1',
  nome: 'Thor',
  especie: 'Cachorro',
  fotoUrl: null,
  itens: [],
  responsaveis: [
    { tutorId: 't1', nome: 'Ana' },
    { tutorId: 't2', nome: 'Pedro' },
    { tutorId: 't3', nome: 'Lia' },
  ],
  cuidadorHoje: { tutorId: 't2', nome: 'Pedro', souEu: false },
};

describe('Quem cuida hoje e lembretes de serviço', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve mostrar em destaque quem está com o dia e deixar ficar com ele', async () => {
    const put = jest.spyOn(api, 'PUT').mockImplementation(() => ok() as never);
    const aoMudar = jest.fn();
    await render(<QuemCuidaHoje pet={pet} aoMudar={aoMudar} />);
    expect(screen.getByText('Hoje com')).toBeTruthy();
    expect(screen.getByText('Pedro')).toBeTruthy();
    // Quem não está com o dia não "passa" o dia de outra pessoa: só pode ficar com ele.
    expect(screen.queryByText('Passar o dia')).toBeNull();
    await fireEvent.press(screen.getByText('Fico com o dia'));
    expect(put).toHaveBeenCalledWith('/pets/{petId}/cuidador-hoje', { params: { path: { petId: 'p1' } }, body: {} });
    expect(aoMudar).toHaveBeenCalled();
  });

  it('deve passar o dia só para as outras pessoas, nunca para si mesmo', async () => {
    const put = jest.spyOn(api, 'PUT').mockImplementation(() => ok() as never);
    const comigo = { ...pet, cuidadorHoje: { tutorId: 't1', nome: 'Ana', souEu: true } };
    await render(<QuemCuidaHoje pet={comigo} aoMudar={jest.fn()} />);
    expect(screen.getByText('Você')).toBeTruthy();
    await fireEvent.press(screen.getByText('Passar o dia'));
    expect(screen.queryByLabelText('Passar o dia para Ana')).toBeNull();
    expect(screen.getByLabelText('Passar o dia para Lia')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Passar o dia para Pedro'));
    expect(put).toHaveBeenCalledWith('/pets/{petId}/cuidador-hoje', { params: { path: { petId: 'p1' } }, body: { tutorId: 't2' } });
  });

  it('deve deixar passar o dia quando ninguém pegou, além de ficar com ele', async () => {
    const put = jest.spyOn(api, 'PUT').mockImplementation(() => ok() as never);
    await render(<QuemCuidaHoje pet={{ ...pet, cuidadorHoje: null }} aoMudar={jest.fn()} />);
    expect(screen.getByText('Ninguém ainda')).toBeTruthy();
    expect(screen.getByText('Fico com o dia')).toBeTruthy();
    await fireEvent.press(screen.getByText('Passar o dia'));
    await fireEvent.press(screen.getByLabelText('Passar o dia para Lia'));
    expect(put).toHaveBeenCalledWith('/pets/{petId}/cuidador-hoje', { params: { path: { petId: 'p1' } }, body: { tutorId: 't3' } });
  });

  it('não deve aparecer com um responsável só', async () => {
    await render(<QuemCuidaHoje pet={{ ...pet, responsaveis: [pet.responsaveis[0]] }} aoMudar={jest.fn()} />);
    expect(screen.queryByText('Hoje com')).toBeNull();
  });

  it('deve escolher quem faz uma tarefa e devolvê-la para quem cuida do dia', async () => {
    const put = jest.spyOn(api, 'PUT').mockImplementation(() => ok() as never);
    const aoMudar = jest.fn();
    const chave = 'ROTINA:r1:19:00';
    await render(<QuemFazATarefa pet={pet} chave={chave} titulo="Passeio das 19:00" responsavel={null} aoMudar={aoMudar} />);
    await fireEvent.press(screen.getByLabelText('Escolher quem faz Passeio das 19:00'));
    expect(screen.getByText('Quem faz Passeio das 19:00?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Lia'));
    expect(put).toHaveBeenCalledWith('/pets/{petId}/tarefas-do-dia', { params: { path: { petId: 'p1' } }, body: { chave, tutorId: 't3' } });
    expect(aoMudar).toHaveBeenCalled();
    await cleanup();

    await render(
      <QuemFazATarefa pet={pet} chave={chave} titulo="Passeio das 19:00" responsavel={{ tutorId: 't3', nome: 'Lia', souEu: false }} aoMudar={aoMudar} />,
    );
    await fireEvent.press(screen.getByLabelText('Passeio das 19:00 com Lia. Trocar quem faz'));
    await fireEvent.press(screen.getByText('Quem cuida do dia'));
    expect(put).toHaveBeenLastCalledWith('/pets/{petId}/tarefas-do-dia', { params: { path: { petId: 'p1' } }, body: { chave, limpar: true } });
  });

  it('deve levar o lembrete de banho ao agendamento com o pet escolhido', async () => {
    await render(
      <LembretesDeServico
        sugestoes={[
          {
            petId: 'p1',
            petNome: 'Thor',
            servicoId: 's1',
            servicoNome: 'Banho',
            empresaNome: 'Patas',
            diasDesde: 70,
            texto: 'Faz 2 meses do último banho de Thor na Patas.',
          },
        ]}
      />,
    );
    await fireEvent.press(screen.getByText('Agendar de novo'));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/solicitar/[servicoId]',
      params: { servicoId: 's1', petId: 'p1', servico: 'Banho', empresa: 'Patas' },
    });
  });
});
