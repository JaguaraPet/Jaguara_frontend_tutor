import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Cartao, Confirmacao, Esqueleto, Tela, Texto } from '../../componentes';
import { podePagar, quandoSolicitacao, rotuloStatus, rotuloStatusSimples } from '../../agendamento/acompanhamento';
import { mensagemDaApi } from '../../pets/erros';
import { cores, espaco } from '../../tema/tokens';
import { criarEstilos } from '../../tema/estilos';
import { useAtualizarSozinho } from '../../navegacao/useAtualizarSozinho';

type Detalhe = components['schemas']['DetalheSolicitacao'];

const reais = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;
const dataHora = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });

/** Detalhe da solicitação (UC-42): status, histórico, pagamento e cancelamento (RN38). */
export default function DetalheDaSolicitacao() {
  const { solicitacaoId } = useLocalSearchParams<{ solicitacaoId: string }>();
  const [s, setS] = useState<Detalhe | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);
  const [versao, setVersao] = useState(0);
  // A resposta da empresa aparece sem sair da tela.
  useAtualizarSozinho(() => setVersao((v) => v + 1));

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/solicitacoes/{solicitacaoId}', { params: { path: { solicitacaoId } } })
      .then(({ data, error }) => {
        if (!ativo) return;
        setErro(error ? mensagemDaApi(error) : null);
        setS(data ?? null);
      });
    return () => {
      ativo = false;
    };
  }, [solicitacaoId, versao]);

  async function cancelar() {
    setCancelando(true);
    const { error } = await api.POST('/solicitacoes/{solicitacaoId}/cancelamento', {
      params: { path: { solicitacaoId } },
    });
    setCancelando(false);
    setConfirmando(false);
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Solicitação não cancelada', mensagem: mensagemDaApi(error) }
        : { tipo: 'sucesso', titulo: 'Solicitação cancelada', mensagem: 'A empresa foi avisada.' },
    );
    setVersao((v) => v + 1);
  }

  if (erro) {
    return (
      <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo="Solicitação">
        <Alerta tipo="erro" titulo="Solicitação indisponível" mensagem={erro} />
        <Botao titulo="Voltar" variante="secundaria" onPress={() => router.back()} />
      </Tela>
    );
  }
  if (!s) {
    return (
      <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo="Solicitação">
        <Esqueleto rotulo="Carregando a solicitação" />
      </Tela>
    );
  }

  const aceita = s.status === 'ACEITA';

  return (
    <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo={s.servico.nome} subtitulo={`${s.empresa.nome} · ${s.pet.nome}`}>
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      <Cartao titulo={rotuloStatus(s)} subtitulo={`${aceita ? 'Horário confirmado' : 'Horário pedido'}: ${quandoSolicitacao(s)}`}>
        {s.agendamento && <Texto>Valor contratado: {reais(s.agendamento.precoContratado)}</Texto>}
        {s.motivoRecusa && <Texto>Motivo da recusa: {s.motivoRecusa}</Texto>}
        {s.adicionais.length > 0 && (
          <Texto>
            {s.diarias ? 'Durante a estadia (a empresa marca o horário)' : 'Na mesma visita, em seguida'}:{' '}
            {s.adicionais.map((a) => `${a.nome} (${a.duracaoMinutos} min)`).join(', ')}
          </Texto>
        )}
        {s.observacoes && <Texto variante="legenda">Suas observações: {s.observacoes}</Texto>}
      </Cartao>

      {podePagar(s) && s.agendamento && (
        <Botao
          titulo="Pagar"
          larguraTotal
          onPress={() =>
            router.push({
              pathname: '/pagar/[agendamentoId]',
              params: { agendamentoId: s.agendamento!.id, servico: s.servico.nome, valor: String(s.agendamento!.precoContratado) },
            })
          }
        />
      )}

      {s.podeCancelar && !confirmando && (
        <Botao titulo="Cancelar solicitação" variante="secundaria" larguraTotal onPress={() => setConfirmando(true)} />
      )}
      <Confirmacao
        aberta={confirmando}
        titulo="Cancelar esta solicitação?"
        mensagem={aceita ? 'O agendamento será desfeito e o horário volta a ficar livre.' : 'A empresa deixa de analisar o pedido.'}
        confirmar="Confirmar cancelamento"
        carregando={cancelando}
        aoConfirmar={() => void cancelar()}
        aoCancelar={() => setConfirmando(false)}
      />
      {!s.podeCancelar && s.motivoSemCancelamento && (s.status === 'PENDENTE' || aceita) && (
        <Texto variante="legenda" cor={cores.textoSecundario}>
          {s.motivoSemCancelamento}
        </Texto>
      )}

      <Texto variante="titulo2">Histórico</Texto>
      {s.historico.map((h, i) => (
        <View key={`${h.dataHora}-${i}`} style={estilos.historico} accessible>
          <Texto variante="legenda" cor={cores.textoSecundario}>
            {dataHora(h.dataHora)} · {h.autor}
          </Texto>
          <Texto>{rotuloStatusSimples(h.statusNovo)}</Texto>
          {h.descricao ? <Texto variante="legenda">{h.descricao}</Texto> : null}
        </View>
      ))}
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  acoes: { flexDirection: 'row', gap: espaco.sm },
  historico: { gap: espaco.xs, paddingBottom: espaco.sm, borderBottomWidth: 1, borderBottomColor: cores.borda, alignSelf: 'stretch' },
}));
