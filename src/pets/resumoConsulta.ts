import type { components } from '../api/esquema';
import { kg } from './CurvaDePeso';
import { dataBr } from './formulario';
import { variacao } from './peso';

export type ResumoConsulta = components['schemas']['ResumoConsulta'];

const GRAVIDADE: Record<string, string> = { LEVE: 'leve', MODERADA: 'moderada', GRAVE: 'grave' };
const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

/** "a cada 12 h" ou "1 vez por dia". */
export const frequencia = (horas: number) => (horas === 24 ? '1 vez por dia' : horas % 24 === 0 ? `a cada ${horas / 24} dias` : `a cada ${horas} h`);

/**
 * O resumo em texto simples, para mandar ao veterinário pelo WhatsApp ou e-mail. Só o que a
 * família registrou no app; cada parte só aparece quando tem algo.
 */
export function textoDoResumo(r: ResumoConsulta): string {
  const { pet } = r;
  const linhas: string[] = [
    `Resumo de ${pet.nome} para a consulta (Jaguara, ${dataBr(r.geradoEm.slice(0, 10))})`,
    `${pet.especie} · ${pet.raca} · ${pet.sexo === 'FEMEA' ? 'fêmea' : 'macho'}${pet.castrado ? ' castrad' + (pet.sexo === 'FEMEA' ? 'a' : 'o') : ''}${pet.idade !== undefined ? ` · ${pet.idade} ${pet.idade === 1 ? 'ano' : 'anos'}` : ''}`,
  ];
  const secao = (titulo: string, itens: string[]) => {
    if (itens.length) linhas.push('', `${titulo}:`, ...itens.map((i) => `- ${i}`));
  };
  if (r.peso) {
    const mudanca =
      r.peso.antesKg !== undefined && r.peso.antesData
        ? ` (${variacao(r.peso.atualKg, r.peso.antesKg)} desde ${dataBr(r.peso.antesData)})`
        : '';
    secao('Peso', [`${kg(r.peso.atualKg)} em ${dataBr(r.peso.data)}${r.peso.naClinica ? ', na clínica' : ''}${mudanca}`]);
  }
  secao('Alergias e restrições', r.alergias.map((a) => `${a.descricao} (${GRAVIDADE[a.gravidade] ?? a.gravidade})`));
  secao(
    'Remédios em uso',
    r.remedios.map((m) => `${m.medicamento}, ${m.dosagem}, ${frequencia(m.intervaloHoras)}${m.ate ? ` até ${dataBr(m.ate)}` : ''}`),
  );
  secao(
    'Vacinas',
    r.vacinas.map((v) => `${v.nome}: última em ${dataBr(v.ultima)}${v.proxima ? `, próxima ${dataBr(v.proxima)}${v.atrasada ? ' (atrasada)' : ''}` : ''}`),
  );
  secao('Exames (6 meses)', r.exames.map((e) => `${e.tipo} em ${dataBr(e.data)}${e.resultado ? `: ${e.resultado}` : ''}`));
  secao('Sintomas (30 dias)', r.sintomas.map((s) => `${s.titulo} em ${quando(s.dataHora)}${s.descricao ? ` · ${s.descricao}` : ''}`));
  if (r.alimentacao) {
    const a = r.alimentacao;
    secao('Alimentação', [
      [a.alimento, a.metaDiariaGramas ? `meta de ${a.metaDiariaGramas} g por dia` : null, a.mediaDiariaGramas ? `comeu em média ${a.mediaDiariaGramas} g por dia nos últimos 7 dias` : null]
        .filter(Boolean)
        .join(', '),
    ]);
  }
  if (r.cio) {
    secao('Cio', [
      `${r.cio.emAndamento ? 'No cio agora, desde' : 'Último começou em'} ${dataBr(r.cio.ultimoInicio)}${r.cio.mediaIntervaloDias ? `; um ciclo a cada ${r.cio.mediaIntervaloDias} dias, em média` : ''}`,
    ]);
  }
  linhas.push('', 'Registrado pela família no app. Não é diagnóstico.');
  return linhas.join('\n');
}
