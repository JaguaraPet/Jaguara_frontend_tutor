import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/cliente';
import { EscolhaDePet } from '../pets/EscolhaDePet';
import type { components } from '../api/esquema';
import { Alerta, Botao, Compositor, Esqueleto, Tela, Texto } from '../componentes';
import { useUsuario } from '../sessao/useUsuario';
import { cores, espaco, raio } from '../tema/tokens';
import { criarEstilos } from '../tema/estilos';

type Mensagem = components['schemas']['Mensagem'];
type Pet = components['schemas']['Pet'];

/** Intervalo e limite da espera pela resposta do assistente. */
export const ESPERA_MS = 1500;
export const TENTATIVAS = 20;

/**
 * Perguntas curtas para começar, mostradas até o tutor fazer a primeira pergunta. São de
 * convivência e bem-estar (brincar, casa segura, treino): nada de alimento, remédio ou
 * procedimento, que dependem do veterinário.
 */
export const SUGESTOES = [
  'Que brincadeiras combinam com meu pet?',
  'Como deixar a casa mais segura?',
  'Como ensinar um truque novo?',
] as const;

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'sem-plano' }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'pronto'; conversaId: string };

/** A resposta chega em texto simples; se vier com marcação de Markdown, ela sai antes de mostrar. */
export function textoSimples(conteudo: string): string {
  return conteudo
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*\*\s+/gm, '- ');
}

/** Mensagens em ordem de envio (a API devolve da mais nova para a mais antiga). */
const emOrdem = (lista: Mensagem[]) =>
  [...lista].sort((a, b) => (a.dataHoraEnvio ?? '').localeCompare(b.dataHoraEnvio ?? ''));

/**
 * Assistente virtual (UC-43): só com o PANTERA ativo (RN25). Cada pet tem a própria conversa,
 * para o assistente responder com a espécie, a idade e as alergias dele. A resposta chega alguns
 * segundos depois; a tela busca de novo até ela aparecer.
 */
export default function Assistente() {
  const usuario = useUsuario();
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [texto, setTexto] = useState('');
  const [aguardando, setAguardando] = useState(false);
  const [pets, setPets] = useState<Pet[] | null>(null);
  const [petId, setPetId] = useState('');
  const montado = useRef(true);
  // Cada "Nova conversa" encerra a atual e abre outra do zero.
  const [rodada, setRodada] = useState(0);

  useEffect(() => {
    void api.GET('/pets').then(({ data }) => {
      const ativos = (data?.itens ?? []).filter((p) => p.status === 'ATIVO');
      setPets(ativos);
    });
  }, []);

  useEffect(() => {
    if (pets === null) return;
    montado.current = true;
    void (async () => {
      // "Todos" é a conversa sem pet escolhido: a Pantera recebe o contexto de cada pet.
      const doPet = petId ? { petId } : {};
      const { data, error, response } = await api.POST('/conversas', {
        body: { tipo: 'ASSISTENTE_VIRTUAL', ...doPet },
      });
      if (!montado.current) return;
      // Quem não assina vai direto conhecer o plano (a Pantera aparece para todos).
      if (response.status === 402) {
        router.replace('/pantera');
        return setEstado({ tipo: 'sem-plano' });
      }
      if (error || !data?.id) return setEstado({ tipo: 'erro', mensagem: 'Não deu para abrir a Pantera agora.' });
      const historico = await api.GET('/conversas/{conversaId}/mensagens', {
        params: { path: { conversaId: data.id } },
      });
      if (!montado.current) return;
      setMensagens(emOrdem(historico.data ?? []));
      setEstado({ tipo: 'pronto', conversaId: data.id });
    })();
    return () => {
      montado.current = false;
    };
  }, [pets, petId, rodada]);

  async function novaConversa() {
    if (estado.tipo !== 'pronto') return;
    await api.POST('/conversas/{conversaId}/encerramento', { params: { path: { conversaId: estado.conversaId } } });
    setMensagens([]);
    setEstado({ tipo: 'carregando' });
    setRodada((r) => r + 1);
  }

  async function enviar(pergunta = texto) {
    if (estado.tipo !== 'pronto' || !pergunta.trim()) return;
    const conteudo = pergunta.trim();
    setTexto('');
    setAguardando(true);
    const caminho = { params: { path: { conversaId: estado.conversaId } } };
    const enviada = await api.POST('/conversas/{conversaId}/mensagens', { ...caminho, body: { conteudo } });
    if (enviada.response.status === 429) {
      setAguardando(false);
      setEstado({ tipo: 'erro', mensagem: 'Você chegou ao limite de mensagens de hoje. Volte amanhã.' });
      return;
    }
    if (enviada.data) setMensagens((m) => [...m, enviada.data!]);
    for (let i = 0; i < TENTATIVAS && montado.current; i++) {
      await new Promise((r) => setTimeout(r, ESPERA_MS));
      // A tela pode ter fechado durante a espera: não busca mais nada.
      if (!montado.current) break;
      const lista = emOrdem((await api.GET('/conversas/{conversaId}/mensagens', caminho)).data ?? []);
      const ultima = lista[lista.length - 1];
      if (ultima && ultima.remetenteId === null) {
        if (montado.current) setMensagens(lista);
        break;
      }
    }
    if (montado.current) setAguardando(false);
  }

  if (estado.tipo === 'carregando') {
    return (
      <Tela titulo="Pantera">
        <Esqueleto rotulo="Abrindo a Pantera" />
      </Tela>
    );
  }
  if (estado.tipo === 'sem-plano') {
    return (
      <Tela titulo="Pantera">
        <Alerta
          tipo="info"
          titulo="Recurso do plano PANTERA"
          mensagem="A Pantera, assistente virtual do Jaguara, responde dúvidas do dia a dia do seu pet. Assine o PANTERA para conversar com ela."
        />
        <Botao titulo="Tornar-se membro" larguraTotal onPress={() => router.push('/pantera')} />
      </Tela>
    );
  }
  if (estado.tipo === 'erro') {
    return (
      <Tela titulo="Pantera">
        <Alerta tipo="erro" titulo="Pantera indisponível" mensagem={estado.mensagem} />
      </Tela>
    );
  }

  return (
    <Tela
      titulo="Pantera"
      subtitulo="A assistente virtual do Jaguara. Orienta, mas não substitui o veterinário."
      acao={{ rotulo: 'Nova conversa', icone: 'chat-plus-outline', aoTocar: () => void novaConversa() }}
      rodape={
        <Compositor
          rotulo="Sua pergunta"
          placeholder="Escreva a sua dúvida sobre o pet"
          valor={texto}
          aoMudar={setTexto}
          desativado={aguardando}
          aoEnviar={() => void enviar()}
        />
      }
    >
      {pets && pets.length > 1 && (
        <EscolhaDePet
          pets={pets.map((p) => ({ id: p.id!, nome: p.nome, especie: p.especie, fotoUrl: p.fotoUrl }))}
          petId={petId}
          pergunta="Conversar sobre qual pet?"
          aoMudar={(id) => {
            if (id === petId) return;
            setPetId(id);
            setEstado({ tipo: 'carregando' });
            setMensagens([]);
          }}
        />
      )}
      <View style={estilos.conversa} accessibilityLiveRegion="polite">
        {mensagens.map((m) => {
          const minha = m.remetenteId === usuario?.id;
          return (
            <View key={m.id} style={[estilos.balao, minha ? estilos.minha : estilos.dele]}>
              <Texto variante="legenda" negrito cor={minha ? cores.sobrePrimaria : cores.textoSecundario}>
                {minha ? 'Você' : 'Pantera'}
              </Texto>
              <Texto cor={minha ? cores.sobrePrimaria : cores.texto}>{minha ? m.conteudo : textoSimples(m.conteudo ?? '')}</Texto>
            </View>
          );
        })}
        {aguardando && (
          <Texto variante="legenda" cor={cores.textoSecundario}>
            A Pantera está respondendo…
          </Texto>
        )}
      </View>
      {!mensagens.some((m) => m.remetenteId === usuario?.id) && !aguardando && (
        <View style={estilos.sugestoes} accessibilityLabel="Sugestões de pergunta">
          <Texto variante="legenda" negrito cor={cores.textoSecundario}>
            Comece por uma destas
          </Texto>
          {SUGESTOES.map((s) => (
            <Botao key={s} titulo={s} variante="secundaria" larguraTotal onPress={() => void enviar(s)} />
          ))}
        </View>
      )}
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  conversa: { gap: espaco.sm },
  sugestoes: { gap: espaco.sm },
  balao: { padding: espaco.md, borderRadius: raio.padrao, gap: espaco.xs, maxWidth: '88%' },
  minha: { alignSelf: 'flex-end', backgroundColor: cores.primaria },
  dele: { alignSelf: 'flex-start', backgroundColor: cores.superficie },
}));
