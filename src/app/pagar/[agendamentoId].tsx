import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Botao, Tela } from '../../componentes';
import { PagarComMercadoPago, type Alvo } from '../../pagamento/PagarComMercadoPago';

const reais = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;

/**
 * Realizar pagamento (UC-44, RN27, RN39): um atendimento (antes, no dia, depois ou só os
 * adicionais), um pedido de produtos, um pacote de diárias ou a mensalidade de um plano. O tutor
 * paga na página do Mercado Pago; a API cobra só o que falta pagar.
 */
export default function Pagar() {
  const { agendamentoId, servico, valor, tipo } = useLocalSearchParams<{
    agendamentoId: string;
    servico?: string;
    valor?: string;
    tipo?: 'atendimento' | 'pedido' | 'pacote' | 'plano';
  }>();
  const alvo: Alvo =
    tipo === 'pedido'
      ? { pedidoId: agendamentoId }
      : tipo === 'pacote'
        ? { pacoteId: agendamentoId }
        : tipo === 'plano'
          ? { assinaturaClienteId: agendamentoId }
          : { agendamentoId };
  const [pago, setPago] = useState(false);
  const titulo = servico ? `Pagar ${servico}` : 'Pagamento';
  const subtitulo = valor ? `${tipo ? 'Falta pagar' : 'Valor contratado'}: ${reais(Number(valor))}` : undefined;

  return (
    <Tela titulo={titulo} subtitulo={subtitulo}>
      <PagarComMercadoPago alvo={alvo} valor={valor ? Number(valor) : undefined} aoPagar={() => setPago(true)} />
      {pago && <Botao titulo="Voltar" larguraTotal onPress={() => router.back()} />}
    </Tela>
  );
}
