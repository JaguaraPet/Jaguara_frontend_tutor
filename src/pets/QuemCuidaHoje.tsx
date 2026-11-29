import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { avisar, Botao, Cartao, Gaveta, Icone, Texto } from '../componentes';
import type { NomeIcone } from '../componentes';
import { cores, coresSuaves, espaco } from '../tema/tokens';
import { criarEstilos } from '../tema/estilos';
import { FotoPessoa } from '../sessao/FotoPessoa';

type PetDoDia = components['schemas']['HojeTutor']['pets'][number];
type Sugestao = NonNullable<components['schemas']['HojeTutor']['sugestoes']>[number];

/**
 * "Quem cuida hoje": quando a família divide o pet, quem está com o dia aparece em destaque.
 * "Passar o dia" (para quem está com ele, ou quando ninguém pegou) mostra as pessoas que não estão
 * com ele, e quem recebe é avisado. Só aparece com mais de um responsável.
 */
export function QuemCuidaHoje({ pet, aoMudar }: { pet: PetDoDia; aoMudar: () => void }) {
  const [passando, setPassando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const responsaveis = pet.responsaveis ?? [];
  if (responsaveis.length < 2) return null;
  const atual = pet.cuidadorHoje;
  // "Passar o dia": as opções são todos menos quem já está com ele.
  const semMim = responsaveis.filter((r) => r.tutorId !== atual?.tutorId);

  async function definir(tutorId?: string, nome?: string) {
    setEnviando(true);
    const { error } = await api.PUT('/pets/{petId}/cuidador-hoje', {
      params: { path: { petId: pet.id } },
      body: tutorId ? { tutorId } : {},
    });
    setEnviando(false);
    setPassando(false);
    if (error) {
      avisar('Não foi possível mudar quem cuida hoje', 'erro');
      return;
    }
    avisar(tutorId ? `${nome} ficou com o dia e foi avisado` : `Você ficou com o dia de ${pet.nome}`);
    aoMudar();
  }

  const titulo = atual ? (atual.souEu ? 'Você' : atual.nome) : 'Ninguém ainda';

  return (
    <View style={estilos.faixa}>
      <View style={estilos.quem}>
        {atual ? (
          <FotoPessoa nome={atual.nome} fotoUrl={atual.fotoUrl} tamanho={40} />
        ) : (
          <View style={[estilos.circulo, estilos.circuloVazio]}>
            <Icone nome="account-question-outline" tamanho={20} cor={cores.textoSecundario} />
          </View>
        )}
        <View style={estilos.quemTexto}>
          <Texto variante="legenda" cor={cores.textoSecundario}>
            Hoje com
          </Texto>
          <Texto negrito numberOfLines={1}>
            {titulo}
          </Texto>
        </View>
      </View>
      <View style={estilos.acoes}>
        {!atual?.souEu && (
          <AcaoDoDia icone="hand-heart-outline" texto="Fico com o dia" principal desabilitado={enviando} aoTocar={() => void definir()} />
        )}
        {/* Passar o dia: quem está com ele, ou qualquer um quando ninguém pegou (não o de outra pessoa). */}
        {(!atual || atual.souEu) && semMim.length > 0 && (
          <AcaoDoDia
            icone={passando ? 'close' : 'account-arrow-right-outline'}
            texto={passando ? 'Fechar' : 'Passar o dia'}
            marcada={passando}
            aoTocar={() => setPassando((v) => !v)}
          />
        )}
      </View>
      {passando && (
        <View style={estilos.passar}>
          <Texto variante="legenda" cor={cores.textoSecundario}>
            Passar o dia de {pet.nome} para
          </Texto>
          <View style={estilos.opcoes}>
            {semMim.map((r) => (
              <Pressable
                key={r.tutorId}
                accessibilityRole="button"
                accessibilityLabel={`Passar o dia para ${r.nome}`}
                disabled={enviando}
                onPress={() => void definir(r.tutorId, r.nome)}
                style={({ pressed }) => [estilos.opcao, pressed && { opacity: 0.8 }]}
              >
                <FotoPessoa nome={r.nome} fotoUrl={r.fotoUrl} tamanho={32} />
                <Texto>{r.nome}</Texto>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

/** Botão do "Quem cuida hoje": metade da faixa cada, do mesmo tamanho e alinhados. */
function AcaoDoDia({
  icone,
  texto,
  aoTocar,
  principal,
  marcada,
  desabilitado,
}: {
  icone: NomeIcone;
  texto: string;
  aoTocar: () => void;
  principal?: boolean;
  marcada?: boolean;
  desabilitado?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ disabled: !!desabilitado, expanded: marcada }}
      disabled={desabilitado}
      onPress={aoTocar}
      style={({ pressed }) => [
        estilos.acao,
        principal ? estilos.acaoPrincipal : estilos.acaoSimples,
        marcada && estilos.acaoMarcada,
        pressed && { transform: [{ scale: 0.97 }] },
      ]}
    >
      <Icone nome={icone} tamanho={18} cor={principal ? cores.sobrePrimaria : cores.secundaria} />
      <Texto negrito cor={principal ? cores.sobrePrimaria : cores.secundaria}>
        {texto}
      </Texto>
    </Pressable>
  );
}

/**
 * Quem faz uma tarefa do dia (o passeio das 19h fica com o Pedro). Sem ninguém escolhido, é de
 * quem cuida do dia. Uma ficha discreta na linha da tarefa; o toque abre a escolha numa gaveta.
 */
export function QuemFazATarefa({
  pet,
  chave,
  titulo,
  responsavel,
  aoMudar,
}: {
  pet: PetDoDia;
  chave: string;
  titulo: string;
  responsavel: { tutorId: string; nome: string; souEu: boolean; fotoUrl?: string | null } | null;
  aoMudar: () => void;
}) {
  const [aberta, setAberta] = useState(false);
  const responsaveis = pet.responsaveis ?? [];
  if (responsaveis.length < 2) return null;
  const doDia = pet.cuidadorHoje;

  async function escolher(tutorId: string | null, nome?: string) {
    setAberta(false);
    const { error } = await api.PUT('/pets/{petId}/tarefas-do-dia', {
      params: { path: { petId: pet.id } },
      body: tutorId ? { chave, tutorId } : { chave, limpar: true },
    });
    if (error) {
      avisar('Não foi possível escolher quem faz', 'erro');
      return;
    }
    avisar(tutorId ? `${titulo}: com ${nome}` : `${titulo}: com quem cuida do dia`);
    aoMudar();
  }

  const rotulo = responsavel ? (responsavel.souEu ? 'Você' : responsavel.nome) : null;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={rotulo ? `${titulo} com ${rotulo}. Trocar quem faz` : `Escolher quem faz ${titulo}`}
        hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
        onPress={() => setAberta(true)}
        style={({ pressed }) => [estilos.ficha, !rotulo && estilos.fichaVazia, pressed && { opacity: 0.7 }]}
      >
        {responsavel ? (
          <FotoPessoa nome={responsavel.nome} fotoUrl={responsavel.fotoUrl} tamanho={20} />
        ) : (
          <Icone nome="account-plus-outline" tamanho={16} cor={cores.secundaria} />
        )}
        <Texto variante="legenda" cor={cores.secundaria} negrito>
          {rotulo ? `Com ${rotulo}` : 'Escolher quem faz'}
        </Texto>
      </Pressable>
      <Gaveta aberta={aberta} titulo={`Quem faz ${titulo}?`} aoFechar={() => setAberta(false)}>
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ checked: !responsavel }}
          onPress={() => void escolher(null)}
          style={({ pressed }) => [estilos.linhaEscolha, pressed && { backgroundColor: cores.superficie }]}
        >
          <Icone nome="account-heart-outline" tamanho={20} cor={cores.secundaria} />
          <View style={estilos.quemTexto}>
            <Texto negrito={!responsavel}>Quem cuida do dia</Texto>
            <Texto variante="legenda" cor={cores.textoSecundario}>
              {doDia ? (doDia.souEu ? 'Hoje é você' : `Hoje é ${doDia.nome}`) : 'Ninguém ficou com o dia ainda'}
            </Texto>
          </View>
          {!responsavel && <Icone nome="check" tamanho={20} cor={cores.sucesso} />}
        </Pressable>
        {responsaveis.map((r) => {
          const escolhido = responsavel?.tutorId === r.tutorId;
          return (
            <Pressable
              key={r.tutorId}
              accessibilityRole="radio"
              accessibilityState={{ checked: escolhido }}
              onPress={() => void escolher(r.tutorId, r.nome)}
              style={({ pressed }) => [estilos.linhaEscolha, pressed && { backgroundColor: cores.superficie }]}
            >
              <FotoPessoa nome={r.nome} fotoUrl={r.fotoUrl} tamanho={32} />
              <Texto negrito={escolhido} style={estilos.quemTexto}>
                {r.nome}
              </Texto>
              {escolhido && <Icone nome="check" tamanho={20} cor={cores.sucesso} />}
            </Pressable>
          );
        })}
      </Gaveta>
    </>
  );
}

/** "Faz 2 meses do último banho": atalho para agendar de novo o mesmo serviço. */
export function LembretesDeServico({ sugestoes }: { sugestoes: Sugestao[] }) {
  if (sugestoes.length === 0) return null;
  return (
    <Cartao titulo="Vale lembrar">
      {sugestoes.map((s) => (
        <View key={`${s.petId}-${s.servicoId}`} style={estilos.sugestao}>
          <Texto>{s.texto}</Texto>
          <Botao
            titulo="Agendar de novo"
            variante="secundaria"
            onPress={() =>
              router.push({
                pathname: '/solicitar/[servicoId]',
                params: { servicoId: s.servicoId, petId: s.petId, servico: s.servicoNome, empresa: s.empresaNome },
              })
            }
          />
        </View>
      ))}
    </Cartao>
  );
}

const estilos = criarEstilos(() => ({
  faixa: {
    gap: espaco.sm,
    backgroundColor: coresSuaves.info,
    borderRadius: 14,
    paddingHorizontal: espaco.md,
    paddingVertical: espaco.sm,
  },
  quem: { flexDirection: 'row', alignItems: 'center', gap: espaco.sm },
  quemTexto: { flex: 1, minWidth: 0 },
  // Lado a lado quando cabem; no celular estreito, cada um na sua linha (sem cortar o texto).
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
  acao: {
    flexGrow: 1,
    flexBasis: 150,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaco.xs,
    paddingHorizontal: espaco.sm,
    borderRadius: 999,
    borderWidth: 1,
  },
  acaoPrincipal: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  acaoSimples: { backgroundColor: cores.elevado, borderColor: cores.cartaoBorda },
  acaoMarcada: { borderColor: cores.secundaria },
  circulo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.primaria,
  },
  circuloVazio: { backgroundColor: 'transparent', borderWidth: 1, borderColor: cores.borda, borderStyle: 'dashed' },
  passar: { gap: espaco.xs, paddingTop: espaco.xs, borderTopWidth: 1, borderTopColor: cores.cartaoBorda },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
  opcao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.sm,
    paddingLeft: espaco.xs,
    paddingRight: espaco.md,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.elevado,
    minHeight: 44,
  },
  ficha: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 4,
    minHeight: 28,
    paddingHorizontal: espaco.sm,
    borderRadius: 999,
    backgroundColor: coresSuaves.info,
  },
  fichaVazia: { backgroundColor: 'transparent', borderWidth: 1, borderColor: cores.cartaoBorda, borderStyle: 'dashed' },
  linhaEscolha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.md,
    minHeight: 52,
    paddingHorizontal: espaco.sm,
    borderRadius: 12,
  },
  sugestao: { gap: espaco.sm, paddingVertical: espaco.xs },
}));
