import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { Abas, Alerta, Botao, Campo, Cartao, Confirmacao, Esqueleto, Opcoes, PainelDaAba, Tela, Texto, Vazio } from '../componentes';
import { abrirPagamento, abrirPagamentoDaConta, reais, SITUACAO_CONTA } from '../pagamento/contas';
import type { Conta } from '../pagamento/contas';
import { useAtualizarSozinho } from '../navegacao/useAtualizarSozinho';
import { mensagemDaApi } from '../pets/erros';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';

type Pagamento = components['schemas']['PagamentoDetalhado'];
type Pedido = components['schemas']['Pedido'];
type Pacote = components['schemas']['Pacote'];
type PlanoAssinado = components['schemas']['AssinaturaCliente'];
type Filtro = 'TODOS' | 'ACEITO' | 'PENDENTE' | 'RECUSADO';
type Parte = 'apagar' | 'pagos' | 'pedidos' | 'planos';

const STATUS: Record<string, string> = {
  ACEITO: 'Pago',
  PENDENTE: 'Aguardando',
  RECUSADO: 'Recusado',
  CANCELADO: 'Cancelado',
};
const REEMBOLSO: Record<string, string> = {
  EM_ANALISE: 'Reembolso em análise',
  APROVADO: 'Reembolso aprovado',
  NEGADO: 'Reembolso negado',
};
const METODO: Record<string, string> = {
  PIX: 'PIX',
  CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito',
  BOLETO: 'Boleto',
  DINHEIRO: 'Dinheiro',
  MERCADO_PAGO: 'Mercado Pago',
};
const SITUACAO_PLANO: Record<string, string> = {
  PENDENTE: 'Esperando o pagamento',
  ATIVA: 'Ativo',
  ATRASADA: 'Mensalidade em aberto',
  CANCELADA: 'Cancelado',
};
const STATUS_PEDIDO: Record<string, string> = {
  RESERVADO: 'Reservado: a loja vai separar',
  SEPARADO: 'Separado: pronto para retirar ou sair para entrega',
  ENTREGUE: 'Entregue',
  CANCELADO: 'Cancelado',
};
const FILTROS: { valor: Filtro; rotulo: string }[] = [
  { valor: 'TODOS', rotulo: 'Todos' },
  { valor: 'ACEITO', rotulo: 'Pagos' },
  { valor: 'PENDENTE', rotulo: 'Aguardando' },
  { valor: 'RECUSADO', rotulo: 'Recusados' },
];

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

/**
 * Pagamentos do tutor (UC-45): o que falta pagar (atendimentos antes, no dia ou depois, os
 * adicionais lançados no atendimento, pedidos e pacotes), o histórico com pedido de reembolso e os
 * pedidos de produtos e pacotes de diárias.
 */
export default function Pagamentos() {
  const params = useLocalSearchParams<{ parte?: Parte }>();
  const [parte, setParte] = useState<Parte>(params.parte ?? 'apagar');
  const [filtro, setFiltro] = useState<Filtro>('TODOS');
  const [lista, setLista] = useState<Pagamento[] | null>(null);
  const [contas, setContas] = useState<Conta[] | null>(null);
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [pacotes, setPacotes] = useState<Pacote[] | null>(null);
  const [planos, setPlanos] = useState<PlanoAssinado[] | null>(null);
  const [cancelandoPlano, setCancelandoPlano] = useState<PlanoAssinado | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [desistindo, setDesistindo] = useState<Pedido | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);
  const [versao, setVersao] = useState(0);
  // Pagamento confirmado e pedido separado pela loja aparecem sem sair da tela.
  useAtualizarSozinho(() => setVersao((v) => v + 1));

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/pagamentos', { params: { query: filtro === 'TODOS' ? {} : { status: filtro } } })
      .then(({ data: pagamentos }) => {
        if (ativo) setLista(pagamentos ?? []);
      });
    return () => {
      ativo = false;
    };
  }, [filtro, versao]);

  useEffect(() => {
    let ativo = true;
    void Promise.all([api.GET('/contas'), api.GET('/pedidos'), api.GET('/pacotes'), api.GET('/planos-assinados')]).then(
      ([c, p, k, a]) => {
        if (!ativo) return;
        setContas(c.data ?? []);
        setPedidos(p.data ?? []);
        setPacotes(k.data ?? []);
        setPlanos(a.data ?? []);
      },
    );
    return () => {
      ativo = false;
    };
  }, [versao]);

  async function reembolsar(p: Pagamento) {
    if (motivo.trim().length < 10) {
      setAviso({ tipo: 'erro', titulo: 'Conte o motivo em pelo menos 10 caracteres.' });
      return;
    }
    setEnviando(true);
    const { error } = await api.POST('/pagamentos/{pagamentoId}/reembolsos', {
      params: { path: { pagamentoId: p.id } },
      body: { motivo: motivo.trim() },
    });
    setEnviando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Reembolso não solicitado', mensagem: mensagemDaApi(error) });
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: 'Reembolso solicitado', mensagem: `${p.contraparte} vai analisar o pedido.` });
    setAberto(null);
    setMotivo('');
    setVersao((v) => v + 1);
  }

  async function desistir(p: Pedido) {
    setEnviando(true);
    const { error } = await api.POST('/pedidos/{pedidoId}/cancelamento', { params: { path: { pedidoId: p.id } } });
    setEnviando(false);
    setDesistindo(null);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Pedido não cancelado', mensagem: mensagemDaApi(error) });
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: `Pedido ${p.codigo} cancelado` });
    setVersao((v) => v + 1);
  }

  async function cancelarPlano(a: PlanoAssinado) {
    setEnviando(true);
    const { error } = await api.POST('/planos-assinados/{assinaturaId}/cancelamento', {
      params: { path: { assinaturaId: a.id } },
    });
    setEnviando(false);
    setCancelandoPlano(null);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Plano não cancelado', mensagem: mensagemDaApi(error) });
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: `Plano ${a.plano} cancelado`, mensagem: 'Nada mais é cobrado; o mês já pago continua valendo.' });
    setVersao((v) => v + 1);
  }

  const totalAPagar = (contas ?? []).reduce((t, c) => t + c.saldo, 0);
  const pedidosAbertos = (pedidos ?? []).filter((p) => p.status === 'RESERVADO' || p.status === 'SEPARADO').length;

  return (
    <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo="Pagamentos" subtitulo="O que falta pagar, o que você já pagou e seus pedidos.">
      <Abas<Parte>
        rotulo="Partes dos pagamentos"
        abas={[
          { chave: 'apagar', rotulo: contas && contas.length > 0 ? `A pagar (${contas.length})` : 'A pagar' },
          { chave: 'pagos', rotulo: 'Pagos' },
          { chave: 'pedidos', rotulo: pedidosAbertos > 0 ? `Pedidos e pacotes (${pedidosAbertos})` : 'Pedidos e pacotes' },
          { chave: 'planos', rotulo: 'Planos' },
        ]}
        ativa={parte}
        aoMudar={(p) => {
          setParte(p);
          setAviso(null);
        }}
      />

      {/* O aviso fica abaixo das abas: ao trocar de aba ele some sem puxar as abas para cima. */}
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      <PainelDaAba chave={parte}>
        {parte === 'apagar' &&
          (contas === null ? (
            <Esqueleto rotulo="Carregando o que falta pagar" />
          ) : contas.length === 0 ? (
            <Vazio icone="check-circle-outline" titulo="Tudo pago." texto="Quando houver um atendimento, pedido ou pacote a pagar, ele aparece aqui." />
          ) : (
            <>
              <Texto variante="legenda" cor={cores.textoSecundario}>
                Falta pagar {reais(totalAPagar)}. Pague antes, no dia ou depois; adicionais lançados no atendimento também aparecem aqui.
              </Texto>
              {contas.map((c) => (
                <Cartao key={`${c.tipo}-${c.id}`} titulo={`${c.descricao}${c.pet ? ` · ${c.pet}` : ''}`} subtitulo={`${c.empresa} · ${data(c.data)}`}>
                  <View style={estilos.linha}>
                    <Texto negrito>{reais(c.saldo)}</Texto>
                    <Texto cor={c.situacao === 'PARCIAL' ? cores.secundaria : cores.alerta}>
                      {c.situacao === 'PARCIAL' ? `Falta parte (pago ${reais(c.pago)})` : SITUACAO_CONTA[c.situacao]}
                    </Texto>
                  </View>
                  {c.pagavelNoApp ? (
                    <Botao
                      titulo={`Pagar ${reais(c.saldo)}`}
                      accessibilityLabel={`Pagar ${reais(c.saldo)} de ${c.descricao}`}
                      onPress={() => abrirPagamentoDaConta(c)}
                    />
                  ) : (
                    <Texto variante="legenda" cor={cores.textoSecundario}>
                      Pague no local: {c.empresa} ainda não recebe pelo app.
                    </Texto>
                  )}
                </Cartao>
              ))}
            </>
          ))}

        {parte === 'pagos' && (
          <>
            <Opcoes<Filtro>
              rotulo="Mostrar"
              opcoes={FILTROS}
              valor={filtro}
              aoMudar={(f) => {
                setFiltro(f);
                setLista(null);
              }}
            />
            {lista === null ? (
              <Esqueleto rotulo="Carregando os pagamentos" />
            ) : lista.length === 0 ? (
              <>
                <Vazio icone="credit-card-search-outline" titulo="Nenhum pagamento encontrado para o filtro selecionado." />
                {filtro !== 'TODOS' && <Botao titulo="Limpar filtro" variante="texto" onPress={() => setFiltro('TODOS')} />}
              </>
            ) : (
              lista.map((p) => (
                <Cartao key={p.id} titulo={`${p.descricao}${p.pet ? ` · ${p.pet}` : ''}`} subtitulo={`${p.contraparte} · ${data(p.dataHora)}`}>
                  <View style={estilos.linha}>
                    <Texto negrito>{reais(p.valor)}</Texto>
                    <Texto cor={p.status === 'ACEITO' ? cores.sucesso : p.status === 'RECUSADO' ? cores.erro : cores.alerta}>
                      {p.noLocal ? 'Pago no local' : (STATUS[p.status] ?? p.status)}
                    </Texto>
                  </View>
                  <Texto variante="legenda" cor={cores.textoSecundario}>
                    {METODO[p.metodo] ?? p.metodo}
                    {p.noLocal ? ' · registrado pela empresa' : ` · transação ${p.codigoTransacao}`}
                    {p.status === 'ACEITO' && p.dataConfirmacao ? ` · confirmado em ${data(p.dataConfirmacao)}` : ''}
                  </Texto>
                  {p.reembolso && <Texto variante="legenda">{REEMBOLSO[p.reembolso.status ?? ''] ?? p.reembolso.status}</Texto>}
                  {p.reembolso?.resposta ? (
                    <Texto variante="legenda" cor={cores.textoSecundario}>
                      Resposta de {p.contraparte}: {p.reembolso.resposta}
                    </Texto>
                  ) : null}
                  {p.reembolso?.status === 'APROVADO' && !p.noLocal ? (
                    <Texto variante="legenda" cor={cores.textoSecundario}>
                      O Mercado Pago devolve no mesmo meio: no Pix, na hora; no cartão, na fatura.
                    </Texto>
                  ) : null}
                  {p.podeReembolsar && aberto !== p.id && (
                    <Botao
                      titulo="Pedir reembolso"
                      variante="texto"
                      accessibilityLabel={`Pedir reembolso de ${p.descricao}`}
                      onPress={() => setAberto(p.id)}
                    />
                  )}
                  {aberto === p.id && (
                    <>
                      <Campo rotulo="Motivo do reembolso" value={motivo} onChangeText={setMotivo} multiline maxLength={1000} />
                      <View style={estilos.acoes}>
                        <Botao titulo="Enviar pedido" carregando={enviando} onPress={() => void reembolsar(p)} />
                        <Botao titulo="Cancelar" variante="texto" onPress={() => setAberto(null)} />
                      </View>
                    </>
                  )}
                </Cartao>
              ))
            )}
          </>
        )}

        {parte === 'pedidos' &&
          (pedidos === null || pacotes === null ? (
            <Esqueleto rotulo="Carregando os pedidos" />
          ) : pedidos.length === 0 && pacotes.length === 0 ? (
            <Vazio icone="shopping-outline" titulo="Nenhum pedido ou pacote." texto="Reserve produtos em Serviços > Produtos, nas lojas em que você é cliente." />
          ) : (
            <>
              {pacotes.map((k) => (
                <Cartao key={k.id} titulo={`Pacote de ${k.diariasTotal} diárias · ${k.pet}`} subtitulo={`${k.servico} · ${k.empresa}`}>
                  <Texto>
                    {k.cancelado ? 'Cancelado' : `${k.diariasRestantes} de ${k.diariasTotal} diárias sobrando`}
                    {k.validoAte ? ` · vale até ${new Date(`${k.validoAte}T12:00:00`).toLocaleDateString('pt-BR')}` : ''}
                  </Texto>
                  <View style={estilos.barra} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: k.diariasTotal, now: k.diariasUsadas }}>
                    <View style={[estilos.barraCheia, { width: `${(k.diariasUsadas / k.diariasTotal) * 100}%` }]} />
                  </View>
                  {!k.cancelado && k.saldo > 0 && (
                    <Botao titulo={`Pagar ${reais(k.saldo)}`} onPress={() => abrirPagamento('pacote', k.id, `Pacote de ${k.diariasTotal} diárias`, k.saldo)} />
                  )}
                </Cartao>
              ))}
              {pedidos.map((p) => (
                <Cartao key={p.id} titulo={`Pedido ${p.codigo} · ${p.empresa}`} subtitulo={`${data(p.criadoEm)} · ${p.entrega === 'RETIRADA' ? 'retirar na loja' : 'entrega da própria loja'}`}>
                  <Texto>{STATUS_PEDIDO[p.status] ?? p.status}</Texto>
                  {p.itens.map((i) => (
                    <Texto key={i.produtoId} variante="legenda" cor={cores.textoSecundario}>
                      {i.quantidade} × {i.nome} · {reais(i.valorUnitario * i.quantidade)}
                    </Texto>
                  ))}
                  <View style={estilos.linha}>
                    <Texto negrito>{reais(p.total)}</Texto>
                    <Texto cor={p.situacaoPagamento === 'PAGA' ? cores.sucesso : cores.alerta}>{SITUACAO_CONTA[p.situacaoPagamento]}</Texto>
                  </View>
                  <View style={estilos.acoes}>
                    {p.status !== 'CANCELADO' && p.saldo > 0 && (
                      <Botao titulo={`Pagar ${reais(p.saldo)}`} onPress={() => abrirPagamento('pedido', p.id, `Pedido ${p.codigo}`, p.saldo)} />
                    )}
                    {p.status === 'RESERVADO' && p.pago === 0 && (
                      <Botao titulo="Desistir" variante="texto" accessibilityLabel={`Desistir do pedido ${p.codigo}`} onPress={() => setDesistindo(p)} />
                    )}
                  </View>
                </Cartao>
              ))}
            </>
          ))}
        {parte === 'planos' &&
          (planos === null ? (
            <Esqueleto rotulo="Carregando os planos" />
          ) : planos.length === 0 ? (
            <Vazio icone="calendar-sync-outline" titulo="Nenhum plano." texto="Assine um plano mensal na página da empresa, em Serviços." />
          ) : (
            planos.map((a) => (
              <Cartao key={a.id} titulo={`${a.plano} · ${a.pet}`} subtitulo={`${a.empresa} · ${reais(a.valorMensal)} por mês`}>
                <Texto cor={a.status === 'ATIVA' ? cores.sucesso : a.status === 'CANCELADA' ? cores.textoSecundario : cores.alerta}>
                  {SITUACAO_PLANO[a.status] ?? a.status}
                  {a.automatica ? ' · cobrança automática no cartão' : ' · mensalidade paga no app ou no local'}
                  {a.periodoAte ? ` · vale até ${data(a.periodoAte)}` : ''}
                </Texto>
                {a.usos.map((u) => (
                  <Texto key={u.servicoId} variante="legenda">
                    {u.servico}: {u.usados} de {u.total} neste mês
                  </Texto>
                ))}
                <View style={estilos.acoes}>
                  {a.urlAutorizacao && (
                    <Botao titulo="Autorizar no Mercado Pago" onPress={() => void WebBrowser.openBrowserAsync(a.urlAutorizacao!)} />
                  )}
                  {a.status !== 'CANCELADA' && (
                    <Botao titulo="Cancelar plano" variante="texto" accessibilityLabel={`Cancelar o plano ${a.plano} de ${a.pet}`} onPress={() => setCancelandoPlano(a)} />
                  )}
                </View>
              </Cartao>
            ))
          ))}
      </PainelDaAba>

      <Confirmacao
        aberta={!!cancelandoPlano}
        titulo={`Cancelar o plano ${cancelandoPlano?.plano ?? ''}?`}
        mensagem="Nada mais é cobrado. O que já foi pago vale até o fim do mês."
        confirmar="Cancelar plano"
        perigo
        carregando={enviando}
        aoConfirmar={() => cancelandoPlano && void cancelarPlano(cancelandoPlano)}
        aoCancelar={() => setCancelandoPlano(null)}
        cancelar="Manter o plano"
      />

      <Confirmacao
        aberta={!!desistindo}
        titulo={`Desistir do pedido ${desistindo?.codigo ?? ''}?`}
        mensagem="A loja deixa de separar os produtos."
        confirmar="Desistir do pedido"
        perigo
        carregando={enviando}
        aoConfirmar={() => desistindo && void desistir(desistindo)}
        aoCancelar={() => setDesistindo(null)}
        cancelar="Manter o pedido"
      />
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  linha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
  barra: { height: 6, borderRadius: 999, backgroundColor: cores.superficie, overflow: 'hidden' },
  barraCheia: { height: '100%', backgroundColor: cores.primaria, borderRadius: 999 },
}));
