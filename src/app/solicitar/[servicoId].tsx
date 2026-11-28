import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { horaBrasilia, proximosDias, rotuloDia } from '../../agendamento/solicitar';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Esqueleto, Tela, Texto } from '../../componentes';
import { hojeBrasilia } from '../../pets/datas';
import { mensagemDaApi } from '../../pets/erros';
import { alvoToqueMinimo, cores, espaco, raio } from '../../tema/tokens';
import { criarEstilos } from '../../tema/estilos';

/** "2026-12-02" mais n dias. */
const somarDias = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

type Pet = components['schemas']['Pet'];

/** Opção de escolha única (pet, dia ou horário), anunciada como botão de opção. */
function Opcao({ rotulo, escolhida, aoEscolher }: { rotulo: string; escolhida: boolean; aoEscolher: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={rotulo}
      accessibilityState={{ checked: escolhida }}
      onPress={aoEscolher}
      style={[estilos.opcao, escolhida && estilos.escolhida]}
    >
      <Texto negrito={escolhida} cor={escolhida ? cores.sobrePrimaria : cores.texto}>
        {rotulo}
      </Texto>
    </Pressable>
  );
}

type ServicoDaEmpresa = components['schemas']['Servico'];

/** Solicitar agendamento de serviço (UC-40, RN14, RN38, RN40). */
export default function SolicitarAgendamento() {
  const { servicoId, servico, empresa, empresaId, petId: petInicial, porDiaria, categoria, preco } = useLocalSearchParams<{
    servicoId: string;
    /** Para oferecer outros serviços da mesma empresa na mesma visita. */
    empresaId?: string;
    servico?: string;
    empresa?: string;
    petId?: string;
    /** Estadia (hospedagem, creche, cuidado diurno): escolhe a entrada e as diárias. */
    porDiaria?: string;
    categoria?: string;
    preco?: string;
  }>();
  const estadia = porDiaria === '1';
  const hospedagem = categoria === 'HOSPEDAGEM';
  const [diarias, setDiarias] = useState(1);
  const [dias] = useState(() => proximosDias(hojeBrasilia()));
  const [pets, setPets] = useState<Pet[] | null>(null);
  const [petId, setPetId] = useState(petInicial ?? '');
  const [dia, setDia] = useState('');
  const [horarios, setHorarios] = useState<string[] | null>(null);
  const [horario, setHorario] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviada, setEnviada] = useState(false);
  const [versao, setVersao] = useState(0);
  const [outros, setOutros] = useState<ServicoDaEmpresa[]>([]);
  const [adicionais, setAdicionais] = useState<string[]>([]);
  /** Diária com entrada e saída (check-in e check-out): o tutor escolhe só o dia. */
  const [janela, setJanela] = useState<{ entrada: string; saida: string } | null>(null);

  useEffect(() => {
    void api.GET('/pets').then(({ data }) => {
      const ativos = (data?.itens ?? []).filter((p) => p.status === 'ATIVO');
      setPets(ativos);
      if (ativos.length === 1) setPetId(ativos[0].id!);
    });
  }, []);

  // Banho, depois tosa: outros serviços por atendimento da mesma empresa, feitos em seguida. Na
  // estadia, os mesmos serviços durante ela (o banho do hóspede), no horário que a empresa marca.
  // Na estadia, a entrada e a saída do serviço (quando a empresa definiu): aí não há hora a escolher.
  useEffect(() => {
    if (!empresaId) return;
    void api.GET('/empresas/{empresaId}/servicos', { params: { path: { empresaId } } }).then(({ data }) => {
      const este = (data ?? []).find((s) => s.id === servicoId);
      setJanela(este?.horaEntrada && este.horaSaida ? { entrada: este.horaEntrada, saida: este.horaSaida } : null);
      setOutros((data ?? []).filter((s) => s.id !== servicoId && s.ativo && s.cobranca !== 'POR_DIARIA'));
    });
  }, [empresaId, servicoId]);

  function alternarAdicional(id: string) {
    setAdicionais((atual) => (atual.includes(id) ? atual.filter((a) => a !== id) : [...atual, id].slice(0, 5)));
    setHorarios(null);
    setHorario('');
  }

  // Na estadia, os serviços de dentro não mudam a entrada: a empresa marca o horário deles.
  const adicionaisDaVisita = estadia ? '' : adicionais.join(',');
  useEffect(() => {
    if (!dia) return;
    let ativo = true;
    void api
      .GET('/servicos/{servicoId}/horarios-disponiveis', {
        params: {
          path: { servicoId },
          query: { data: dia, ...(estadia ? { diarias } : {}), ...(adicionaisDaVisita ? { adicionais: adicionaisDaVisita.split(',') } : {}) },
        },
      })
      .then(({ data }) => {
        if (!ativo) return;
        setHorarios(data ?? []);
        // Com entrada e saída, a "hora" é a entrada do dia: já fica escolhida.
        if (estadia && janela && (data ?? []).length === 1) setHorario(data![0]);
      });
    return () => {
      ativo = false;
    };
  }, [servicoId, dia, versao, estadia, diarias, adicionaisDaVisita, janela]);

  function escolherDia(d: string) {
    setDia(d);
    setHorarios(null);
    setHorario('');
  }

  async function enviar() {
    if (!petId || !horario) {
      setErro(!petId ? 'Escolha o pet.' : 'Escolha um horário livre.');
      return;
    }
    setErro(null);
    setEnviando(true);
    const { error, response } = await api.POST('/solicitacoes', {
      body: {
        servicoId,
        petId,
        dataHoraDesejada: horario,
        observacoes: observacoes.trim() || undefined,
        ...(estadia ? { diarias } : {}),
        ...(adicionais.length ? { adicionais } : {}),
      },
    });
    setEnviando(false);
    if (error) {
      if (response.status === 409) {
        // CT-40-02: o horário foi ocupado; a lista é atualizada.
        setErro('Esse horário acabou de ser ocupado. Escolha outro entre os horários atualizados.');
        setHorario('');
        setHorarios(null);
        setVersao((v) => v + 1);
      } else {
        setErro(mensagemDaApi(error));
      }
      return;
    }
    setEnviada(true);
  }

  if (enviada) {
    return (
      <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo="Solicitação enviada">
        <Alerta
          tipo="sucesso"
          titulo="Pedido enviado à empresa"
          mensagem={
            estadia
              ? `${servico ?? 'A estadia'}: entrada em ${rotuloDia(dia)} ${janela ? 'a partir das' : 'às'} ${horaBrasilia(horario)}, ${diarias} ${diarias === 1 ? 'diária' : 'diárias'}. Você recebe um aviso quando a empresa responder.`
              : `${servico ?? 'O serviço'} em ${rotuloDia(dia)} às ${horaBrasilia(horario)}. Você recebe um aviso quando a empresa responder.`
          }
        />
        <Botao titulo="Ver minhas solicitações" larguraTotal onPress={() => router.replace('/solicitacoes')} />
        <Botao titulo="Voltar para a empresa" variante="texto" onPress={() => router.back()} />
      </Tela>
    );
  }

  return (
    <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo={`Agendar ${servico ?? 'serviço'}`} subtitulo={empresa}>
      {erro && <Alerta tipo="erro" titulo="Solicitação não enviada" mensagem={erro} />}

      <Texto variante="titulo2">Pet</Texto>
      {pets === null ? (
        <Esqueleto rotulo="Carregando os pets" />
      ) : pets.length === 0 ? (
        <Alerta tipo="info" titulo="Cadastre um pet primeiro" mensagem="A solicitação é sempre para um dos seus pets." />
      ) : (
        <View style={estilos.grupo} accessibilityRole="radiogroup" accessibilityLabel="Pet">
          {pets.map((p) => (
            <Opcao key={p.id} rotulo={p.nome} escolhida={p.id === petId} aoEscolher={() => setPetId(p.id!)} />
          ))}
        </View>
      )}

      {estadia && (
        <>
          <Texto variante="titulo2">{hospedagem ? 'Quantas noites' : 'Quantas diárias'}</Texto>
          <View style={estilos.passos}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Uma diária a menos"
              disabled={diarias <= 1}
              onPress={() => {
                setDiarias((d) => Math.max(1, d - 1));
                setHorario('');
              }}
              style={[estilos.passo, diarias <= 1 && estilos.desligado]}
            >
              <Texto negrito>−</Texto>
            </Pressable>
            <Texto negrito accessibilityLiveRegion="polite">
              {diarias} {diarias === 1 ? (hospedagem ? 'noite' : 'diária') : hospedagem ? 'noites' : 'diárias'}
            </Texto>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Uma diária a mais"
              disabled={diarias >= 30}
              onPress={() => {
                setDiarias((d) => Math.min(30, d + 1));
                setHorario('');
              }}
              style={[estilos.passo, diarias >= 30 && estilos.desligado]}
            >
              <Texto negrito>+</Texto>
            </Pressable>
          </View>
          {preco ? (
            <Texto variante="legenda" cor={cores.textoSecundario}>
              Total estimado: R${' '}
              {(Number(preco) * diarias + outros.filter((s) => adicionais.includes(s.id!)).reduce((t, s) => t + s.preco, 0))
                .toFixed(2)
                .replace('.', ',')}{' '}
              (as diárias saem zero se o pet tiver pacote de diárias na empresa). Os dias abaixo só aparecem com vaga para todas as
              diárias.
            </Texto>
          ) : null}
        </>
      )}

      {outros.length > 0 && (
        <>
          <Texto variante="titulo2">{estadia ? 'Durante a estadia (opcional)' : 'Também nesta visita (opcional)'}</Texto>
          <Texto variante="legenda" cor={cores.textoSecundario}>
            {estadia
              ? 'Banho, tosa ou consulta enquanto o pet está lá: a empresa escolhe o melhor horário e avisa ao aceitar.'
              : 'Os serviços são feitos um depois do outro; o horário já considera todos.'}
          </Texto>
          <View style={estilos.grupo} accessibilityLabel={estadia ? 'Serviços durante a estadia' : 'Serviços na mesma visita'}>
            {outros.map((s) => (
              <Opcao
                key={s.id}
                rotulo={`${s.nome} · ${s.duracaoMinutos} min`}
                escolhida={adicionais.includes(s.id!)}
                aoEscolher={() => alternarAdicional(s.id!)}
              />
            ))}
          </View>
          {adicionais.length > 0 && preco && !estadia && (
            <Texto variante="legenda" cor={cores.textoSecundario}>
              Total estimado: R${' '}
              {(Number(preco) + outros.filter((s) => adicionais.includes(s.id!)).reduce((t, s) => t + s.preco, 0))
                .toFixed(2)
                .replace('.', ',')}{' '}
              (planos mensais da empresa podem cobrir algum serviço).
            </Texto>
          )}
        </>
      )}

      <Texto variante="titulo2">{estadia ? 'Dia da entrada' : 'Dia'}</Texto>
      <View style={estilos.grupo} accessibilityRole="radiogroup" accessibilityLabel="Dia">
        {dias.map((d) => (
          <Opcao key={d} rotulo={rotuloDia(d)} escolhida={d === dia} aoEscolher={() => escolherDia(d)} />
        ))}
      </View>

      {dia !== '' && estadia && janela ? (
        <>
          <Texto variante="titulo2">Entrada e saída</Texto>
          {horarios === null ? (
            <Esqueleto rotulo="Conferindo a vaga" />
          ) : horarios.length === 0 ? (
            <Texto cor={cores.textoSecundario}>
              {categoria === 'CRECHE'
                ? 'Sem vaga neste dia (ou a turma do pet não funciona nele). Escolha outro dia ou menos diárias.'
                : 'Sem vaga para todas as diárias a partir deste dia. Escolha outro dia ou menos diárias.'}
            </Texto>
          ) : (
            <Texto>
              Entrada em {rotuloDia(dia)} a partir das {horaBrasilia(horarios[0])}
              {categoria === 'CRECHE'
                ? ', no horário da turma do pet. Sem hora marcada: chegue quando quiser dentro do horário.'
                : `. Saída até as ${janela.saida} ${
                    janela.saida <= janela.entrada
                      ? `de ${rotuloDia(somarDias(dia, diarias))}`
                      : diarias > 1
                        ? `de ${rotuloDia(somarDias(dia, diarias - 1))}`
                        : 'do mesmo dia'
                  }.`}
            </Texto>
          )}
        </>
      ) : dia !== '' && (
        <>
          <Texto variante="titulo2">{estadia ? 'Horário de chegada' : 'Horário'}</Texto>
          {horarios === null ? (
            <Esqueleto rotulo="Buscando horários" />
          ) : horarios.length === 0 ? (
            <Texto cor={cores.textoSecundario}>
              {estadia ? 'Sem vaga para todas as diárias a partir deste dia. Escolha outro dia ou menos diárias.' : 'Nenhum horário livre neste dia. Escolha outro dia.'}
            </Texto>
          ) : (
            <View style={estilos.grupo} accessibilityRole="radiogroup" accessibilityLabel="Horário">
              {horarios.map((h) => (
                <Opcao key={h} rotulo={horaBrasilia(h)} escolhida={h === horario} aoEscolher={() => setHorario(h)} />
              ))}
            </View>
          )}
        </>
      )}

      <Campo
        rotulo="Observações (opcional)"
        value={observacoes}
        onChangeText={setObservacoes}
        multiline
        maxLength={500}
      />
      <Botao titulo="Enviar solicitação" larguraTotal carregando={enviando} onPress={() => void enviar()} />
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  grupo: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
  opcao: {
    minHeight: alvoToqueMinimo,
    justifyContent: 'center',
    paddingHorizontal: espaco.md,
    borderWidth: 1,
    borderColor: cores.textoSecundario,
    borderRadius: raio.padrao,
    backgroundColor: cores.fundo,
  },
  escolhida: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  passos: { flexDirection: 'row', alignItems: 'center', gap: espaco.md },
  passo: {
    width: alvoToqueMinimo,
    height: alvoToqueMinimo,
    borderRadius: alvoToqueMinimo / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: cores.textoSecundario,
  },
  desligado: { opacity: 0.4 },
}));
