import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { TIPOS_EVENTO } from '../agenda/agenda';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { Abas, avisar, Botao, Campo, Cartao, Esqueleto, Opcoes, OpcoesMultiplas, PainelDaAba, Tela, Texto, Vazio } from '../componentes';
import type { Aba as AbaDaTela } from '../componentes';
import { useAtualizarSozinho } from '../navegacao/useAtualizarSozinho';
import { apagarAviso, apagarAvisosLidos, atualizarNaoLidas, marcarLida, marcarTodasLidas, useNaoLidas } from '../notificacoes/naoLidas';
import { ItemAviso, quandoCurto } from '../notificacoes/ItemAviso';
import { adiarAviso } from '../notificacoes/push';
import { mensagemDaApi } from '../pets/erros';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';

type Notificacao = components['schemas']['Notificacao'];
type Configuracao = components['schemas']['ConfiguracaoNotificacao'];
type Canal = 'PUSH' | 'EMAIL';
type Aba = 'RECENTES' | 'ANTIGAS' | 'PROXIMOS' | 'PREFERENCIAS';
type Unidade = 'min' | 'h' | 'd';

/** Antecedências prontas, em minutos (RN37); outras entram pelo "Outro tempo". */
const ANTECEDENCIAS: { valor: string; rotulo: string }[] = [
  { valor: '0', rotulo: 'Na hora' },
  { valor: '15', rotulo: '15 min antes' },
  { valor: '30', rotulo: '30 min antes' },
  { valor: '60', rotulo: '1 h antes' },
  { valor: '120', rotulo: '2 h antes' },
  { valor: '1440', rotulo: '1 dia antes' },
  { valor: '2880', rotulo: '2 dias antes' },
];
const MAXIMO_AVISOS = 5;
/** Recebido há até 7 dias fica em Recentes; de 8 a 30 dias, em Antigas. */
const DIAS_RECENTES = 7;
const recente = (n: Notificacao, agora: number) =>
  agora - new Date(n.dataEnvio ?? n.dataProgramada ?? 0).getTime() <= DIAS_RECENTES * 24 * 60 * 60 * 1000;
const MAXIMO_MINUTOS = 7 * 24 * 60;
const MINUTOS: Record<Unidade, number> = { min: 1, h: 60, d: 1440 };

/** "45 min antes", "3 h antes", "3 dias antes". */
function rotuloAntecedencia(m: number): string {
  if (m === 0) return 'Na hora';
  if (m % 1440 === 0) return `${m / 1440} ${m === 1440 ? 'dia' : 'dias'} antes`;
  if (m % 60 === 0) return `${m / 60} h antes`;
  return `${m} min antes`;
}

const rotuloTipo = (t?: string) => TIPOS_EVENTO.find((x) => x.valor === t)?.rotulo ?? t ?? '';
/** Lembrete programado: "02/12 09:00". */
const quando = (iso?: string) =>
  iso
    ? new Date(iso)
        .toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
        .replace(',', '')
    : '';

/** Canais e antecedências escolhidos; a API devolve o padrão quando a pessoa não mexeu. */
const canaisDe = (c: Configuracao): Canal[] => (c.canais ?? ['PUSH']).filter((x): x is Canal => x === 'PUSH' || x === 'EMAIL');
const antecedenciasDe = (c: Configuracao): number[] => c.antecedencias ?? [0];

/**
 * Notificações (UC-31): avisos recentes (até 7 dias) e antigos (até 30 dias, depois somem
 * sozinhos), que dá para apagar um a um ou todos os lidos; os próximos lembretes; e a preferência
 * de cada tipo (RN37). Dá
 * para receber no celular e por e-mail ao mesmo tempo, ter mais de um aviso (1 dia antes e na
 * hora), escolher um tempo próprio e, num aviso recebido, pedir para lembrar de novo mais tarde.
 */
export default function Notificacoes() {
  const [aba, setAba] = useState<Aba>('RECENTES');
  const [avisos, setAvisos] = useState<Notificacao[] | null>(null);
  const [configuracoes, setConfiguracoes] = useState<Configuracao[]>([]);
  const [versao, setVersao] = useState(0);
  // Hora da última busca, para separar Recentes de Antigas.
  const [agora, setAgora] = useState(0);
  const naoLidas = useNaoLidas();
  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  // A lista fica em dia sozinha: ao abrir a tela, a cada 20 s e quando chega um aviso novo (o
  // número do sino muda). Antes ela só carregava na primeira vez e o aviso novo não aparecia.
  useFocusEffect(recarregar);
  useAtualizarSozinho(recarregar);
  // Só quando o número sobe (chegou aviso): ao ler ou apagar, a lista já está certa.
  const [ultimoNumero, setUltimoNumero] = useState(naoLidas);
  if (naoLidas !== ultimoNumero) {
    setUltimoNumero(naoLidas);
    if (naoLidas > ultimoNumero) recarregar();
  }

  useEffect(() => {
    let ativo = true;
    void Promise.all([api.GET('/notificacoes'), api.GET('/notificacoes/configuracoes')])
      .then(([n, c]) => {
        if (!ativo) return;
        setAgora(Date.now());
        setAvisos(n.data ?? []);
        setConfiguracoes(c.data ?? []);
        // A lista e o número do sino ficam iguais (também quando a tela abre direto pelo endereço).
        void atualizarNaoLidas().catch(() => null);
      })
      // Sem conexão: a tela mostra a lista vazia em vez de quebrar.
      .catch(() => setAvisos((atual) => atual ?? []));
    return () => {
      ativo = false;
    };
  }, [versao]);

  async function salvar(c: Configuracao, mudanca: { canais?: Canal[]; antecedencias?: number[]; ativa?: boolean }) {
    const nova = {
      canais: mudanca.canais ?? canaisDe(c),
      antecedencias: [...new Set(mudanca.antecedencias ?? antecedenciasDe(c))].sort((a, b) => b - a),
      ativa: mudanca.ativa ?? c.ativa ?? true,
    };
    if (nova.canais.length === 0) {
      avisar('Escolha ao menos um jeito de receber', 'erro');
      return;
    }
    if (nova.antecedencias.length === 0) {
      avisar('Escolha ao menos um horário de aviso', 'erro');
      return;
    }
    if (nova.antecedencias.length > MAXIMO_AVISOS) {
      avisar(`Até ${MAXIMO_AVISOS} avisos por tipo`, 'erro');
      return;
    }
    setConfiguracoes((lista) => lista.map((x) => (x.tipoEvento === c.tipoEvento ? { ...x, ...nova } : x)));
    const { error } = await api.PUT('/notificacoes/configuracoes/{tipoEvento}', {
      params: { path: { tipoEvento: c.tipoEvento! } },
      body: nova,
    });
    if (error) {
      setConfiguracoes((lista) => lista.map((x) => (x.tipoEvento === c.tipoEvento ? c : x)));
      avisar(`Preferência não salva: ${mensagemDaApi(error)}`, 'erro');
      return;
    }
    avisar(`${rotuloTipo(c.tipoEvento)}: preferência salva`);
  }

  async function adiar(n: Notificacao, minutos: number) {
    const ok = await adiarAviso(n.id!, minutos);
    avisar(ok ? `Combinado: lembro de novo ${minutos < 60 ? `em ${minutos} minutos` : 'em 1 hora'}` : 'Não foi possível adiar', ok ? 'sucesso' : 'erro');
    if (ok) recarregar();
  }

  /** Abre o aviso: some o destaque de novo e o número do sino diminui. */
  async function lida(n: Notificacao) {
    if (n.lida) return;
    setAvisos((lista) => lista?.map((x) => (x.id === n.id ? { ...x, lida: true } : x)) ?? null);
    if (!(await marcarLida(n.id!))) {
      setAvisos((lista) => lista?.map((x) => (x.id === n.id ? { ...x, lida: false } : x)) ?? null);
      avisar('Não foi possível marcar como lida', 'erro');
    }
  }

  async function todasLidas() {
    const antes = avisos;
    setAvisos((lista) => lista?.map((x) => ({ ...x, lida: true })) ?? null);
    if (!(await marcarTodasLidas())) {
      setAvisos(antes);
      avisar('Não foi possível marcar como lidas', 'erro');
      return;
    }
    avisar('Todas marcadas como lidas');
  }

  /** Tira um aviso da lista na hora; se a API recusar, ele volta. */
  async function apagar(n: Notificacao) {
    const antes = avisos;
    setAvisos((lista) => lista?.filter((x) => x.id !== n.id) ?? null);
    if (!(await apagarAviso(n.id!))) {
      setAvisos(antes);
      avisar('Não foi possível apagar o aviso', 'erro');
    }
  }

  async function apagarLidas() {
    const antes = avisos;
    setAvisos((lista) => lista?.filter((x) => x.status !== 'ENVIADA' || !x.lida) ?? null);
    const apagadas = await apagarAvisosLidos();
    if (apagadas === null) {
      setAvisos(antes);
      avisar('Não foi possível apagar os avisos lidos', 'erro');
      return;
    }
    avisar(apagadas === 1 ? '1 aviso apagado' : `${apagadas} avisos apagados`);
  }

  const recebidos = (avisos ?? []).filter((n) => n.status === 'ENVIADA');
  const recentes = recebidos.filter((n) => recente(n, agora));
  const antigas = recebidos.filter((n) => !recente(n, agora));
  const programados = (avisos ?? []).filter((n) => n.status === 'AGENDADA');
  const daAba = aba === 'ANTIGAS' ? antigas : recentes;
  const novas = daAba.filter((n) => !n.lida).length;
  const lidas = recebidos.filter((n) => n.lida).length;
  const abas: AbaDaTela<Aba>[] = [
    { chave: 'RECENTES', rotulo: 'Recentes', contador: recentes.filter((n) => !n.lida).length },
    { chave: 'ANTIGAS', rotulo: 'Antigas', contador: antigas.filter((n) => !n.lida).length },
    { chave: 'PROXIMOS', rotulo: 'Próximos' },
    { chave: 'PREFERENCIAS', rotulo: 'Preferências' },
  ];

  const listaRecebidos = (lista: Notificacao[], vazio: string) =>
    lista.length === 0 ? (
      <Vazio icone="bell-outline" titulo={vazio} />
    ) : (
      <View style={estilos.lista}>
        {lista.map((n) => (
          <ItemAviso
            key={n.id}
            titulo={n.titulo ?? ''}
            mensagem={n.mensagem ?? ''}
            quando={quandoCurto(n.dataEnvio)}
            nova={!n.lida}
            aoAbrir={() => void lida(n)}
            aoAdiar={(minutos) => void adiar(n, minutos)}
            aoApagar={() => void apagar(n)}
          />
        ))}
      </View>
    );

  const recebidosDaAba = aba === 'RECENTES' || aba === 'ANTIGAS';

  return (
    <Tela titulo="Notificações" aoAtualizar={recarregar}>
      <Abas abas={abas} ativa={aba} aoMudar={setAba} rotulo="Notificações" />

      <PainelDaAba chave={aba}>
        {recebidosDaAba && avisos !== null && (novas > 0 || lidas > 0) && (
          <View style={estilos.cabecalho}>
            {novas > 0 && <Botao titulo="Marcar todas como lidas" variante="texto" icone="check-all" onPress={() => void todasLidas()} />}
            {lidas > 0 && <Botao titulo="Apagar as lidas" variante="texto" icone="delete-sweep-outline" onPress={() => void apagarLidas()} />}
          </View>
        )}
        {avisos === null && aba !== 'PREFERENCIAS' ? (
          <Esqueleto rotulo="Carregando as notificações" />
        ) : aba === 'RECENTES' ? (
          listaRecebidos(recentes, 'Nenhum aviso nos últimos 7 dias.')
        ) : aba === 'ANTIGAS' ? (
          <>
            <Texto variante="legenda" cor={cores.textoSecundario}>
              Avisos de 8 a 30 dias atrás. Depois de 30 dias eles são apagados sozinhos.
            </Texto>
            {listaRecebidos(antigas, 'Nenhum aviso antigo.')}
          </>
        ) : aba === 'PROXIMOS' ? (
          programados.length === 0 ? (
            <Vazio icone="bell-sleep-outline" titulo="Nenhum lembrete programado." />
          ) : (
            <View style={estilos.lista}>
              {programados.map((n) => (
                <ItemAviso key={n.id} titulo={n.titulo ?? ''} mensagem={n.mensagem ?? ''} quando={quando(n.dataProgramada)} />
              ))}
            </View>
          )
        ) : (
          configuracoes.map((c) => <PreferenciaDoTipo key={c.tipoEvento} c={c} aoSalvar={(m) => void salvar(c, m)} />)
        )}
      </PainelDaAba>
    </Tela>
  );
}

/** Um tipo de compromisso: liga ou desliga, por onde avisar e quando (vários horários). */
function PreferenciaDoTipo({
  c,
  aoSalvar,
}: {
  c: Configuracao;
  aoSalvar: (m: { canais?: Canal[]; antecedencias?: number[]; ativa?: boolean }) => void;
}) {
  const [outro, setOutro] = useState(false);
  const [numero, setNumero] = useState('');
  const [unidade, setUnidade] = useState<Unidade>('min');
  const tipo = rotuloTipo(c.tipoEvento);
  const ativa = c.ativa ?? true;
  const escolhidas = antecedenciasDe(c);
  // As prontas mais as próprias da pessoa (ex.: 45 min), todas como fichas de marcar.
  const fichas = [
    ...ANTECEDENCIAS,
    ...escolhidas
      .filter((m) => !ANTECEDENCIAS.some((a) => Number(a.valor) === m))
      .map((m) => ({ valor: String(m), rotulo: rotuloAntecedencia(m) })),
  ].sort((a, b) => Number(a.valor) - Number(b.valor));

  function adicionarOutro() {
    const minutos = Math.round(Number(numero.replace(',', '.')) * MINUTOS[unidade]);
    if (!(minutos > 0) || minutos > MAXIMO_MINUTOS) {
      avisar('Escolha um tempo de até 7 dias', 'erro');
      return;
    }
    aoSalvar({ antecedencias: [...escolhidas, minutos] });
    setOutro(false);
    setNumero('');
  }

  return (
    <Cartao titulo={tipo}>
      <Opcoes
        rotulo={`Lembretes de ${tipo}`}
        opcoes={[
          { valor: 'SIM', rotulo: 'Avisar' },
          { valor: 'NAO', rotulo: 'Não avisar' },
        ]}
        valor={ativa ? 'SIM' : 'NAO'}
        aoMudar={(v) => aoSalvar({ ativa: v === 'SIM' })}
        colunas={2}
      />
      {ativa && (
        <>
          <Texto variante="legenda" negrito>
            Como receber
          </Texto>
          <OpcoesMultiplas<Canal>
            rotulo={`Como receber ${tipo}`}
            opcoes={[
              { valor: 'PUSH', rotulo: 'No celular' },
              { valor: 'EMAIL', rotulo: 'Por e-mail' },
            ]}
            valores={canaisDe(c)}
            aoMudar={(canais) => aoSalvar({ canais })}
            colunas={2}
          />
          <Texto variante="legenda" negrito>
            Quando avisar (até {MAXIMO_AVISOS})
          </Texto>
          <OpcoesMultiplas
            rotulo={`Quando avisar ${tipo}`}
            opcoes={fichas}
            valores={escolhidas.map(String)}
            aoMudar={(v) => aoSalvar({ antecedencias: v.map(Number) })}
            colunas={2}
          />
          {outro ? (
            <View style={estilos.outro}>
              <View style={estilos.outroNumero}>
                <Campo seletor="numero" minimo={1} rotulo="Quanto antes" keyboardType="numeric" value={numero} onChangeText={setNumero} />
              </View>
              <Opcoes<Unidade>
                rotulo="Unidade"
                opcoes={[
                  { valor: 'min', rotulo: 'min' },
                  { valor: 'h', rotulo: 'horas' },
                  { valor: 'd', rotulo: 'dias' },
                ]}
                valor={unidade}
                aoMudar={setUnidade}
                colunas={3}
              />
              <View style={estilos.outroAcoes}>
                <Botao titulo="Adicionar aviso" variante="secundaria" onPress={adicionarOutro} />
                <Botao titulo="Cancelar" variante="texto" onPress={() => setOutro(false)} />
              </View>
            </View>
          ) : (
            escolhidas.length < MAXIMO_AVISOS && (
              <Botao titulo="Outro tempo" variante="texto" icone="plus" onPress={() => setOutro(true)} />
            )
          )}
        </>
      )}
    </Cartao>
  );
}

const estilos = criarEstilos(() => ({
  cabecalho: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: espaco.xs },
  lista: { gap: espaco.sm },
  outro: { gap: espaco.sm },
  outroNumero: { maxWidth: 200 },
  outroAcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
}));
