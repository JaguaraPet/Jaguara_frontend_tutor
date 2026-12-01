import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Botao, Cartao, Esqueleto, Opcoes, Tela, Texto, Vazio } from '../../componentes';
import { quandoSolicitacao, rotuloStatus } from '../../agendamento/acompanhamento';
import { useAtualizarSozinho } from '../../navegacao/useAtualizarSozinho';

type Detalhe = components['schemas']['DetalheSolicitacao'];
type Filtro = 'ABERTAS' | 'TODAS';

/** Minhas solicitações (UC-42, RN38): pendentes e aceitas primeiro, com o status de cada uma. */
export default function MinhasSolicitacoes() {
  const [lista, setLista] = useState<Detalhe[] | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('ABERTAS');
  const [versao, setVersao] = useState(0);
  // A resposta da empresa aparece sem sair da tela.
  useAtualizarSozinho(() => setVersao((v) => v + 1));

  useFocusEffect(useCallback(() => setVersao((v) => v + 1), []));

  useEffect(() => {
    let ativo = true;
    void api.GET('/minhas-solicitacoes').then(({ data }) => {
      if (ativo) setLista(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [versao]);

  const visiveis = (lista ?? []).filter(
    (s) => filtro === 'TODAS' || s.status === 'PENDENTE' || s.status === 'ACEITA',
  );

  return (
    <Tela titulo="Minhas solicitações" subtitulo="Acompanhe os pedidos de agendamento.">
      <Opcoes<Filtro>
        rotulo="Mostrar"
        opcoes={[
          { valor: 'ABERTAS', rotulo: 'Em andamento' },
          { valor: 'TODAS', rotulo: 'Todas' },
        ]}
        valor={filtro}
        aoMudar={setFiltro}
      />
      {lista === null ? (
        <Esqueleto rotulo="Carregando as solicitações" />
      ) : lista.length === 0 ? (
        <>
          <Vazio icone="calendar-question" titulo="Você ainda não possui solicitações de serviço." texto="Peça um horário pela aba Serviços." />
          <Botao titulo="Ver serviços" larguraTotal onPress={() => router.replace('/servicos')} />
        </>
      ) : visiveis.length === 0 ? (
        <Vazio icone="calendar-check-outline" titulo="Nenhuma solicitação em andamento." />
      ) : (
        visiveis.map((s) => (
          <Cartao
            key={s.id}
            titulo={`${s.servico.nome} · ${s.pet.nome}`}
            subtitulo={`${s.empresa.nome} · ${quandoSolicitacao(s)}`}
            aoTocar={() => router.push(`/solicitacoes/${s.id}`)}
            rotuloAcessivel={`${s.servico.nome} para ${s.pet.nome}, ${rotuloStatus(s)}`}
          >
            <Texto negrito>{rotuloStatus(s)}</Texto>
          </Cartao>
        ))
      )}
    </Tela>
  );
}
