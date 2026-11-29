import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { api } from '../api/cliente';
import Agenda from '../app/(abas)/agenda';
import AlterarEvento from '../app/eventos/[eventoId]';
import NovoEvento from '../app/eventos/novo';
import { linkGoogleAgenda, mascararHora, montarEvento, porDia, valoresDoEvento } from './agenda';

let mockParametros: Record<string, string> = { petId: 'p1' };

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => mockParametros,
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useFocusEffect: (efeito: () => void) => require('react').useEffect(efeito, [efeito]),
}));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

const valores = {
  titulo: 'Consulta de rotina',
  tipo: 'CONSULTA' as const,
  data: '28/11/2026',
  inicio: '10:00',
  fim: '',
  local: '',
  descricao: '',
};

describe('UC-10 · Agenda e eventos no app', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    mockParametros = { petId: 'p1' };
  });

  it('deve montar o evento no fuso de Brasília e validar', () => {
    const agora = new Date('2026-11-23T12:00:00Z');
    const ok = montarEvento(valores, agora);
    expect(ok).toEqual({
      ok: true,
      corpo: { titulo: 'Consulta de rotina', tipo: 'CONSULTA', dataHoraInicio: '2026-11-28T13:00:00.000Z' },
    });
    const passado = montarEvento({ ...valores, data: '01/11/2026' }, agora);
    expect(passado.ok ? null : passado.erros.data).toMatch(/a partir de agora/);
    const fim = montarEvento({ ...valores, fim: '09:00' }, agora);
    expect(fim.ok ? null : fim.erros.fim).toMatch(/depois do início/);
    expect(mascararHora('1030')).toBe('10:30');
    expect(porDia([{ dataHoraInicio: '2026-11-29T02:00:00Z' }, { dataHoraInicio: '2026-11-28T13:00:00Z' }]).map((g) => g.dia)).toEqual([
      '2026-11-28',
    ]);
  });

  it('deve listar os eventos por dia e excluir o manual', async () => {
    const del = jest.spyOn(api, 'DELETE').mockImplementation(() => resposta(null, 204) as never);
    jest.spyOn(api, 'GET').mockImplementation(((caminho: string) =>
      caminho === '/pets'
        ? resposta({ itens: [{ id: 'p1', nome: 'Thor', status: 'ATIVO' }], total: 1, pagina: 1 })
        : resposta([
            { id: 'e1', titulo: 'Banho', tipo: 'BANHO_TOSA', origem: 'AGENDAMENTO', dataHoraInicio: '2026-11-28T13:00:00Z' },
            { id: 'e2', titulo: 'Remédio', tipo: 'MEDICAMENTO', origem: 'MANUAL', dataHoraInicio: '2026-11-28T18:00:00Z' },
          ])) as never);
    await render(<Agenda />);
    expect(await screen.findByText('10:00 · Banho')).toBeOnTheScreen();
    expect(screen.getByText('Banho e tosa · Agendamento com empresa')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Excluir Banho' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir Remédio' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));
    expect(del).toHaveBeenCalledWith('/eventos/{eventoId}', { params: { path: { eventoId: 'e2' } } });
    await fireEvent.press(screen.getByRole('button', { name: 'Novo evento' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/eventos/novo', params: { petId: 'p1' } });
    await fireEvent.press(screen.getByRole('button', { name: 'Alterar Remédio' }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/eventos/[eventoId]',
      params: { eventoId: 'e2', petId: 'p1', inicio: '2026-11-28T18:00:00Z' },
    });
    expect(screen.queryByRole('button', { name: 'Alterar Banho' })).toBeNull();
  });

  it('deve levar o evento salvo de volta ao formulário no fuso de Brasília', () => {
    expect(
      valoresDoEvento({
        titulo: 'Vacina',
        tipo: 'VACINA',
        dataHoraInicio: '2026-11-29T01:30:00Z',
        dataHoraFim: '2026-11-29T02:00:00Z',
        local: 'Clínica',
      }),
    ).toEqual({
      titulo: 'Vacina',
      tipo: 'VACINA',
      data: '28/11/2026',
      inicio: '22:30',
      fim: '23:00',
      local: 'Clínica',
      descricao: '',
    });
  });

  it('CT-10-03: deve alterar o evento e excluir pela tela de edição', async () => {
    mockParametros = { petId: 'p1', eventoId: 'e2', inicio: '2099-11-28T18:00:00.000Z' };
    jest.spyOn(api, 'GET').mockImplementation((() =>
      resposta([
        { id: 'e2', titulo: 'Remédio', tipo: 'MEDICAMENTO', origem: 'MANUAL', dataHoraInicio: '2099-11-28T18:00:00.000Z' },
      ])) as never);
    const put = jest.spyOn(api, 'PUT').mockImplementation(() => resposta({ id: 'e2' }) as never);
    const del = jest.spyOn(api, 'DELETE').mockImplementation(() => resposta(null, 204) as never);
    await render(<AlterarEvento />);
    expect(await screen.findByDisplayValue('Remédio')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('28/11/2099')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('15:00')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Início (HH:MM)'), '1600');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alteração' }));
    expect(put).toHaveBeenCalledWith('/eventos/{eventoId}', {
      params: { path: { eventoId: 'e2' } },
      body: { titulo: 'Remédio', tipo: 'MEDICAMENTO', dataHoraInicio: '2099-11-28T19:00:00.000Z' },
    });
    expect(router.back).toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir evento' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));
    expect(del).toHaveBeenCalledWith('/eventos/{eventoId}', { params: { path: { eventoId: 'e2' } } });
  });

  it('CT-10-01: deve criar a consulta e voltar para a agenda', async () => {
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({ id: 'e3' }, 201) as never);
    await render(<NovoEvento />);
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Consulta de rotina');
    await fireEvent.changeText(screen.getByLabelText('Data (DD/MM/AAAA)'), '28112099');
    await fireEvent.changeText(screen.getByLabelText('Início (HH:MM)'), '1000');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar evento' }));
    expect(post).toHaveBeenCalledWith('/pets/{petId}/eventos', {
      params: { path: { petId: 'p1' } },
      body: { titulo: 'Consulta de rotina', tipo: 'CONSULTA', dataHoraInicio: '2099-11-28T13:00:00.000Z' },
    });
    expect(router.back).toHaveBeenCalled();
  });

  it('CT-10-02: deve mostrar o conflito de horário do pet', async () => {
    jest
      .spyOn(api, 'POST')
      .mockImplementation(() => resposta({ title: 'O pet já tem um compromisso neste horário.' }, 409) as never);
    await render(<NovoEvento />);
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Outra consulta');
    await fireEvent.changeText(screen.getByLabelText('Data (DD/MM/AAAA)'), '28112099');
    await fireEvent.changeText(screen.getByLabelText('Início (HH:MM)'), '1000');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar evento' }));
    expect(await screen.findByText('O pet já tem um compromisso neste horário.')).toBeOnTheScreen();
  });

  it('monta o link do Google Agenda com o compromisso preenchido (1 hora quando não há fim)', () => {
    const url = new URL(
      linkGoogleAgenda({ titulo: 'Banho', dataHoraInicio: '2026-12-01T13:00:00.000Z', local: 'Pet Shop X', petNome: 'Rex' }),
    );
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('text')).toBe('Banho (Rex)');
    expect(url.searchParams.get('dates')).toBe('20261201T130000Z/20261201T140000Z');
    expect(url.searchParams.get('location')).toBe('Pet Shop X');
  });
});
