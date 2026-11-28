import { router } from 'expo-router';
import { View } from 'react-native';
import { Botao, Icone, Texto } from '../componentes';
import { abrirPagamento, reais } from '../pagamento/contas';
import type { SituacaoConta } from '../pagamento/contas';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';

interface Props {
  agendamentoId: string;
  titulo: string;
  pet?: string;
  situacao?: SituacaoConta;
  /** O que falta pagar; sem ele (no Início), só a situação aparece. */
  saldo?: number;
  pagamentoAntecipado?: boolean;
  estadia?: boolean;
  entradaEm?: string;
}

/**
 * No compromisso com uma empresa: se já está pago ou o botão de pagar (antes, no dia ou depois;
 * com o aviso quando a empresa pede pagamento antecipado) e, na hospedagem ou creche, o diário.
 */
export function ContaDoAgendamento({ agendamentoId, titulo, pet, situacao, saldo, pagamentoAntecipado, estadia, entradaEm }: Props) {
  const pago = situacao === 'PAGA' || situacao === 'SEM_VALOR';
  return (
    <View style={estilos.bloco}>
      {pago ? (
        <View style={estilos.linha}>
          <Icone nome="cash-check" tamanho={18} cor={cores.sucesso} />
          <Texto cor={cores.sucesso}>{situacao === 'SEM_VALOR' ? 'Sem custo (pacote ou cortesia)' : 'Pago'}</Texto>
        </View>
      ) : situacao && typeof saldo === 'number' && saldo > 0 ? (
        <>
          <Texto variante="legenda" cor={pagamentoAntecipado ? cores.alerta : cores.textoSecundario}>
            {pagamentoAntecipado
              ? 'A empresa pede o pagamento antes do horário.'
              : situacao === 'PARCIAL'
                ? `Falta ${reais(saldo)}: pague agora ou depois.`
                : 'Pague agora pelo app ou no dia, no local.'}
          </Texto>
          <Botao
            titulo={`Pagar ${reais(saldo)}`}
            variante={pagamentoAntecipado ? 'primaria' : 'secundaria'}
            icone="cash-multiple"
            accessibilityLabel={`Pagar ${reais(saldo)} de ${titulo}`}
            onPress={() => abrirPagamento('atendimento', agendamentoId, titulo, saldo)}
          />
        </>
      ) : situacao === 'A_PAGAR' || situacao === 'PARCIAL' ? (
        <View style={estilos.linha}>
          <Icone nome="cash-multiple" tamanho={18} cor={cores.alerta} />
          <Texto cor={cores.alerta}>{pagamentoAntecipado ? 'Pagamento antecipado pendente' : 'A pagar'}</Texto>
        </View>
      ) : null}
      {estadia && (
        <Botao
          titulo={entradaEm ? 'Ver o diário da estadia' : 'Diário da estadia'}
          variante="texto"
          icone="notebook-outline"
          accessibilityLabel={`Diário da estadia de ${pet ?? 'pet'}`}
          onPress={() =>
            router.push({ pathname: '/estadia/[agendamentoId]', params: { agendamentoId, titulo, pet: pet ?? '', entradaEm: entradaEm ?? '' } })
          }
        />
      )}
    </View>
  );
}

const estilos = criarEstilos(() => ({
  bloco: { gap: espaco.xs },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.xs },
}));
