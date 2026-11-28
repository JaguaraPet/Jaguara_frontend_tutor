import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { Alerta, Botao, Campo, Cartao, Esqueleto, Gaveta, Tela, Texto, Vazio } from '../componentes';
import { mensagemDaApi } from '../pets/erros';
import { cores, espaco, raio } from '../tema/tokens';
import { criarEstilos } from '../tema/estilos';

type Chamado = components['schemas']['Chamado'];

const SITUACAO: Record<Chamado['status'], string> = {
  ABERTO: 'Aberto',
  EM_ANALISE: 'Em análise',
  AGUARDANDO_INFORMACAO: 'Esperando sua resposta',
  RESOLVIDO: 'Resolvido',
  FECHADO: 'Fechado',
};

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

/**
 * Ajuda e suporte (UC-26): o tutor abre um chamado para a equipe do Jaguara, acompanha a situação
 * e responde quando o suporte pede mais informação. A resposta também chega por e-mail.
 */
export default function Suporte() {
  const [chamados, setChamados] = useState<Chamado[] | null>(null);
  const [versao, setVersao] = useState(0);
  const [abrindo, setAbrindo] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [respondendo, setRespondendo] = useState<Chamado | null>(null);
  const [resposta, setResposta] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let ativo = true;
    void api.GET('/chamados').then(({ data: lista }) => {
      if (ativo) setChamados(lista ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [versao]);

  async function abrir() {
    setEnviando(true);
    setErro(null);
    const { data: criado, error } = await api.POST('/chamados', {
      body: { titulo: titulo.trim(), descricao: descricao.trim() },
    });
    setEnviando(false);
    if (error || !criado) {
      setErro(mensagemDaApi(error));
      return;
    }
    setAbrindo(false);
    setTitulo('');
    setDescricao('');
    setAviso(`Chamado ${criado.protocolo} aberto. A resposta chega aqui e por e-mail.`);
    setVersao((v) => v + 1);
  }

  async function responder() {
    if (!respondendo) return;
    setEnviando(true);
    setErro(null);
    const { error } = await api.POST('/chamados/{chamadoId}/complemento', {
      params: { path: { chamadoId: respondendo.id } },
      body: { mensagem: resposta.trim() },
    });
    setEnviando(false);
    if (error) {
      setErro(mensagemDaApi(error));
      return;
    }
    setRespondendo(null);
    setResposta('');
    setAviso('Resposta enviada. O chamado voltou para análise.');
    setVersao((v) => v + 1);
  }

  return (
    <Tela
      titulo="Ajuda e suporte"
      subtitulo="Fale com a equipe do Jaguara sobre um problema ou uma dúvida do app."
      acao={{
        rotulo: 'Abrir chamado',
        aoTocar: () => {
          setErro(null);
          setAbrindo(true);
        },
      }}
    >
      {aviso && <Alerta tipo="sucesso" titulo={aviso} />}
      {chamados === null ? (
        <Esqueleto rotulo="Carregando os chamados" />
      ) : chamados.length === 0 ? (
        <Vazio
          icone="help-circle-outline"
          titulo="Nenhum chamado"
          texto="Abra um quando precisar de ajuda com o app."
          acao={{ titulo: 'Abrir chamado', aoTocar: () => setAbrindo(true) }}
        />
      ) : (
        chamados.map((c) => (
          <Cartao key={c.id} titulo={c.titulo} subtitulo={`${c.protocolo} · aberto em ${data(c.dataAbertura)}`}>
            <Texto negrito cor={c.status === 'AGUARDANDO_INFORMACAO' ? cores.alerta : cores.textoSecundario}>
              {SITUACAO[c.status]}
              {c.dataFechamento ? ` em ${data(c.dataFechamento)}` : ''}
            </Texto>
            <Texto>{c.descricao}</Texto>
            {c.respostaSuporte && (
              <View style={estilos.resposta}>
                <Texto variante="legenda" negrito cor={cores.textoSecundario}>
                  Suporte do Jaguara
                </Texto>
                <Texto>{c.respostaSuporte}</Texto>
              </View>
            )}
            {c.status === 'AGUARDANDO_INFORMACAO' && (
              <Botao
                titulo="Responder ao suporte"
                variante="secundaria"
                onPress={() => {
                  setErro(null);
                  setResposta('');
                  setRespondendo(c);
                }}
              />
            )}
          </Cartao>
        ))
      )}

      <Gaveta aberta={abrindo} titulo="Abrir chamado" aoFechar={() => setAbrindo(false)}>
        {erro && <Alerta tipo="erro" titulo="Chamado não aberto" mensagem={erro} />}
        <Campo rotulo="Assunto" value={titulo} onChangeText={setTitulo} maxLength={120} ajuda="Em poucas palavras." />
        <Campo rotulo="O que aconteceu" value={descricao} onChangeText={setDescricao} multiline maxLength={4000} />
        <Botao
          titulo="Enviar"
          larguraTotal
          carregando={enviando}
          disabled={titulo.trim().length < 5 || descricao.trim().length < 10}
          onPress={() => void abrir()}
        />
      </Gaveta>

      <Gaveta aberta={respondendo !== null} titulo="Responder ao suporte" aoFechar={() => setRespondendo(null)}>
        {erro && <Alerta tipo="erro" titulo="Resposta não enviada" mensagem={erro} />}
        {respondendo?.respostaSuporte && <Texto>{respondendo.respostaSuporte}</Texto>}
        <Campo rotulo="Sua resposta" value={resposta} onChangeText={setResposta} multiline maxLength={2000} />
        <Botao
          titulo="Enviar resposta"
          larguraTotal
          carregando={enviando}
          disabled={resposta.trim().length < 5}
          onPress={() => void responder()}
        />
      </Gaveta>
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  resposta: { gap: espaco.xs, padding: espaco.md, borderRadius: raio.padrao, backgroundColor: cores.fundo },
}));
