import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { TIPOS_EVENTO } from '../agenda/agenda';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { avisar, Botao, Campo, Cartao, Esqueleto, Opcoes, OpcoesMultiplas, Tela, Texto, Vazio } from '../componentes';
import { atualizarNaoLidas, marcarLida, marcarTodasLidas } from '../notificacoes/naoLidas';
import { adiarAviso } from '../notificacoes/push';
import { mensagemDaApi } from '../pets/erros';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';

type Notificacao = components['schemas']['Notificacao'];
type Configuracao = components['schemas']['ConfiguracaoNotificacao'];
type Canal = 'PUSH' | 'EMAIL';
type Aba = 'AVISOS' | 'PREFERENCIAS';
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
const quando = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) : '';

/** Canais e antecedências escolhidos; a API devolve o padrão quando a pessoa não mexeu. */
const canaisDe = (c: Configuracao): Canal[] => (c.canais ?? ['PUSH']).filter((x): x is Canal => x === 'PUSH' || x === 'EMAIL');
const antecedenciasDe = (c: Configuracao): number[] => c.antecedencias ?? [0];

/**
 * Notificações (UC-31): avisos recebidos e programados e a preferência de cada tipo (RN37). Dá
 * para receber no celular e por e-mail ao mesmo tempo, ter mais de um aviso (1 dia antes e na
 * hora), escolher um tempo próprio e, num aviso recebido, pedir para lembrar de novo mais tarde.
 */
export default function Notificacoes() {
  const [aba, setAba] = useState<Aba>('AVISOS');
  const [avisos, setAvisos] = useState<Notificacao[] | null>(null);
  const [configuracoes, setConfiguracoes] = useState<Configuracao[]>([]);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    void Promise.all([api.GET('/notificacoes'), api.GET('/notificacoes/configuracoes')])
      .then(([n, c]) => {
        setAvisos(n.data ?? []);
        setConfiguracoes(c.data ?? []);
        // A lista e o número do sino ficam iguais.
        void atualizarNaoLidas().catch(() => null);
      })
      // Sem conexão: a tela mostra a lista vazia em vez de quebrar.
      .catch(() => setAvisos((atual) => atual ?? []));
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
    if (ok) setVersao((v) => v + 1);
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

  const programados = (avisos ?? []).filter((n) => n.status === 'AGENDADA');
  const recebidos = (avisos ?? []).filter((n) => n.status === 'ENVIADA');
  const novas = recebidos.filter((n) => !n.lida).length;

  return (
    <Tela titulo="Notificações">
      <Opcoes<Aba>
        rotulo="Ver"
        opcoes={[
          { valor: 'AVISOS', rotulo: 'Avisos' },
          { valor: 'PREFERENCIAS', rotulo: 'Preferências' },
        ]}
        valor={aba}
        aoMudar={setAba}
      />

      {aba === 'AVISOS' &&
        (avisos === null ? (
          <Esqueleto rotulo="Carregando as notificações" />
        ) : (
          <>
            <Texto variante="titulo2">Próximos lembretes</Texto>
            {programados.length === 0 ? (
              <Vazio icone="bell-sleep-outline" titulo="Nenhum lembrete programado." />
            ) : (
              programados.map((n) => (
                <Cartao key={n.id} titulo={n.titulo} subtitulo={quando(n.dataProgramada)}>
                  <Texto>{n.mensagem}</Texto>
                </Cartao>
              ))
            )}
            <View style={estilos.cabecalho}>
              <Texto variante="titulo2">{novas > 0 ? `Recebidos (${novas} ${novas === 1 ? 'nova' : 'novas'})` : 'Recebidos'}</Texto>
              {novas > 0 && <Botao titulo="Marcar todas como lidas" variante="texto" icone="check-all" onPress={() => void todasLidas()} />}
            </View>
            {recebidos.length === 0 ? (
              <Vazio icone="bell-outline" titulo="Nenhum aviso recebido ainda." />
            ) : (
              recebidos.map((n) => (
                <Cartao
                  key={n.id}
                  titulo={n.lida ? n.titulo : `● ${n.titulo}`}
                  subtitulo={n.lida ? quando(n.dataEnvio) : `Nova · ${quando(n.dataEnvio)}`}
                  style={n.lida ? undefined : estilos.nova}
                >
                  <Texto>{n.mensagem}</Texto>
                  {!n.lida && <Botao titulo="Marcar como lida" variante="texto" icone="check" onPress={() => void lida(n)} />}
                  <View style={estilos.adiar}>
                    <Texto variante="legenda" cor={cores.textoSecundario}>
                      Lembrar de novo
                    </Texto>
                    <Botao titulo="Em 15 min" variante="texto" icone="alarm-snooze" onPress={() => void adiar(n, 15)} />
                    <Botao titulo="Em 1 h" variante="texto" onPress={() => void adiar(n, 60)} />
                  </View>
                </Cartao>
              ))
            )}
          </>
        ))}

      {aba === 'PREFERENCIAS' &&
        configuracoes.map((c) => <PreferenciaDoTipo key={c.tipoEvento} c={c} aoSalvar={(m) => void salvar(c, m)} />)}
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
  // Aviso ainda não aberto: borda de destaque, como o número do sino.
  nova: { borderColor: cores.destaque, borderWidth: 2 },
  adiar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.xs },
  outro: { gap: espaco.sm },
  outroNumero: { maxWidth: 200 },
  outroAcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
}));
