import { router, useGlobalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../api/cliente';
import { destinoDaPantera, usePlanoPantera } from '../assistente/usePlanoPantera';
import { Gaveta, Icone, IconePantera, Opcoes, Texto } from '../componentes';
import type { NomeIcone } from '../componentes';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';
import { useNaoLidas } from '../notificacoes/naoLidas';
import { FotoPessoa } from './FotoPessoa';

/** Atalhos do + que registram algo para um pet (a tela do pet com o formulário). */
export const ATALHOS = [
  { rotulo: 'Passeio', destino: 'passeio', icone: 'walk' },
  { rotulo: 'Nova rotina', destino: 'rotinas', icone: 'repeat' },
  { rotulo: 'Refeição', destino: 'alimentacao', icone: 'bowl-mix-outline' },
  { rotulo: 'Peso', destino: 'peso', icone: 'scale-bathroom' },
  { rotulo: 'Sintoma', destino: 'sintomas', icone: 'clipboard-pulse-outline' },
  { rotulo: 'Remédio', destino: 'medicamentos', icone: 'pill' },
  { rotulo: 'Vacina', destino: 'vacinas', icone: 'needle' },
  { rotulo: 'Despesa', destino: 'despesas', icone: 'receipt-text-outline' },
] as const satisfies readonly { rotulo: string; destino: string; icone: NomeIcone }[];

type Destino = (typeof ATALHOS)[number]['destino'] | 'servicos' | 'novo-pet';

const GERAIS = [
  { rotulo: 'Agendar um serviço', destino: 'servicos', icone: 'calendar-plus' },
  { rotulo: 'Cadastrar outro pet', destino: 'novo-pet', icone: 'paw' },
] as const satisfies readonly { rotulo: string; destino: Destino; icone: NomeIcone }[];

/** Nome e foto de quem está logado, buscados uma vez e guardados para as outras telas. */
let contaGuardada: { nome: string; fotoUrl?: string } | null = null;

/** A foto (ou a inicial) de quem está logado, no canto do topo das telas principais; leva ao Perfil. */
export function AvatarDaConta() {
  const [conta, setConta] = useState(contaGuardada);
  useEffect(() => {
    let ativo = true;
    void api
      .GET('/conta')
      .then(({ data }) => {
        if (!ativo || !data?.nome) return;
        contaGuardada = { nome: data.nome, fotoUrl: data.fotoUrl ?? undefined };
        setConta(contaGuardada);
      })
      .catch(() => null);
    return () => {
      ativo = false;
    };
  }, []);
  const nome = conta?.nome ?? '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nome ? `Perfil de ${nome}` : 'Perfil'}
      onPress={() => router.push('/perfil')}
      style={({ pressed }) => [estilos.avatar, pressed && { transform: [{ scale: 0.95 }] }]}
    >
      {conta?.fotoUrl ? (
        <FotoPessoa nome={nome} fotoUrl={conta.fotoUrl} tamanho={40} />
      ) : (
        <Texto negrito cor={cores.secundaria} style={estilos.avatarLetra}>
          {(nome.trim().charAt(0) || '?').toUpperCase()}
        </Texto>
      )}
    </Pressable>
  );
}

interface PropsPilula {
  /** Pet que o + já traz escolhido (o da tela). Sem ele, o pet do endereço ou o primeiro. */
  petId?: string;
  /** Os pets da conta, quando a tela já tem; sem eles, o + busca ao abrir. */
  pets?: { valor: string; rotulo: string }[];
  /** A ação própria da tela ("Registrar vacina"), antes do + na mesma pílula. */
  acao?: { rotulo: string; aoTocar: () => void; icone?: NomeIcone };
}

/**
 * A pílula do topo, igual em todas as telas principais: ação da tela (quando há), + com os atalhos
 * de registrar, a Pantera e as notificações.
 */
export function PilulaGlobal({ petId, pets: petsDaTela, acao }: PropsPilula) {
  const naoLidas = useNaoLidas();
  const temPantera = usePlanoPantera();
  const doEndereco = useGlobalSearchParams<{ petId?: string }>().petId;
  const [aberto, setAberto] = useState(false);
  const [buscados, setBuscados] = useState<{ valor: string; rotulo: string }[]>([]);
  const [escolhido, setEscolhido] = useState('');
  const pets = petsDaTela ?? buscados;

  function abrir() {
    setEscolhido('');
    setAberto(true);
    if (petsDaTela) return;
    void api
      .GET('/pets')
      .then(({ data }) => {
        const ativos = (data?.itens ?? []).filter((p) => p.status === 'ATIVO');
        setBuscados(ativos.map((p) => ({ valor: p.id ?? '', rotulo: p.nome ?? '' })).filter((p) => p.valor));
      })
      .catch(() => null);
  }

  const alvo = escolhido || (petId && pets.some((p) => p.valor === petId) ? petId : '') || (typeof doEndereco === 'string' && pets.some((p) => p.valor === doEndereco) ? doEndereco : '') || pets[0]?.valor || '';
  const nomePet = pets.find((p) => p.valor === alvo)?.rotulo ?? 'o pet';

  function ir(destino: Destino) {
    setAberto(false);
    if (destino === 'servicos') router.push('/servicos');
    else if (destino === 'novo-pet' || !alvo) router.push('/pets/novo');
    else router.push({ pathname: `/pets/[petId]/${destino}`, params: { petId: alvo } });
  }

  const item = (a: { rotulo: string; destino: Destino; icone: NomeIcone }) => (
    <Pressable
      key={a.destino}
      accessibilityRole="button"
      style={({ pressed }) => [estilos.menuItem, pressed && { backgroundColor: cores.superficie }]}
      onPress={() => ir(a.destino)}
    >
      <View style={estilos.menuIcone}>
        <Icone nome={a.icone} tamanho={20} cor={cores.secundaria} />
      </View>
      <Texto negrito>{a.rotulo}</Texto>
    </Pressable>
  );

  return (
    <>
      <View style={estilos.pilula}>
        {acao && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={acao.rotulo}
            onPress={acao.aoTocar}
            hitSlop={4}
            style={({ pressed }) => [estilos.pilulaBotao, estilos.pilulaAcao, pressed && { backgroundColor: cores.superficie }]}
          >
            <Icone nome={acao.icone ?? 'plus-circle-outline'} tamanho={22} cor={cores.sobrePrimaria} />
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={aberto ? 'Fechar atalhos' : 'Ações principais'}
          accessibilityState={{ expanded: aberto }}
          onPress={() => (aberto ? setAberto(false) : abrir())}
          hitSlop={4}
          style={({ pressed }) => [estilos.pilulaBotao, pressed && { backgroundColor: cores.superficie }]}
        >
          <Icone nome="plus" tamanho={26} cor={cores.texto} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={temPantera === false ? 'Pantera, a assistente com IA: conhecer o plano' : 'Pantera, a assistente com IA'}
          onPress={() => router.push(destinoDaPantera(temPantera))}
          hitSlop={4}
          style={({ pressed }) => [estilos.pilulaBotao, estilos.pilulaPantera, pressed && { backgroundColor: cores.superficie }]}
        >
          <IconePantera tamanho={22} cor={cores.texto} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={naoLidas > 0 ? `Notificações, ${naoLidas} não ${naoLidas === 1 ? 'lida' : 'lidas'}` : 'Notificações'}
          onPress={() => router.push('/notificacoes')}
          hitSlop={4}
          style={({ pressed }) => [estilos.pilulaBotao, pressed && { backgroundColor: cores.superficie }]}
        >
          <Icone nome={naoLidas > 0 ? 'bell-ring-outline' : 'bell-outline'} tamanho={24} cor={cores.texto} />
          {naoLidas > 0 && (
            <View style={estilos.contador} pointerEvents="none">
              <Texto variante="legenda" negrito cor={cores.sobreCor} style={estilos.contadorTexto}>
                {naoLidas > 9 ? '9+' : naoLidas}
              </Texto>
            </View>
          )}
        </Pressable>
      </View>

      <Gaveta aberta={aberto} titulo="Adicionar" aoFechar={() => setAberto(false)}>
        {pets.length > 1 ? (
          <View style={estilos.menuPets}>
            <Texto variante="legenda" cor={cores.textoSecundario}>
              Registrar para
            </Texto>
            <Opcoes rotulo="Registrar para qual pet" opcoes={pets} valor={alvo} aoMudar={setEscolhido} />
          </View>
        ) : (
          pets.length === 1 && (
            <Texto variante="legenda" cor={cores.textoSecundario} style={estilos.menuGrupo}>
              Registrar para {nomePet}
            </Texto>
          )
        )}
        {pets.length > 0 && ATALHOS.map(item)}
        {pets.length > 0 && <View style={estilos.menuDivisor} />}
        {GERAIS.map(item)}
      </Gaveta>
    </>
  );
}

const estilos = criarEstilos(() => ({
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: cores.destaque,
    backgroundColor: cores.destaqueFundo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetra: { fontSize: 18 },
  pilula: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    padding: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.elevado,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  pilulaBotao: { width: 44, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  // Número de avisos não lidos no canto do sino.
  contador: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: cores.erro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contadorTexto: { fontSize: 11, lineHeight: 14 },
  // A ação da tela vem primeiro, em amarelo, para não se confundir com o + geral.
  pilulaAcao: { backgroundColor: cores.primaria },
  // A Pantera tem o "IA" ao lado da pata: a pílula dela é um pouco mais larga.
  pilulaPantera: { width: 'auto', paddingHorizontal: 10 },
  menuGrupo: { paddingHorizontal: espaco.sm, paddingBottom: espaco.xs },
  menuPets: { gap: espaco.xs, paddingHorizontal: espaco.sm, paddingBottom: espaco.sm },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.md,
    minHeight: 48,
    paddingHorizontal: espaco.sm,
    borderRadius: 12,
  },
  menuIcone: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.superficie,
  },
  menuDivisor: { height: 1, backgroundColor: cores.cartaoBorda, marginVertical: espaco.xs },
}));
