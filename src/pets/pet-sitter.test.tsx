import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import { ConvitesDeCuidado } from './ConvitesDeCuidado';
import { PetSitters } from './PetSitters';

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

const CONVITE = {
  id: 'c1',
  petId: 'p1',
  petNome: 'Thor',
  sitterNome: 'Júlia',
  convidadoPorNome: 'Ana',
  inicio: '2026-12-10',
  fim: '2026-12-15',
  escopos: ['PESO'],
  status: 'PENDENTE',
  emAndamento: false,
};

describe('Pet sitter por um período', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve deixar o principal chamar um pet sitter com as datas e o que ele vê', async () => {
    jest.spyOn(api, 'GET').mockImplementation(() => resposta([]) as never);
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta(CONVITE, 201) as never);
    await render(<PetSitters petId="p1" souPrincipal />);
    await fireEvent.changeText(await screen.findByLabelText('E-mail da conta Jaguara do pet sitter'), 'julia@exemplo.com');
    await fireEvent.changeText(screen.getByLabelText('De'), '10122026');
    await fireEvent.changeText(screen.getByLabelText('Até'), '15122026');
    await fireEvent.press(screen.getByLabelText('Peso'));
    await fireEvent.press(screen.getByText('Enviar convite'));
    expect(post).toHaveBeenCalledWith('/pets/{petId}/cuidadores', {
      params: { path: { petId: 'p1' } },
      body: { email: 'julia@exemplo.com', inicio: '2026-12-10', fim: '2026-12-15', escopos: ['ALIMENTACAO', 'PESO'] },
    });
    expect(await screen.findByText('Convite enviado')).toBeTruthy();
  });

  it('não deve mostrar o convite a quem não é o principal', async () => {
    jest.spyOn(api, 'GET').mockImplementation(() => resposta([{ ...CONVITE, status: 'ACEITO', emAndamento: true }]) as never);
    await render(<PetSitters petId="p1" souPrincipal={false} />);
    expect(await screen.findByText('Júlia · 10/12 a 15/12')).toBeTruthy();
    expect(screen.getByText(/Cuidando agora · vê rotinas, remédios, peso/)).toBeTruthy();
    expect(screen.queryByText('Enviar convite')).toBeNull();
    expect(screen.queryByText('Encerrar agora')).toBeNull();
  });

  it('deve mostrar o convite no Início do sitter para aceitar', async () => {
    jest.spyOn(api, 'GET').mockImplementation(() => resposta([CONVITE]) as never);
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({ ...CONVITE, status: 'ACEITO' }, 201) as never);
    const aoResponder = jest.fn();
    await render(<ConvitesDeCuidado versao={0} aoResponder={aoResponder} />);
    expect(await screen.findByText('Ana chamou você para cuidar de Thor')).toBeTruthy();
    expect(screen.getByText('10/12 a 15/12 · rotinas, remédios, peso')).toBeTruthy();
    await fireEvent.press(screen.getByText('Aceitar'));
    expect(post).toHaveBeenCalledWith('/cuidados/{cuidadoId}/resposta', { params: { path: { cuidadoId: 'c1' } }, body: { aceitar: true } });
    expect(aoResponder).toHaveBeenCalled();
  });
});
