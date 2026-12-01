import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Animated, PanResponder, Pressable, View } from 'react-native';
import { RespostaRemarcacao } from '../../agendamento/RespostaRemarcacao';
import { api } from '../../api/cliente';
import { AvaliarAtendimentos } from '../../avaliacao/AvaliarAtendimentos';
import { Comemoracoes } from '../../pets/Comemoracoes';
import { ConvitesDeCuidado } from '../../pets/ConvitesDeCuidado';
import { EscolhaDePet } from '../../pets/EscolhaDePet';
import { LembretesDeServico, QuemCuidaHoje, QuemFazATarefa } from '../../pets/QuemCuidaHoje';
import { AvatarDaConta, PilulaGlobal } from '../../sessao/BarraGlobal';
import { useAtualizarSozinho } from '../../navegacao/useAtualizarSozinho';
import { ContasAPagar } from '../../pagamento/ContasAPagar';
import type { components } from '../../api/esquema';
import { Abas, Alerta, AnelProgresso, avisar, Botao, Cartao, Esqueleto, Icone, PainelDaAba, Tela, Texto } from '../../componentes';
import type { Aba } from '../../componentes';
import { cores, espaco } from '../../tema/tokens';
import { criarEstilos } from '../../tema/estilos';

type Hoje = components['schemas']['HojeTutor'];
type Item = components['schemas']['ItemDoDia'];
type AbaDoInicio = 'rotina' | 'agenda' | 'vacinas';

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const diaHora = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });
const dataCurta = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

/** "Domingo, 22 de novembro", no fuso de Brasília. */
function dataDeHoje(): string {
  const t = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Sao_Paulo',
  });
  const [dia, ...resto] = t.split(', ');
  return [dia.charAt(0).toUpperCase() + dia.slice(1), ...resto].join(', ');
}

function saudacao(): string {
  const h = Number(new Date().toLocaleString('pt-BR', { hour: '2-digit', hour12: false, timeZone: 'America/Sao_Paulo' }));
  if (h < 12) return 'Bom dia!';
  if (h < 18) return 'Boa tarde!';
  return 'Boa noite!';
}

/** Um item do dia: remédio ("Dei") ou rotina ("Feito"), com quem já fez. */
function LinhaDoDia({ item, pet, aoMudar }: { item: Item; pet: Hoje['pets'][number]; aoMudar: () => void }) {
  const [enviando, setEnviando] = useState(false);
  const remedio = item.tipo === 'REMEDIO';
  // Arrastar a linha para a direita marca como feito (ou desfaz), como nos apps de tarefa.
  const [deslize] = useState(() => new Animated.Value(0));
  const [pulo] = useState(() => new Animated.Value(1));
  // Recriado a cada desenho para chamar o alternar() atual.
  const gesto = PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderMove: (_e, g) => deslize.setValue(Math.max(0, Math.min(g.dx, 120))),
      onPanResponderRelease: (_e, g) => {
        if (g.dx > 80 && !enviando) void alternar();
        Animated.spring(deslize, { toValue: 0, useNativeDriver: true, friction: 7 }).start();
      },
      onPanResponderTerminate: () => Animated.spring(deslize, { toValue: 0, useNativeDriver: true }).start(),
  });

  /** Rotina de pesagem: em vez de "Feito", abre o registro de peso, que marca a rotina ao salvar. */
  const pesar = item.acao === 'PESAR' && !item.feito;

  async function alternar() {
    if (pesar) {
      router.push({ pathname: '/pets/[petId]/peso', params: { petId: pet.id, rotina: item.id, horario: item.horario ?? '' } });
      return;
    }
    setEnviando(true);
    if (remedio && item.previstaPara) {
      const caminho = { params: { path: { tratamentoId: item.id } } };
      if (item.feito) {
        await api.DELETE('/tratamentos/{tratamentoId}/doses', {
          params: { path: { tratamentoId: item.id }, query: { previstaPara: item.previstaPara } },
        });
      } else {
        await api.POST('/tratamentos/{tratamentoId}/doses', { ...caminho, body: { previstaPara: item.previstaPara } });
      }
    } else if (item.feito) {
      await api.DELETE('/rotinas/{rotinaId}/feitos', {
        params: {
          path: { rotinaId: item.id },
          query: { data: new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }), ...(item.horario ? { horario: item.horario } : {}) },
        },
      });
    } else {
      await api.POST('/rotinas/{rotinaId}/feitos', {
        params: { path: { rotinaId: item.id } },
        body: item.horario ? { horario: item.horario } : {},
      });
    }
    setEnviando(false);
    // O check dá um pulinho e um aviso curto confirma, sem caixa fixa na tela.
    if (!item.feito) {
      pulo.setValue(0.6);
      Animated.spring(pulo, { toValue: 1, useNativeDriver: true, friction: 4 }).start();
    }
    avisar(item.feito ? `${item.titulo}: desfeito` : remedio ? `Dose de ${item.titulo} registrada` : `${item.titulo}: feito`);
    aoMudar();
  }

  return (
    <View style={estilos.linhaFundo}>
      {/* O verde do "feito" só aparece enquanto a linha é arrastada. */}
      <Animated.View
        pointerEvents="none"
        style={[estilos.linhaAcao, { opacity: deslize.interpolate({ inputRange: [0, 24], outputRange: [0, 1], extrapolate: 'clamp' }) }]}
      >
        <Icone nome={item.feito ? 'undo' : 'check'} tamanho={20} cor={cores.sobreCor} />
        <Texto negrito cor={cores.sobreCor}>
          {item.feito ? 'Desfazer' : pesar ? 'Pesar' : remedio ? 'Dei' : 'Feito'}
        </Texto>
      </Animated.View>
    <Animated.View
      {...gesto.panHandlers}
      style={[estilos.linha, item.feito && estilos.linhaFeita, { transform: [{ translateX: deslize }] }]}
    >
      <Texto style={estilos.hora}>{item.horario ?? 'Hoje'}</Texto>
      <View style={estilos.linhaCorpo}>
        <View style={estilos.comIcone}>
          {remedio && <Icone nome="pill" tamanho={16} cor={cores.secundaria} />}
          <Texto style={[estilos.tituloLinha, item.feito && estilos.tituloFeito]}>{item.titulo}</Texto>
        </View>
        {item.detalhe ? (
          <Texto variante="legenda" cor={cores.textoSecundario}>
            {item.detalhe}
          </Texto>
        ) : null}
        {/* Com mais de um responsável: quem da família fica com esta tarefa (embaixo, sem apertar o nome). */}
        {!item.feito && !pet.cuidandoAte && (
          <View style={estilos.quemFaz}>
            <QuemFazATarefa
              pet={pet}
              chave={item.chave}
              titulo={item.horario ? `${item.titulo} das ${item.horario}` : item.titulo}
              responsavel={item.responsavel}
              aoMudar={aoMudar}
            />
          </View>
        )}
        {item.feito && (
          <View style={estilos.comIcone}>
            <Icone nome="check" tamanho={14} cor={cores.sucesso} />
            <Texto variante="legenda" cor={cores.sucesso}>
              {remedio ? 'Dado' : 'Feito'}
              {item.feitoPor ? ` por ${item.feitoPor}` : ''}
              {item.feitoEm ? ` às ${hora(item.feitoEm)}` : ''}
            </Texto>
          </View>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.feito ? `Desfazer ${item.titulo}` : `${pesar ? 'Pesar' : remedio ? 'Dei' : 'Feito'}: ${item.titulo}`}
        onPress={() => void alternar()}
        disabled={enviando}
        style={({ pressed }) => [estilos.marcar, item.feito && estilos.marcarFeito, pressed && { opacity: 0.7 }]}
      >
        {enviando ? (
          <ActivityIndicator color={item.feito ? cores.sobreCor : cores.secundaria} />
        ) : item.feito ? (
          <Animated.View style={{ transform: [{ scale: pulo }] }}>
            <Icone nome="check" tamanho={20} cor={cores.sobreCor} />
          </Animated.View>
        ) : (
          <Texto style={estilos.marcarTexto}>{pesar ? 'Pesar' : remedio ? 'Dei' : 'Feito'}</Texto>
        )}
      </Pressable>
    </Animated.View>
    </View>
  );
}

/**
 * Início do tutor: o dia de cada pet. Remédios e rotinas com "Dei" e "Feito" num toque, e quem
 * da família já fez; os próximos agendamentos com a confirmação de presença; as vacinas que
 * vencem. É o motivo para abrir o app todo dia.
 */
export default function Inicio() {
  const [hoje, setHoje] = useState<Hoje | null>(null);
  const [petId, setPetId] = useState<string>('');
  const [versao, setVersao] = useState(0);

  const [aba, setAba] = useState<AbaDoInicio>('rotina');
  const recarregar = () => setVersao((v) => v + 1);

  useFocusEffect(useCallback(() => setVersao((v) => v + 1), []));
  // Confirmação, remarcação e pagamento feitos pela empresa aparecem sem sair da tela.
  useAtualizarSozinho(() => setVersao((v) => v + 1));

  useEffect(() => {
    let ativo = true;
    void api.GET('/tutor/hoje').then(({ data }) => {
      if (ativo && data) setHoje(data);
    });
    return () => {
      ativo = false;
    };
  }, [versao]);

  if (!hoje) {
    return (
      <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo={saudacao()}>
        <Esqueleto rotulo="Carregando o dia" />
      </Tela>
    );
  }

  if (hoje.pets.length === 0) {
    return (
      <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo={saudacao()} subtitulo="Vamos começar pelo seu pet.">
        <ConvitesDeCuidado versao={versao} aoResponder={recarregar} />
        <ContasAPagar versao={versao} />
        <Cartao titulo="Cadastre seu primeiro pet" subtitulo="Com ele, o app monta o dia: remédios, rotinas, vacinas e consultas.">
          <Botao titulo="Cadastrar pet" larguraTotal onPress={() => router.push('/pets/novo')} />
        </Cartao>
        <Cartao titulo="Encontrar uma clínica ou pet shop" aoTocar={() => router.push('/servicos')} />
      </Tela>
    );
  }

  const selecionados = petId ? hoje.pets.filter((p) => p.id === petId) : hoje.pets;
  const nomePet = (id: string) => hoje.pets.find((p) => p.id === id)?.nome ?? '';
  const agendamentos = hoje.agendamentos.filter((a) => !petId || a.petId === petId);
  const vacinas = hoje.vacinas.filter((v) => !petId || v.petId === petId);
  const pendentes = selecionados.flatMap((p) => p.itens).filter((i) => !i.feito).length;
  const petDoAtalho = petId || hoje.pets[0].id;
  const petsDoMais = hoje.pets.map((p) => ({ valor: p.id, rotulo: p.nome }));

  async function confirmar(id: string) {
    await api.POST('/agendamentos/{agendamentoId}/confirmacao', { params: { path: { agendamentoId: id } } });
    recarregar();
  }

  const fotos = Object.fromEntries(hoje.pets.map((p) => [p.id, p.fotoUrl]));
  const vacinasAtrasadas = vacinas.filter((v) => v.atrasada).length;
  const abas: Aba<AbaDoInicio>[] = [
    { chave: 'rotina', rotulo: 'Rotina', contador: pendentes },
    { chave: 'agenda', rotulo: 'Agenda', contador: agendamentos.filter((a) => !a.confirmado || a.remarcadoDe).length },
    { chave: 'vacinas', rotulo: 'Vacinas', contador: vacinasAtrasadas },
  ];

  return (
    <View style={estilos.raiz}>
      <Tela
        aoAtualizar={() => setVersao((v) => v + 1)}
        voltar={false}
        sobretitulo={dataDeHoje()}
        titulo={saudacao()}
        subtitulo={pendentes === 0 ? 'Tudo feito por hoje.' : `${pendentes} ${pendentes === 1 ? 'coisa' : 'coisas'} para hoje.`}
        barraEsquerda={<AvatarDaConta />}
        barraFixa={<PilulaGlobal petId={petDoAtalho} pets={petsDoMais} />}
      >
        {hoje.pets.length > 1 && <EscolhaDePet pets={hoje.pets} petId={petId} aoMudar={setPetId} />}

        <ConvitesDeCuidado versao={versao} aoResponder={recarregar} />

        <ContasAPagar versao={versao} />

        <Comemoracoes
          celebracoes={(hoje.celebracoes ?? []).filter((c) => !petId || c.petId === petId)}
          fotos={fotos}
        />

        <Abas abas={abas} ativa={aba} aoMudar={setAba} rotulo="Partes do dia" />

        <PainelDaAba chave={aba}>
          {aba === 'rotina' &&
            selecionados.map((p) => (
              <Cartao key={p.id}>
                <View style={estilos.cabecalhoPet}>
                  <View style={estilos.nomePet}>
                    <Texto variante="titulo2">{p.nome}</Texto>
                    {/* Pet de outra família que a pessoa cuida como pet sitter. */}
                    {p.cuidandoAte && (
                      <Texto variante="legenda" negrito cor={cores.secundaria}>
                        Cuidando até {p.cuidandoAte.slice(8, 10)}/{p.cuidandoAte.slice(5, 7)}
                      </Texto>
                    )}
                  </View>
                  {p.itens.length > 0 && (
                    <AnelProgresso
                      feitos={p.itens.filter((i) => i.feito).length}
                      total={p.itens.length}
                      rotulo={`${p.nome}: ${p.itens.filter((i) => i.feito).length} de ${p.itens.length} cuidados feitos hoje`}
                    />
                  )}
                </View>
                {!p.cuidandoAte && <QuemCuidaHoje pet={p} aoMudar={recarregar} />}
                {p.itens.length === 0 ? (
                  <View style={estilos.vazio}>
                    <Texto cor={cores.textoSecundario}>Nada marcado para hoje.</Texto>
                    {!p.cuidandoAte && <Botao
                      titulo="Criar uma rotina"
                      variante="texto"
                      icone="plus"
                      onPress={() => router.push({ pathname: '/pets/[petId]/rotinas', params: { petId: p.id } })}
                    />}
                  </View>
                ) : (
                  p.itens.map((i) => (
                    <LinhaDoDia key={i.chave} item={i} pet={p} aoMudar={recarregar} />
                  ))
                )}
              </Cartao>
            ))}

          {aba === 'agenda' && (
            <>
              {agendamentos.length > 0 ? (
                <Cartao titulo="Próximos agendamentos">
                  {agendamentos.map((a) => (
                    <View key={a.id} style={a.remarcadoDe ? estilos.agendamentoRemarcado : estilos.agendamento}>
                      <View style={estilos.linhaCorpo}>
                        <Texto>
                          {a.servicoNome} · {a.petNome}
                        </Texto>
                        <Texto variante="legenda" cor={cores.textoSecundario}>
                          {diaHora(a.inicio)} · {a.empresaNome}
                        </Texto>
                        {/* Pago ou a pagar (pague em Pagamentos, antes ou depois) e o diário da estadia. */}
                        {a.situacaoPagamento === 'PAGA' ? (
                          <Texto variante="legenda" cor={cores.sucesso}>
                            Pago
                          </Texto>
                        ) : a.situacaoPagamento === 'A_PAGAR' || a.situacaoPagamento === 'PARCIAL' ? (
                          <Botao
                            titulo="A pagar · pagar agora"
                            variante="texto"
                            accessibilityLabel={`Pagar ${a.servicoNome} de ${a.petNome}`}
                            onPress={() => router.push({ pathname: '/pagamentos', params: { parte: 'apagar' } })}
                          />
                        ) : null}
                        {a.estadia && (
                          <Botao
                            titulo="Diário da estadia"
                            variante="texto"
                            icone="notebook-outline"
                            onPress={() =>
                              router.push({
                                pathname: '/estadia/[agendamentoId]',
                                params: { agendamentoId: a.id, titulo: a.servicoNome, pet: a.petNome },
                              })
                            }
                          />
                        )}
                      </View>
                      {a.remarcadoDe ? null : a.confirmado ? (
                        <View style={estilos.comIcone}>
                          <Icone nome="check-circle" tamanho={16} cor={cores.sucesso} />
                          <Texto variante="legenda" cor={cores.sucesso}>
                            Confirmado
                          </Texto>
                        </View>
                      ) : (
                        <Botao titulo="Confirmar" variante="secundaria" onPress={() => void confirmar(a.id)} />
                      )}
                      {a.remarcadoDe && (
                        <RespostaRemarcacao
                          agendamentoId={a.id}
                          remarcadoDe={a.remarcadoDe}
                          novoInicio={a.inicio}
                          empresa={a.empresaNome}
                          aoResponder={recarregar}
                        />
                      )}
                    </View>
                  ))}
                </Cartao>
              ) : (
                <Cartao titulo="Nenhum agendamento por vir" subtitulo="Agende banho, consulta ou vacina pela aba Serviços.">
                  <Botao titulo="Agendar um serviço" icone="calendar-plus" variante="secundaria" onPress={() => router.push('/servicos')} />
                </Cartao>
              )}
              <LembretesDeServico sugestoes={(hoje.sugestoes ?? []).filter((s) => !petId || s.petId === petId)} />
              <AvaliarAtendimentos versao={versao} />
            </>
          )}

          {aba === 'vacinas' && (
            <>
              {vacinasAtrasadas > 0 && (
                <Alerta
                  tipo="alerta"
                  titulo="Tem vacina atrasada"
                  mensagem="Agende pela aba Serviços. A clínica registra a vacina e ela chega aqui com o selo."
                />
              )}
              {vacinas.length > 0 ? (
                <Cartao titulo="Vacinas">
                  {vacinas.map((v) => (
                    <Pressable
                      key={`${v.petId}-${v.vacina}`}
                      accessibilityRole="button"
                      onPress={() => router.push({ pathname: '/pets/[petId]/vacinas', params: { petId: v.petId } })}
                      style={({ pressed }) => [estilos.vacina, pressed && { opacity: 0.7 }]}
                    >
                      <View style={estilos.linhaCorpo}>
                        <View style={estilos.comIcone}>
                          <Icone nome="needle" tamanho={16} cor={cores.secundaria} />
                          <Texto>
                            {v.vacina} · {nomePet(v.petId)}
                          </Texto>
                        </View>
                        <Texto variante="legenda" cor={v.atrasada ? cores.erro : cores.alerta}>
                          {v.atrasada ? `Atrasada desde ${dataCurta(v.proximaDose)}` : `Vence em ${dataCurta(v.proximaDose)}`}
                        </Texto>
                      </View>
                      <Icone nome="chevron-right" tamanho={20} cor={cores.textoSecundario} />
                    </Pressable>
                  ))}
                </Cartao>
              ) : (
                <Cartao titulo="Vacinas em dia" subtitulo="Nenhuma vacina vence neste mês." />
              )}
            </>
          )}
        </PainelDaAba>
      </Tela>
    </View>
  );
}

const estilos = criarEstilos(() => ({
  raiz: { flex: 1 },
  comIcone: { flexDirection: 'row', alignItems: 'center', gap: espaco.xs },
  sino: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.cartao,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linhaFundo: { borderRadius: 14, overflow: 'hidden' },
  linhaAcao: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    paddingLeft: espaco.md,
    borderRadius: 14,
    backgroundColor: cores.sucesso,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.xs,
  },
  cabecalhoPet: { flexDirection: 'row', alignItems: 'center', gap: espaco.md },
  nomePet: { flex: 1 },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.md,
    paddingVertical: espaco.sm,
    borderTopWidth: 1,
    borderTopColor: cores.cartaoBorda,
  },
  linhaFeita: { opacity: 0.75 },
  hora: { width: 48, fontWeight: '700' },
  linhaCorpo: { flex: 1, gap: 2 },
  tituloLinha: { flexShrink: 1 },
  quemFaz: { flexDirection: 'row', marginTop: 2 },
  tituloFeito: { textDecorationLine: 'line-through', color: cores.textoSecundario },
  marcar: {
    minWidth: 64,
    minHeight: 40,
    paddingHorizontal: espaco.md,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: cores.secundaria,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcarFeito: { backgroundColor: cores.sucesso, borderColor: cores.sucesso },
  marcarTexto: { fontWeight: '700', color: cores.secundaria },
  vazio: { gap: espaco.xs },
  // Remarcado: a resposta (aceitar ou não posso) fica embaixo do compromisso, na largura toda.
  agendamentoRemarcado: {
    gap: espaco.sm,
    paddingVertical: espaco.sm,
    borderTopWidth: 1,
    borderTopColor: cores.cartaoBorda,
  },
  agendamento: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.md,
    paddingVertical: espaco.sm,
    borderTopWidth: 1,
    borderTopColor: cores.cartaoBorda,
  },
  vacina: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.md,
    paddingVertical: espaco.sm,
    borderTopWidth: 1,
    borderTopColor: cores.cartaoBorda,
  },
}));

