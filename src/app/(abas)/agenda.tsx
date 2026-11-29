import { ContaDoAgendamento } from '../../agendamento/ContaDoAgendamento';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { TIPOS_EVENTO, horaDe, linkGoogleAgenda, porDia, rotuloDoDia } from '../../agenda/agenda';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Cartao, Confirmacao, Esqueleto, Icone, Tela, Texto, Vazio } from '../../componentes';
import { RespostaRemarcacao } from '../../agendamento/RespostaRemarcacao';
import { EscolhaDePet } from '../../pets/EscolhaDePet';
import { cores, espaco } from '../../tema/tokens';

type Pet = components['schemas']['Pet'];
type Evento = components['schemas']['Evento'] & { petNome?: string; petDoEvento?: string };

const rotuloTipo = (t: string) => TIPOS_EVENTO.find((x) => x.valor === t)?.rotulo ?? t;

/** Aba Agenda (UC-10): compromissos dos próximos 30 dias, eventos do tutor e agendamentos com empresas. */
export default function Agenda() {
  const [pets, setPets] = useState<Pet[] | null>(null);
  const [petId, setPetId] = useState('');
  const [eventos, setEventos] = useState<Evento[] | null>(null);
  const [excluindo, setExcluindo] = useState<Evento | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    void api.GET('/pets').then(({ data }) => {
      const ativos = (data?.itens ?? []).filter((p) => p.status === 'ATIVO');
      setPets(ativos);
    });
  }, []);

  // Volta da tela de novo evento: busca de novo.
  useFocusEffect(useCallback(() => setVersao((v) => v + 1), []));

  useEffect(() => {
    if (pets === null) return;
    let ativo = true;
    // "Todos": junta a agenda de cada pet, com o nome do pet em cada compromisso.
    const escolhidos = petId ? pets.filter((p) => p.id === petId) : pets;
    void Promise.all(
      escolhidos.map((p) =>
        api
          .GET('/pets/{petId}/eventos', { params: { path: { petId: p.id! } } })
          .then(({ data }) => (data ?? []).map((e) => ({ ...e, petNome: p.nome, petDoEvento: p.id! }))),
      ),
    ).then((listas) => {
      if (!ativo) return;
      setEventos(listas.flat().sort((a, b) => a.dataHoraInicio.localeCompare(b.dataHoraInicio)));
    });
    return () => {
      ativo = false;
    };
  }, [petId, pets, versao]);

  // Com mais de um pet e nenhum escolhido, a lista junta todos e mostra de quem é cada compromisso.
  const todos = !petId && (pets?.length ?? 0) > 1;

  async function confirmar(e: Evento) {
    if (!e.id) return;
    const { error } = await api.POST('/agendamentos/{agendamentoId}/confirmacao', {
      params: { path: { agendamentoId: e.id } },
    });
    setAviso(error ? 'Não foi possível confirmar agora. Tente de novo.' : null);
    setVersao((v) => v + 1);
  }

  async function excluir() {
    if (!excluindo?.id) return;
    const { error } = await api.DELETE('/eventos/{eventoId}', { params: { path: { eventoId: excluindo.id } } });
    setExcluindo(null);
    setAviso(error ? 'Não foi possível excluir o evento.' : null);
    setVersao((v) => v + 1);
  }

  if (pets === null) {
    return (
      <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo="Agenda">
        <Esqueleto rotulo="Carregando a agenda" />
      </Tela>
    );
  }
  if (pets.length === 0) {
    return (
      <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo="Agenda" subtitulo="Seus eventos, lembretes e agendamentos aparecem aqui.">
        <Alerta tipo="info" titulo="Cadastre um pet primeiro" mensagem="A agenda é organizada por pet." />
        <Botao titulo="Cadastrar pet" larguraTotal onPress={() => router.push('/pets/novo')} />
      </Tela>
    );
  }

  const grupos = porDia(eventos ?? []);

  return (
    <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo="Agenda" subtitulo="Próximos 30 dias.">
      {pets.length > 1 && (
        <EscolhaDePet
          pets={pets.map((p) => ({ id: p.id!, nome: p.nome, especie: p.especie, fotoUrl: p.fotoUrl }))}
          petId={petId}
          pergunta="Ver a agenda de qual pet?"
          aoMudar={(id) => {
            if (id === petId) return;
            setPetId(id);
            setEventos(null);
          }}
        />
      )}
      <Botao
        titulo="Novo evento"
        larguraTotal
        // Sem pet escolhido ("Todos"), o evento novo vai para o primeiro pet; a tela mostra de quem é.
        onPress={() => router.push({ pathname: '/eventos/novo', params: { petId: petId || pets[0].id! } })}
      />
      <Botao titulo="Trazer do Google Agenda" variante="secundaria" larguraTotal onPress={() => router.push('/calendario')} />
      {aviso && <Alerta tipo="erro" titulo={aviso} />}
      <Confirmacao
        aberta={!!excluindo}
        titulo={`Excluir "${excluindo?.titulo ?? ''}"?`}
        mensagem="O lembrete deste evento também é cancelado."
        confirmar="Excluir"
        aoConfirmar={() => void excluir()}
        aoCancelar={() => setExcluindo(null)}
      />

      {eventos === null ? (
        <Esqueleto rotulo="Carregando os eventos" />
      ) : grupos.length === 0 ? (
        <Vazio icone="calendar-blank-outline" titulo="Nada marcado nos próximos 30 dias." texto="Toque em Novo evento para lembrar de consultas, banhos e passeios." />
      ) : (
        grupos.map((g) => (
          <View key={g.dia} style={estilos.dia}>
            <Texto variante="titulo2" accessibilityRole="header">
              {rotuloDoDia(g.dia)}
            </Texto>
            {g.eventos.map((e) => (
              <Cartao
                key={`${e.origem}-${e.id}`}
                titulo={`${horaDe(e.dataHoraInicio)} · ${e.titulo}`}
                subtitulo={[
                  todos ? e.petNome : null,
                  rotuloTipo(e.tipo),
                  e.origem === 'AGENDAMENTO' ? e.local ?? 'Agendamento com empresa' : e.local,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                aoTocar={
                  e.origem === 'MANUAL'
                    ? () =>
                        router.push({
                          pathname: '/eventos/[eventoId]',
                          params: { eventoId: e.id!, petId: e.petDoEvento ?? petId, inicio: e.dataHoraInicio },
                        })
                    : undefined
                }
                rotuloAcessivel={e.origem === 'MANUAL' ? `Alterar ${e.titulo}` : undefined}
              >
                {e.descricao ? <Texto>{e.descricao}</Texto> : null}
                {e.origem !== 'CALENDARIO_EXTERNO' && new Date(e.dataHoraInicio) > new Date() && (
                  <Botao
                    titulo="Pôr no Google Agenda"
                    variante="texto"
                    accessibilityLabel={`Pôr ${e.titulo} no Google Agenda`}
                    onPress={() => void Linking.openURL(linkGoogleAgenda({ ...e, petNome: todos ? e.petNome : undefined }))}
                  />
                )}
                {e.origem === 'AGENDAMENTO' && e.remarcadoDe && e.id && (
                  <RespostaRemarcacao
                    agendamentoId={e.id}
                    remarcadoDe={e.remarcadoDe}
                    novoInicio={e.dataHoraInicio}
                    empresa={e.local}
                    aoResponder={() => setVersao((v) => v + 1)}
                  />
                )}
                {e.origem === 'AGENDAMENTO' && !e.remarcadoDe && new Date(e.dataHoraInicio) > new Date() &&
                  (e.confirmado ? (
                    <View style={estilos.confirmada}>
                      <Icone nome="check-circle" tamanho={18} cor={cores.sucesso} />
                      <Texto cor={cores.sucesso}>Presença confirmada</Texto>
                    </View>
                  ) : (
                    <Botao
                      titulo="Confirmar presença"
                      variante="secundaria"
                      accessibilityLabel={`Confirmar presença em ${e.titulo}`}
                      onPress={() => void confirmar(e)}
                    />
                  ))}
                {e.origem === 'AGENDAMENTO' && e.id && !e.remarcadoDe && (
                  <ContaDoAgendamento
                    agendamentoId={e.id}
                    titulo={e.titulo}
                    pet={e.petNome ?? undefined}
                    situacao={e.situacaoPagamento}
                    saldo={e.saldo}
                    pagamentoAntecipado={e.pagamentoAntecipado}
                    estadia={e.estadia}
                    entradaEm={e.entradaEm}
                  />
                )}
                {e.origem === 'MANUAL' && (
                  <Botao
                    titulo="Excluir"
                    variante="texto"
                    accessibilityLabel={`Excluir ${e.titulo}`}
                    onPress={() => setExcluindo(e)}
                  />
                )}
              </Cartao>
            ))}
          </View>
        ))
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  dia: { gap: espaco.sm, alignSelf: 'stretch' },
  acoes: { flexDirection: 'row', gap: espaco.sm },
  confirmada: { flexDirection: 'row', alignItems: 'center', gap: espaco.xs },
});
