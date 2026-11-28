import { router } from 'expo-router';
import type { components } from '../api/esquema';

export type Conta = components['schemas']['Conta'];
export type SituacaoConta = components['schemas']['SituacaoConta'];

export const reais = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;

export const SITUACAO_CONTA: Record<SituacaoConta, string> = {
  PAGA: 'Pago',
  PARCIAL: 'Falta parte',
  A_PAGAR: 'A pagar',
  SEM_VALOR: 'Sem custo',
};

export type TipoPagamento = 'atendimento' | 'pedido' | 'pacote' | 'plano';

/**
 * Abre a tela de pagar de uma conta (atendimento, pedido de produtos ou pacote de diárias), com
 * o que falta pagar. O mesmo caminho serve para pagar adiantado, no dia, depois ou só os adicionais.
 */
export function abrirPagamento(tipo: TipoPagamento, id: string, descricao: string, saldo: number) {
  router.push({
    pathname: '/pagar/[agendamentoId]',
    params: { agendamentoId: id, tipo, servico: descricao, valor: String(saldo) },
  });
}

export function abrirPagamentoDaConta(c: Conta) {
  const tipo = c.tipo === 'PEDIDO' ? 'pedido' : c.tipo === 'PACOTE' ? 'pacote' : c.tipo === 'PLANO' ? 'plano' : 'atendimento';
  abrirPagamento(tipo, c.id, c.descricao, c.saldo);
}
