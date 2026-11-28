import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { valoresDoEvento } from '../../agenda/agenda';
import type { ValoresEvento } from '../../agenda/agenda';
import { FormularioEvento } from '../../agenda/FormularioEvento';
import { api } from '../../api/cliente';
import { Alerta, avisar, Botao, Confirmacao, Esqueleto, Tela } from '../../componentes';
import { mensagemDaApi } from '../../pets/erros';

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
    avisar('Evento excluído');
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
        <Esqueleto rotulo="Carregando o evento" />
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
          avisar('Evento alterado');
          router.back();
          return null;
        }}
      />
      <Botao titulo="Excluir evento" variante="texto" onPress={() => setConfirmando(true)} />
      <Confirmacao
        aberta={confirmando}
        titulo={`Excluir "${valores.titulo}"?`}
        mensagem="O lembrete deste evento também é cancelado."
        confirmar="Excluir"
        aoConfirmar={() => void excluir()}
        aoCancelar={() => setConfirmando(false)}
      />
    </Tela>
  );
}
