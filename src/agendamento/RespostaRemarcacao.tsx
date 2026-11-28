import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '../api/cliente';
import { Botao, Confirmacao, Icone, Texto } from '../componentes';
import { avisar } from '../componentes/Avisos';
import { mensagemDaApi } from '../pets/erros';
import { cores, coresSuaves, espaco, raio } from '../tema/tokens';

const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

interface Props {
  agendamentoId: string;
  /** O horário de antes da remarcação. */
  remarcadoDe: string;
  /** O novo horário, que a empresa propôs. */
  novoInicio: string;
  empresa?: string;
  aoResponder: () => void;
}

/**
 * A empresa remarcou (UC-24 FA3 e FA15): o tutor aceita o novo horário ou, se não puder, cancela o
 * agendamento. Aparece no próprio compromisso, no Início e na Agenda.
 */
export function RespostaRemarcacao({ agendamentoId, remarcadoDe, novoInicio, empresa, aoResponder }: Props) {
  const [enviando, setEnviando] = useState<'aceite' | 'recusa' | null>(null);
  const [recusando, setRecusando] = useState(false);

  async function aceitar() {
    setEnviando('aceite');
    const { error } = await api.POST('/agendamentos/{agendamentoId}/remarcacao/aceite', {
      params: { path: { agendamentoId } },
    });
    setEnviando(null);
    if (error) return avisar(mensagemDaApi(error), 'erro');
    avisar(`Novo horário aceito: ${quando(novoInicio)}`);
    aoResponder();
  }

  async function recusar() {
    setEnviando('recusa');
    const { error } = await api.POST('/agendamentos/{agendamentoId}/remarcacao/recusa', {
      params: { path: { agendamentoId } },
    });
    setEnviando(null);
    setRecusando(false);
    if (error) return avisar(mensagemDaApi(error), 'erro');
    avisar('Agendamento cancelado. Você pode pedir outro horário em Serviços.');
    aoResponder();
  }

  return (
    <View style={[estilos.caixa, { backgroundColor: coresSuaves.alerta }]} accessibilityRole="summary">
      <View style={estilos.titulo}>
        <Icone nome="calendar-clock" tamanho={18} cor={cores.alerta} />
        <Texto variante="legenda" cor={cores.alerta} style={estilos.forte}>
          {empresa ?? 'A empresa'} remarcou
        </Texto>
      </View>
      <Texto variante="legenda">
        Era {quando(remarcadoDe)}. Passou para <Texto variante="legenda" style={estilos.forte}>{quando(novoInicio)}</Texto>.
      </Texto>
      <View style={estilos.acoes}>
        <Botao
          titulo="Aceitar novo horário"
          carregando={enviando === 'aceite'}
          accessibilityLabel={`Aceitar o novo horário, ${quando(novoInicio)}`}
          onPress={() => void aceitar()}
        />
        <Botao titulo="Não posso" variante="texto" onPress={() => setRecusando(true)} />
      </View>
      <Confirmacao
        aberta={recusando}
        titulo="Não pode no novo horário?"
        mensagem="O agendamento é cancelado e a empresa fica sabendo. Depois você pode pedir outro horário em Serviços."
        confirmar="Cancelar agendamento"
        cancelar="Voltar"
        perigo
        carregando={enviando === 'recusa'}
        aoConfirmar={() => void recusar()}
        aoCancelar={() => setRecusando(false)}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: {
    alignSelf: 'stretch',
    gap: espaco.xs,
    padding: espaco.md,
    borderRadius: raio.padrao,
  },
  titulo: { flexDirection: 'row', alignItems: 'center', gap: espaco.xs },
  forte: { fontWeight: '700' },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.sm, marginTop: espaco.xs },
});
