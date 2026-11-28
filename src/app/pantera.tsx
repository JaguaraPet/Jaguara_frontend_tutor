import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { preco } from '../catalogo/catalogo';
import { Alerta, Botao, Cartao, Esqueleto, Tela, Texto } from '../componentes';
import { PagarComMercadoPago } from '../pagamento/PagarComMercadoPago';
import { mensagemDaApi } from '../pets/erros';
import { dataBr } from '../pets/formulario';
import { cores, espaco } from '../tema/tokens';

type Situacao = {
  plano?: 'GRATUITO' | 'PANTERA';
  vigente?: boolean;
  assinatura?: components['schemas']['Assinatura'];
  precoMensal?: number;
};

const BENEFICIOS = [
  'A Pantera, assistente virtual para as dúvidas do dia a dia do seu pet',
  'Respostas que consideram espécie, idade e alergias do pet',
  'Tudo do plano gratuito: saúde, rotina, agenda e despesas',
];

/**
 * Plano PANTERA (ADR-010, UC-43 FA1): renovação automática no cartão (autorizada uma vez no
 * Mercado Pago) ou só um mês, pago na página do Mercado Pago. Sem fidelidade.
 */
export default function Pantera() {
  const [situacao, setSituacao] = useState<Situacao | null>(null);
  const [assinaturaId, setAssinaturaId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [confirmarCancelamento, setConfirmarCancelamento] = useState(false);

  const consultar = useCallback(async () => {
    const { data } = await api.GET('/assinaturas/atual');
    return (data ?? null) as Situacao | null;
  }, []);

  useEffect(() => {
    let ativo = true;
    consultar()
      .then((s) => ativo && setSituacao(s ?? { plano: 'GRATUITO', vigente: false }))
      .catch(() => ativo && setErro('Não deu para carregar o seu plano agora.'));
    return () => {
      ativo = false;
    };
  }, [consultar]);

  async function conferir() {
    const atual = await consultar();
    if (atual) setSituacao(atual);
    if (atual?.vigente) setAssinaturaId(null);
  }

  /** Renovação automática: autoriza uma vez no Mercado Pago e ele cobra sozinho todo mês. */
  async function assinarAutomatico() {
    setErro(null);
    setEnviando(true);
    const { data, error } = await api.POST('/assinaturas/automatica');
    if (error || !data) {
      setEnviando(false);
      setErro(mensagemDaApi(error));
      return;
    }
    if (!data.ativa && data.urlAutorizacao) await WebBrowser.openBrowserAsync(data.urlAutorizacao);
    await conferir();
    setEnviando(false);
  }

  /** Só um mês: cria a assinatura pendente e paga pela página do Mercado Pago. */
  async function assinarUmMes() {
    setErro(null);
    setEnviando(true);
    const { data, error } = await api.POST('/assinaturas');
    setEnviando(false);
    if (!data?.id) {
      setErro(mensagemDaApi(error));
      return;
    }
    setAssinaturaId(data.id);
  }

  // Sem fidelidade: o acesso continua até o fim do mês já pago.
  async function cancelar() {
    setErro(null);
    setEnviando(true);
    const { data, error } = await api.POST('/assinaturas/atual/cancelamento');
    setEnviando(false);
    setConfirmarCancelamento(false);
    if (error || !data) {
      setErro(mensagemDaApi(error));
      return;
    }
    setSituacao((s) => (s ? { ...s, assinatura: data } : s));
  }

  if (!situacao) {
    return (
      <Tela titulo="Plano PANTERA">
        {erro ? <Alerta tipo="erro" titulo="Plano indisponível" mensagem={erro} /> : <Esqueleto rotulo="Carregando o plano" />}
      </Tela>
    );
  }

  const assinatura = situacao.assinatura;
  const automatica = !!assinatura?.renovacaoAutomatica;

  return (
    <Tela titulo="Plano PANTERA" subtitulo="Converse com a Pantera, a assistente virtual do Jaguara.">
      {erro && <Alerta tipo="erro" titulo="Não deu certo" mensagem={erro} />}
      {situacao.vigente && (
        <Alerta
          tipo="sucesso"
          titulo="Você é PANTERA"
          mensagem={
            assinatura?.status === 'CANCELADA'
              ? `Cancelado. O acesso vale até ${dataBr(assinatura.dataFim)}.`
              : automatica
                ? `Renova sozinho no cartão. Próxima cobrança em ${dataBr(assinatura?.dataFim)}.`
                : `Pago até ${dataBr(assinatura?.dataFim)}. Renove quando quiser.`
          }
        />
      )}

      <Cartao titulo={`${preco(situacao.precoMensal ?? 0)} por mês`} subtitulo="Sem fidelidade">
        <View style={estilos.lista}>
          {BENEFICIOS.map((b) => (
            <Texto key={b}>• {b}</Texto>
          ))}
        </View>
      </Cartao>

      {situacao.vigente ? (
        <>
          <Botao titulo="Conversar com o assistente" larguraTotal onPress={() => router.push('/assistente')} />
          {assinatura?.status === 'ATIVA' && !automatica && (
            <Botao
              titulo="Renovar sozinho no cartão"
              variante="secundaria"
              larguraTotal
              carregando={enviando}
              onPress={() => void assinarAutomatico()}
            />
          )}
          {assinatura?.status === 'ATIVA' &&
            (confirmarCancelamento ? (
              <Cartao
                titulo="Cancelar a assinatura?"
                subtitulo={`Nada mais é cobrado. Você continua PANTERA até ${dataBr(assinatura.dataFim)}.`}
              >
                <View style={estilos.acoes}>
                  <Botao titulo="Cancelar assinatura" variante="perigo" carregando={enviando} onPress={() => void cancelar()} />
                  <Botao titulo="Continuar PANTERA" variante="texto" onPress={() => setConfirmarCancelamento(false)} />
                </View>
              </Cartao>
            ) : (
              <Botao titulo="Cancelar assinatura" variante="texto" onPress={() => setConfirmarCancelamento(true)} />
            ))}
        </>
      ) : assinaturaId ? (
        <PagarComMercadoPago alvo={{ assinaturaId }} valor={situacao.precoMensal} aoPagar={() => void conferir()} />
      ) : (
        <Cartao titulo="Como você quer pagar?">
          <View style={estilos.acoes}>
            <Botao titulo="Renovar sozinho no cartão" larguraTotal carregando={enviando} onPress={() => void assinarAutomatico()} />
            <Texto variante="legenda" cor={cores.textoSecundario}>
              Você autoriza uma vez no Mercado Pago e a cobrança é feita todo mês. Cancele quando quiser.
            </Texto>
            <Botao titulo="Pagar só este mês" variante="secundaria" larguraTotal onPress={() => void assinarUmMes()} />
            <Texto variante="legenda" cor={cores.textoSecundario}>
              PIX, cartão, boleto ou saldo do Mercado Pago. No mês seguinte, você paga de novo se quiser.
            </Texto>
          </View>
        </Cartao>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  lista: { gap: espaco.xs, marginTop: espaco.sm },
  acoes: { gap: espaco.sm, marginTop: espaco.sm },
});
