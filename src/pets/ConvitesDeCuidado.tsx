import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { avisar, Botao, Cartao, Texto } from '../componentes';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';
import { mensagemDaApi } from './erros';
import { ESCOPOS_SITTER, periodo } from './PetSitters';

type Cuidado = components['schemas']['Cuidado'];

/**
 * No Início de quem é chamado como pet sitter: os convites para aceitar ou recusar e os cuidados
 * aceitos que ainda vão começar. Os pets em cuidado aparecem no dia, com o selo "Cuidando até".
 */
export function ConvitesDeCuidado({ versao, aoResponder }: { versao: number; aoResponder: () => void }) {
  const [lista, setLista] = useState<Cuidado[]>([]);
  const [enviando, setEnviando] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/cuidados')
      .then(({ data }) => {
        if (ativo) setLista(data ?? []);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [versao]);

  async function responder(c: Cuidado, aceitar: boolean) {
    setEnviando(c.id);
    const { error } = await api.POST('/cuidados/{cuidadoId}/resposta', {
      params: { path: { cuidadoId: c.id } },
      body: { aceitar },
    });
    setEnviando(null);
    avisar(error ? `Não deu certo: ${mensagemDaApi(error)}` : aceitar ? `Você vai cuidar de ${c.petNome}` : 'Convite recusado');
    aoResponder();
  }

  const mostrar = lista.filter((c) => c.status === 'PENDENTE' || (c.status === 'ACEITO' && !c.emAndamento));
  if (!mostrar.length) return null;
  return (
    <>
      {mostrar.map((c) => (
        <Cartao
          key={c.id}
          titulo={c.status === 'PENDENTE' ? `${c.convidadoPorNome} chamou você para cuidar de ${c.petNome}` : `Você vai cuidar de ${c.petNome}`}
          subtitulo={`${periodo(c)} · rotinas, remédios${c.escopos.length ? `, ${c.escopos.map((e) => ESCOPOS_SITTER.find((x) => x.valor === e)?.rotulo.toLowerCase()).join(', ')}` : ''}`}
        >
          {c.status === 'PENDENTE' ? (
            <View style={estilos.acoes}>
              <View style={estilos.metade}>
                <Botao titulo="Aceitar" icone="check" larguraTotal carregando={enviando === c.id} onPress={() => void responder(c, true)} />
              </View>
              <View style={estilos.metade}>
                <Botao titulo="Recusar" variante="secundaria" larguraTotal onPress={() => void responder(c, false)} />
              </View>
            </View>
          ) : (
            <Texto variante="legenda" cor={cores.textoSecundario}>
              O pet aparece no seu Início no primeiro dia.
            </Texto>
          )}
        </Cartao>
      ))}
    </>
  );
}

const estilos = criarEstilos(() => ({
  acoes: { flexDirection: 'row', gap: espaco.sm, alignSelf: 'stretch' },
  metade: { flex: 1 },
}));
