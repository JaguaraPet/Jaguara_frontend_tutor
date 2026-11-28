import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Share } from 'react-native';
import { api } from '../api/cliente';
import Consulta from '../app/pets/[petId]/consulta';
import { frequencia, textoDoResumo } from './resumoConsulta';
import type { ResumoConsulta } from './resumoConsulta';

jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ petId: 'p1' }) }));

type Qualquer = Awaited<ReturnType<typeof api.GET>>;
const resposta = (data: unknown, status = 200) =>
  Promise.resolve({
    data: status < 400 ? data : undefined,
    error: status >= 400 ? data : undefined,
    response: new Response(null, { status }),
  } as unknown as Qualquer);

const RESUMO: ResumoConsulta = {
  geradoEm: '2026-11-26T15:00:00Z',
  pet: { nome: 'Luna', especie: 'Cachorro', raca: 'SRD', sexo: 'FEMEA', castrado: false, idade: 3 },
  peso: { atualKg: 12.4, data: '2026-11-20', naClinica: true, antesKg: 12, antesData: '2026-10-20' },
  alergias: [{ descricao: 'Dipirona', gravidade: 'GRAVE' }],
  remedios: [{ medicamento: 'Amoxicilina', dosagem: '1 comprimido', intervaloHoras: 12, ate: '2026-11-30' }],
  vacinas: [{ nome: 'V10', ultima: '2025-10-01', proxima: '2026-10-01', atrasada: true }],
  exames: [],
  sintomas: [{ titulo: 'Vômito (forte)', dataHora: '2026-11-25T15:00:00Z', descricao: 'Depois do almoço' }],
  alimentacao: { alimento: 'Ração', metaDiariaGramas: 250, mediaDiariaGramas: 230 },
  cio: { emAndamento: false, ultimoInicio: '2026-06-01', mediaIntervaloDias: 182 },
};

describe('Resumo para a consulta', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('deve montar o texto só com as partes que têm algo, sem diagnosticar', () => {
    const texto = textoDoResumo(RESUMO);
    expect(texto).toContain('Resumo de Luna para a consulta (Jaguara, 26/11/2026)');
    expect(texto).toContain('- 12,4 kg em 20/11/2026, na clínica (+0,4 kg desde 20/10/2026)');
    expect(texto).toContain('- Dipirona (grave)');
    expect(texto).toContain('- Amoxicilina, 1 comprimido, a cada 12 h até 30/11/2026');
    expect(texto).toContain('próxima 01/10/2026 (atrasada)');
    expect(texto).toContain('- Vômito (forte) em');
    expect(texto).toContain('comeu em média 230 g por dia');
    expect(texto).toContain('um ciclo a cada 182 dias');
    expect(texto).not.toContain('Exames');
    expect(texto).toContain('Não é diagnóstico.');
    expect(frequencia(24)).toBe('1 vez por dia');
    expect(frequencia(8)).toBe('a cada 8 h');
  });

  it('deve mostrar o resumo e compartilhar o texto', async () => {
    jest.spyOn(api, 'GET').mockImplementation(() => resposta(RESUMO) as never);
    const compartilhar = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    await render(<Consulta />);
    expect(await screen.findByText('Dipirona (grave)')).toBeTruthy();
    expect(screen.queryByText('Exames dos últimos 6 meses')).toBeNull();
    await fireEvent.press(screen.getByText('Compartilhar o resumo'));
    expect(compartilhar).toHaveBeenCalledWith({ message: textoDoResumo(RESUMO) });
  });
});
