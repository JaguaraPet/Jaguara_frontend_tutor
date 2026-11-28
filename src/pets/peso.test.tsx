import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { api } from '../api/cliente';
import Peso from '../app/pets/[petId]/peso';
import { CurvaDePeso, pontosDaCurva } from './CurvaDePeso';
import { hojeBrasilia } from './datas';
import { dataBr } from './formulario';
import { lerPeso, noPeriodo, variacao } from './peso';

jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ petId: 'p1' }) }));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

const PESOS = [
  { id: 'a', data: '2026-05-26', pesoKg: 3.8, quem: 'Marina' },
  { id: 'b', data: '2026-10-26', pesoKg: 4 },
  { id: 'c', data: '2026-11-26', pesoKg: 4.2, quem: 'Pedro', observacao: 'depois do banho' },
];

describe('Curva de peso no app', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve ler o peso com vírgula, mostrar a variação e cortar a curva pelo período', () => {
    expect(lerPeso('4,25')).toBe(4.25);
    expect(lerPeso('4.2')).toBe(4.2);
    expect(lerPeso('4,35')).toBe(4.35);
    expect(lerPeso(' 32,1 ')).toBe(32.1);
    expect(lerPeso('0')).toBeNull();
    expect(lerPeso('4,255')).toBeNull();
    expect(lerPeso('350')).toBeNull();
    expect(variacao(4.2, 4)).toBe('+0,2 kg');
    expect(variacao(4, 4.5)).toBe('−0,5 kg');
    expect(variacao(4, 4)).toBe('sem mudança');
    expect(noPeriodo(PESOS, '3').map((p) => p.id)).toEqual(['b', 'c']);
    expect(noPeriodo(PESOS, 'tudo')).toHaveLength(3);
  });

  it('deve pôr o tempo no eixo de baixo e o peso mais alto em cima', () => {
    const { pontos } = pontosDaCurva(PESOS, 300, 168);
    expect(pontos[0].x).toBeLessThan(pontos[1].x);
    // Cinco meses entre o 1º e o 2º, um mês entre o 2º e o 3º: o tempo é proporcional.
    expect(pontos[1].x - pontos[0].x).toBeGreaterThan(3 * (pontos[2].x - pontos[1].x));
    expect(pontos[2].y).toBeLessThan(pontos[0].y);
  });

  it('deve mostrar a legenda e contar as pesagens da clínica quando ela também pesou', async () => {
    await render(<CurvaDePeso pesos={[PESOS[0], { ...PESOS[2], origem: 'EMPRESA' }]} />);
    expect(screen.getByText('Pesado na clínica')).toBeTruthy();
    expect(screen.getByText('Pesado pela família')).toBeTruthy();
    expect(
      screen.getByLabelText('Curva de peso: 3,8 kg em 26/05/2026 e 4,2 kg em 26/11/2026, em 2 pesagens, 1 na clínica.'),
    ).toBeTruthy();
  });

  it('deve descrever a curva para o leitor de tela', async () => {
    await render(<CurvaDePeso pesos={PESOS} />);
    expect(
      screen.getByLabelText('Curva de peso: 3,8 kg em 26/05/2026 e 4,2 kg em 26/11/2026, em 3 pesagens.'),
    ).toBeTruthy();
  });

  it('deve mostrar o peso atual com a variação, registrar um peso e excluir outro', async () => {
    const get = jest.spyOn(api, 'GET').mockImplementation(() => resposta({ pesos: PESOS }) as never);
    const post = jest.spyOn(api, 'POST').mockImplementation(() => resposta({ id: 'd', data: hojeBrasilia(), pesoKg: 4.3 }, 201) as never);
    const del = jest.spyOn(api, 'DELETE').mockImplementation(() => resposta(null, 204) as never);
    await render(<Peso />);
    expect(await screen.findByText('Peso atual: 4,2 kg')).toBeTruthy();
    expect(screen.getByText('pesado em 26/11/2026 por Pedro · +0,2 kg desde 26/10/2026')).toBeTruthy();

    await fireEvent.press(screen.getAllByText('Registrar peso')[0]);
    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '4,3');
    await fireEvent.press(screen.getByText('Salvar peso'));
    expect(post).toHaveBeenCalledWith('/pets/{petId}/pesos', {
      params: { path: { petId: 'p1' } },
      body: { pesoKg: 4.3, data: hojeBrasilia() },
    });
    expect(await screen.findByText('Peso de 4,3 kg registrado')).toBeTruthy();
    expect(get).toHaveBeenCalledTimes(2);

    await fireEvent.press(screen.getByLabelText(`Excluir o peso de ${dataBr('2026-10-26')}`));
    await fireEvent.press(screen.getByText('Confirmar exclusão'));
    expect(del).toHaveBeenCalledWith('/pets/{petId}/pesos/{registroId}', {
      params: { path: { petId: 'p1', registroId: 'b' } },
    });
    expect(await screen.findByText('Peso excluído')).toBeTruthy();
  });

  it('deve recusar peso sem número e dia no futuro antes de enviar', async () => {
    jest.spyOn(api, 'GET').mockImplementation(() => resposta({ pesos: [] }) as never);
    const post = jest.spyOn(api, 'POST');
    await render(<Peso />);
    expect(await screen.findByText('Nenhum peso registrado.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Registrar peso'));
    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), 'muito');
    await fireEvent.changeText(screen.getByLabelText('Dia (DD/MM/AAAA)'), '01012999');
    await fireEvent.press(screen.getByText('Salvar peso'));
    expect(screen.getByText('Informe o peso em kg (ex.: 4,2), até 200 kg.')).toBeTruthy();
    expect(screen.getByText('Registre um peso de hoje ou de antes.')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });
});
