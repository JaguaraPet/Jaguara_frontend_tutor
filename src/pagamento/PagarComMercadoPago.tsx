import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { Alerta, Botao, Cartao, Icone, Texto } from '../componentes';
import { mensagemDaApi } from '../pets/erros';
import { cores, espaco } from '../tema/tokens';

export type Pagamento = components['schemas']['Pagamento'];

/** O que se paga: um atendimento, um pedido, um pacote, a mensalidade de um plano ou o PANTERA. */
export type Alvo =
  | { agendamentoId: string }
  | { pedidoId: string }
  | { pacoteId: string }
  | { assinaturaClienteId: string }
  | { assinaturaId: string };

/** Depois de voltar do Mercado Pago, quanto tempo a tela espera a confirmação chegar. */
const CONFERIR_MS = 3000;
const TENTATIVAS = 20;

type Estado =
  | { tipo: 'pronto' }
  | { tipo: 'abrindo' }
  | { tipo: 'conferindo'; pagamentoId: string }
  | { tipo: 'pago'; valor: number }
  | { tipo: 'aguardando'; pagamentoId: string }
  | { tipo: 'recusado' }
  | { tipo: 'erro'; mensagem: string };

/**
 * Pagar pelo Mercado Pago (UC-44): o tutor toca em Pagar, escolhe PIX, cartão, boleto ou saldo na
 * página do Mercado Pago e volta para o app, que confere a confirmação. O app nunca vê os dados do
 * cartão, e o dinheiro cai na conta da empresa (ou do Jaguara, no PANTERA).
 */
export function PagarComMercadoPago({
  alvo,
  valor,
  aoPagar,
}: {
  alvo: Alvo;
  valor?: number;
  /** Confirmado: a tela recarrega o que depende do pagamento. */
  aoPagar?: () => void;
}) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'pronto' });
  const montado = useRef(true);
  useEffect(
    () => () => {
      montado.current = false;
    },
    [],
  );

  /** Pergunta ao Jaguara até o Mercado Pago confirmar (ou desistir de esperar). */
  async function conferir(pagamentoId: string) {
    setEstado({ tipo: 'conferindo', pagamentoId });
    for (let i = 0; i < TENTATIVAS && montado.current; i++) {
      const { data } = await api.GET('/pagamentos/{pagamentoId}', { params: { path: { pagamentoId } } });
      if (data?.status === 'ACEITO') {
        setEstado({ tipo: 'pago', valor: data.valor });
        aoPagar?.();
        return;
      }
      if (data?.status === 'RECUSADO' || data?.status === 'CANCELADO') {
        setEstado({ tipo: 'recusado' });
        return;
      }
      await new Promise((r) => setTimeout(r, CONFERIR_MS));
    }
    if (montado.current) setEstado({ tipo: 'aguardando', pagamentoId });
  }

  async function pagar() {
    setEstado({ tipo: 'abrindo' });
    const { data, error } = await api.POST('/pagamentos', { body: alvo });
    if (error || !data?.id) {
      setEstado({ tipo: 'erro', mensagem: mensagemDaApi(error) });
      return;
    }
    if (data.status === 'ACEITO') {
      setEstado({ tipo: 'pago', valor: data.valor ?? valor ?? 0 });
      aoPagar?.();
      return;
    }
    if (data.urlPagamento) await WebBrowser.openBrowserAsync(data.urlPagamento);
    await conferir(data.id);
  }

  if (estado.tipo === 'pago') {
    return (
      <Alerta
        tipo="sucesso"
        titulo="Pagamento confirmado"
        mensagem={`Recebemos R$ ${estado.valor.toFixed(2).replace('.', ',')}. O comprovante está no Mercado Pago e em Pagamentos.`}
      />
    );
  }

  return (
    <Cartao titulo="Pagar com Mercado Pago" subtitulo="PIX, cartão de crédito ou débito, boleto ou saldo do Mercado Pago.">
      <View style={estilos.linha}>
        <Icone nome="shield-check-outline" tamanho={20} cor={cores.sucesso} />
        <Texto variante="legenda" cor={cores.textoSecundario}>
          Você paga na página segura do Mercado Pago. O app não vê os dados do seu cartão.
        </Texto>
      </View>
      {estado.tipo === 'erro' && <Alerta tipo="erro" titulo="Não deu para pagar pelo app" mensagem={estado.mensagem} />}
      {estado.tipo === 'recusado' && (
        <Alerta tipo="erro" titulo="Pagamento não aprovado" mensagem="Nada foi cobrado. Tente de novo com outro meio." />
      )}
      {estado.tipo === 'aguardando' && (
        <Alerta
          tipo="info"
          titulo="Esperando a confirmação"
          mensagem="PIX e cartão confirmam em instantes; boleto, em até 3 dias úteis. Você pode sair desta tela: o pagamento aparece em Pagamentos."
        />
      )}
      {estado.tipo === 'conferindo' ? (
        <Botao titulo="Conferindo o pagamento…" variante="secundaria" larguraTotal carregando onPress={() => undefined} />
      ) : estado.tipo === 'aguardando' ? (
        <Botao titulo="Já paguei, conferir" variante="secundaria" larguraTotal onPress={() => void conferir(estado.pagamentoId)} />
      ) : (
        <Botao
          titulo={valor ? `Pagar R$ ${valor.toFixed(2).replace('.', ',')}` : 'Pagar'}
          larguraTotal
          carregando={estado.tipo === 'abrindo'}
          onPress={() => void pagar()}
        />
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', gap: espaco.sm, alignItems: 'center', marginBottom: espaco.sm },
});
