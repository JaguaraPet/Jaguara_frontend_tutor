import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { valoresDoEvento } from '../../agenda/agenda';
import type { ValoresEvento } from '../../agenda/agenda';
import { FormularioEvento } from '../../agenda/FormularioEvento';
import { api } from '../../api/cliente';
import { Alerta, Botao, Tela } from '../../componentes';
import { mensagemDaApi } from '../../pets/erros';
import { cores, espaco } from '../../tema/tokens';

/**
 * Alterar ou excluir um evento do calendário do pet (UC-10). Só eventos criados pelo tutor;
 * agendamentos com empresas e eventos de outro calendário não mudam aqui.
 */
export default function AlterarEvento() {
  const { eventoId, petId, inicio } = useLocalSearchParams<{ eventoId: string; petId: string; inicio: string }>();
  const [valores, setValores] = useState<ValoresEvento | null>(null);
  const [naoAchou, setNaoAchou] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);

  useEffect(() => {
    if (!petId || !inicio) return;
    // A API lista por período: busca uma janela curta em volta do início do evento.
    const instante = new Date(inicio).getTime();
    void api
      .GET('/pets/{petId}/eventos', {
        params: {
          path: { petId },
          query: { de: new Date(instante - 60_000).toISOString(), ate: new Date(instante + 60_000).toISOString() },
        },
      })
      .then(({ data }) => {
        const evento = (data ?? []).find((e) => e.id === eventoId && e.origem === 'MANUAL');
        if (!evento) setNaoAchou(true);
        else setValores(valoresDoEvento(evento));
      });
  }, [eventoId, petId, inicio]);

  async function excluir() {
    const { error } = await api.DELETE('/eventos/{eventoId}', { params: { path: { eventoId } } });
    if (error) {
      setErroExclusao(mensagemDaApi(error));
      setConfirmando(false);
      return;
    }
    router.back();
  }

  if (naoAchou) {
    return (
      <Tela titulo="Alterar evento">
        <Alerta tipo="erro" titulo="Evento não encontrado" mensagem="Ele pode ter sido excluído." />
      </Tela>
    );
  }
  if (!valores) {
    return (
      <Tela titulo="Alterar evento">
        <ActivityIndicator color={cores.destaque} accessibilityLabel="Carregando o evento" />
      </Tela>
    );
  }

  return (
    <Tela titulo="Alterar evento" subtitulo="O lembrete muda junto com o horário.">
      {erroExclusao && <Alerta tipo="erro" titulo="Evento não excluído" mensagem={erroExclusao} />}
      <FormularioEvento
        inicial={valores}
        tituloBotao="Salvar alteração"
        tituloErro="Evento não alterado"
        aoCancelar={() => router.back()}
        aoSalvar={async (corpo) => {
          const { error } = await api.PUT('/eventos/{eventoId}', { params: { path: { eventoId } }, body: corpo });
          if (error) return mensagemDaApi(error);
          router.back();
          return null;
        }}
      />
      {confirmando ? (
        <>
          <Alerta tipo="alerta" titulo={`Excluir "${valores.titulo}"?`} mensagem="O lembrete deste evento também é cancelado." />
          <View style={estilos.acoes}>
            <Botao titulo="Excluir" variante="perigo" onPress={() => void excluir()} />
            <Botao titulo="Manter" variante="texto" onPress={() => setConfirmando(false)} />
          </View>
        </>
      ) : (
        <Botao titulo="Excluir evento" variante="texto" onPress={() => setConfirmando(true)} />
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  acoes: { flexDirection: 'row', gap: espaco.sm },
});
