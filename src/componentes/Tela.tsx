import { Image } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import type { ReactNode } from 'react';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Keyboard, KeyboardAvoidingView, Platform, Pressable, RefreshControl, TextInput, View } from 'react-native';
import { SafeAreaInsetsContext, SafeAreaView } from 'react-native-safe-area-context';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';
import { ESPACO_DA_DOCK, useComDockGlobal, useDentroDaDock } from './Dock';
import { FundoOnca } from './FundoOnca';
import { Icone } from './Icone';
import type { NomeIcone } from './Icone';
import { Texto } from './Texto';
import { destinoDoVoltar } from './voltar';

/** Quando a última tela de cima (fora da dock) saiu de foco: a aba que aparece logo depois anima o voltar. */
let saidaDeTelaEmpilhada = 0;

/** Foto ou logo grande no topo, que encolhe ao rolar (perfil do pet, página da empresa). */
export interface Capa {
  imagem?: string | null;
  /** Sem imagem: a inicial do nome num círculo. */
  inicial?: string;
  icone?: NomeIcone;
  /** Texto para o leitor de tela ("Logo da Clínica Vida Animal"). */
  descricao?: string;
}

interface Props {
  titulo: string;
  subtitulo?: string;
  /** Linha pequena acima do título, como a data na tela inicial. */
  sobretitulo?: string;
  /** Algo ao lado do título, como o botão de notificações. */
  acessorio?: ReactNode;
  children?: ReactNode;
  /** Botão de voltar no topo. Por padrão aparece quando há uma tela anterior. */
  voltar?: boolean;
  /** Puxar a tela para baixo busca de novo. */
  aoAtualizar?: () => void | Promise<void>;
  capa?: Capa;
  /** Botões que ficam parados no topo, à direita (o sino do início, por exemplo). */
  barraFixa?: ReactNode;
  /**
   * Algo à esquerda da barra no lugar do voltar (a foto de quem está logado). Com ele, a barra fica
   * translúcida por cima do conteúdo, que passa por baixo dela ao rolar, como nos apps nativos.
   */
  barraEsquerda?: ReactNode;
  /** Ação principal da tela ("Registrar vacina"): uma pílula com + no topo, à direita. */
  acao?: { rotulo: string; aoTocar: () => void; icone?: NomeIcone };
  /** Algo fixo no rodapé, flutuando sobre o conteúdo (a caixa de mensagem das conversas). */
  rodape?: ReactNode;
  /** Avisa a posição da rolagem. */
  aoRolar?: (y: number) => void;
}

/**
 * A barra do topo comum às telas de quem está logado (a foto e a pílula com +, Pantera e sino).
 * O layout raiz fornece; fora dele (testes, telas de entrada) cada tela mostra só o que pediu.
 */
export interface BarraDoApp {
  esquerda: () => ReactNode;
  direita: (acao?: Props['acao']) => ReactNode;
}
export const ContextoBarraDoApp = createContext<BarraDoApp | null>(null);

const podeVoltar = () => typeof router?.canGoBack === 'function' && router.canGoBack();
/** Na web, recarregar a página apaga o histórico: o voltar sobe pelo endereço (ver destinoDoVoltar). */
const destinoSemHistorico = () =>
  Platform.OS === 'web' && typeof window !== 'undefined' ? destinoDoVoltar(window.location.pathname) : null;
const irParaTras = () => {
  if (podeVoltar()) return router.back();
  const destino = destinoSemHistorico();
  if (destino) router.replace(destino as never);
};
const ALTURA_CAPA = 132;

/** "#FAF6EC" -> "#FAF6ECD9" (85% opaca), para a barra de vidro. */
const translucida = (cor: string) => (/^#[0-9a-f]{6}$/i.test(cor) ? `${cor}D9` : cor);

/** Transição das telas na web: ao abrir, entra pela direita; ao voltar para ela, pela esquerda. */
function TrocaNaWeb({ naDock, children }: { naDock: boolean; children: ReactNode }) {
  // As abas da dock já deslizam entre si; elas só animam quando uma tela de cima fecha por cima delas.
  const [entrada] = useState(() => new Animated.Value(1));
  const [lado] = useState(() => new Animated.Value(1));
  const jaAbriu = useRef(false);
  const focada = useIsFocused();
  // Antes de pintar: a tela já nasce na posição de partida, sem piscar parada antes de deslizar.
  useLayoutEffect(() => {
    if (!focada) return;
    const animar = (de: 1 | -1) => {
      lado.setValue(de);
      entrada.setValue(0);
      Animated.timing(entrada, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    };
    if (naDock) {
      if (Date.now() - saidaDeTelaEmpilhada < 400) animar(-1);
      return;
    }
    animar(jaAbriu.current ? -1 : 1);
    jaAbriu.current = true;
    return () => {
      saidaDeTelaEmpilhada = Date.now();
    };
  }, [focada, naDock, entrada, lado]);
  const deslocamento = Animated.multiply(
    Animated.multiply(entrada.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), lado),
    36,
  );
  const opacidadeEntrada = entrada.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
  return (
    <Animated.View style={[estilos.troca, { opacity: opacidadeEntrada, transform: [{ translateX: deslocamento }] }]}>
      {children}
    </Animated.View>
  );
}

/** Estrutura padrão das telas: área segura, estampa de fundo, título e conteúdo com rolagem. */
export function Tela({
  titulo,
  subtitulo,
  sobretitulo,
  acessorio,
  children,
  voltar: voltarPedido,
  aoAtualizar,
  capa,
  barraFixa,
  barraEsquerda,
  rodape,
  acao,
  aoRolar,
}: Props) {
  // Nas abas, a dock flutua sobre o fim da tela: o conteúdo ganha espaço para não ficar atrás dela.
  const naDock = useDentroDaDock();
  const comDockGlobal = useComDockGlobal();
  // As telas das abas são o começo da navegação: não têm voltar.
  const voltar = voltarPedido ?? (!naDock && (podeVoltar() || destinoSemHistorico() !== null));
  const [atualizando, setAtualizando] = useState(false);
  const [rolagem] = useState(() => new Animated.Value(0));
  // Barra de navegação do Android (ou o indicador do iPhone): o app desenha por baixo dela, então
  // o fim da tela, a dock e o rodapé fixo descontam essa altura para nada ficar atrás.
  const baixo = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const rolador = useRef<{ scrollTo: (destino: { y: number; animated?: boolean }) => void } | null>(null);
  const posicao = useRef(0);
  // Posição atual da rolagem, para subir o campo acima do teclado (fora do render).
  useEffect(() => {
    const id = rolagem.addListener(({ value }) => {
      posicao.current = value;
    });
    return () => rolagem.removeListener(id);
  }, [rolagem]);

  // Android (de ponta a ponta): o sistema não encolhe a tela com o teclado. Quanto o teclado
  // cobre de baixo para cima: o rodapé fixo (ex.: o campo do chat) sobe isso e o fim do
  // conteúdo ganha esse espaço para rolar.
  const [teclado, setTeclado] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const abriu = Keyboard.addListener('keyboardDidShow', (e) =>
      setTeclado(Math.max(0, Dimensions.get('window').height - e.endCoordinates.screenY)),
    );
    const fechou = Keyboard.addListener('keyboardDidHide', () => setTeclado(0));
    return () => {
      abriu.remove();
      fechou.remove();
    };
  }, []);

  // Teclado aberto: a tela sobe o bastante para o campo em uso ficar acima dele (no Android, que
  // desenha de ponta a ponta, o sistema não encolhe a tela sozinho).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const assinatura = Keyboard.addListener('keyboardDidShow', (e) => {
      const campo = TextInput.State.currentlyFocusedInput();
      if (!campo || !rolador.current) return;
      campo.measureInWindow((_x, y, _largura, altura) => {
        const sobra = y + altura + espaco.xl - e.endCoordinates.screenY;
        if (sobra > 0) rolador.current?.scrollTo({ y: posicao.current + sobra, animated: true });
      });
    });
    return () => assinatura.remove();
  }, []);
  // Nas telas de quem está logado (abas e telas com a dock), a barra do topo é a mesma do Início.
  const barraDoApp = useContext(ContextoBarraDoApp);
  const comBarraDoApp = !!barraDoApp && (naDock || comDockGlobal);


  async function atualizar() {
    if (!aoAtualizar) return;
    setAtualizando(true);
    const inicio = Date.now();
    try {
      await aoAtualizar();
    } finally {
      // Um mínimo de tempo para o gesto não parecer que não fez nada.
      setTimeout(() => setAtualizando(false), Math.max(0, 500 - (Date.now() - inicio)));
    }
  }

  // A capa encolhe e some devagar conforme a tela sobe; puxando para baixo ela cresce um pouco.
  const escala = rolagem.interpolate({ inputRange: [-120, 0, ALTURA_CAPA], outputRange: [1.25, 1, 0.6], extrapolate: 'clamp' });
  const opacidadeCapa = rolagem.interpolate({ inputRange: [0, ALTURA_CAPA], outputRange: [1, 0], extrapolate: 'clamp' });
  // A barra do topo ganha fundo e sombra suaves quando o conteúdo passa por baixo dela, e o título
  // pequeno aparece quando o grande sai da tela: nada de salto.
  const fundoBarra = rolagem.interpolate({ inputRange: [0, 24], outputRange: [0, 1], extrapolate: 'clamp' });
  const inicioTitulo = capa ? ALTURA_CAPA + 20 : 40;
  const tituloBarra = rolagem.interpolate({
    inputRange: [inicioTitulo, inicioTitulo + 40],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const pilulaAcao = acao ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={acao.rotulo}
      onPress={acao.aoTocar}
      style={({ pressed }) => [estilos.pilulaAcao, pressed && { backgroundColor: cores.superficie, transform: [{ scale: 0.96 }] }]}
    >
      <Icone nome={acao.icone ?? 'plus'} tamanho={22} cor={cores.texto} />
    </Pressable>
  ) : null;
  const direita = barraFixa ?? (comBarraDoApp ? barraDoApp.direita(acao) : pilulaAcao);
  const esquerda = barraEsquerda ?? (comBarraDoApp && !voltar ? barraDoApp.esquerda() : undefined);
  const comBarra = voltar || !!direita || !!esquerda;
  // A barra flutua por cima do conteúdo, que passa por baixo dela ao rolar (como nos apps nativos).
  const vidro = comBarra;
  const [tituloNaBarra, setTituloNaBarra] = useState(false);
  // O desfoque da barra só existe com conteúdo passando por baixo: parada no topo, o Safari do
  // iPhone desfocava a estampa atrás dela mesmo com a barra transparente (o "borrado em cima").
  const [comVidro, setComVidro] = useState(false);

  const barra = comBarra ? (

        <View style={[estilos.barra, vidro && estilos.barraVidro]}>
          <Animated.View
            pointerEvents="none"
            style={[estilos.fundoBarra, comVidro && estilos.fundoVidro, { opacity: fundoBarra }]}
          />
          {esquerda && !voltar ? (
            esquerda
          ) : voltar ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Voltar"
              onPress={irParaTras}
              hitSlop={8}
              style={({ pressed }) => [estilos.voltar, pressed && { backgroundColor: cores.superficie, transform: [{ scale: 0.94 }] }]}
            >
              <Icone nome="arrow-left" tamanho={22} cor={cores.texto} />
            </Pressable>
          ) : (
            <View style={estilos.semVoltar} />
          )}
          {/* O título pequeno só existe depois que o grande saiu da tela, para não repetir o nome. */}
          <Animated.View style={[estilos.tituloBarra, { opacity: tituloBarra }]} pointerEvents="none">
            {tituloNaBarra && (
              <View style={estilos.pilulaTitulo}>
                <Texto negrito numberOfLines={1}>
                  {titulo}
                </Texto>
              </View>
            )}
          </Animated.View>
          {direita ?? <View style={estilos.semVoltar} />}
        </View>
  ) : null;

  const corpo = (
    <SafeAreaView style={estilos.tela} edges={['top', 'left', 'right']}>
      <FundoOnca />
      {/* O voltar fica parado no topo; só o conteúdo rola por baixo dele. */}
      {!vidro && barra}
      {/* No iPhone o KeyboardAvoidingView empurra; no Android a conta do teclado é feita aqui. */}
      <KeyboardAvoidingView style={estilos.corpo} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Animated.ScrollView
        // O tipo da ref do Animated.ScrollView não expõe o scrollTo, que existe na instância.
        ref={rolador as never}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          estilos.conteudo,
          comBarra && estilos.conteudoComVoltar,
          vidro && estilos.conteudoComVidro,
          { paddingBottom: espaco.xl + baixo },
          (naDock || comDockGlobal) && { paddingBottom: ESPACO_DA_DOCK + baixo },
          // Com rodapé fixo (ex.: "Reservar"), o fim da lista fica acima dele e da dock.
          !!rodape && { paddingBottom: (naDock || comDockGlobal ? ESPACO_DA_DOCK : 0) + 104 + baixo },
          // Teclado aberto no Android: o fim do conteúdo (e o campo em uso) consegue subir acima dele.
          teclado > 0 && { paddingBottom: teclado + (rodape ? 104 : espaco.xl) },
        ]}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: rolagem } } }], {
          useNativeDriver: true,
          listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => {
            const y = e.nativeEvent.contentOffset.y;
            const passou = y > inicioTitulo;
            if (passou !== tituloNaBarra) setTituloNaBarra(passou);
            if (y > 0 !== comVidro) setComVidro(y > 0);
            aoRolar?.(y);
          },
        })}
        refreshControl={
          aoAtualizar ? (
            <RefreshControl
              refreshing={atualizando}
              onRefresh={() => void atualizar()}
              tintColor={cores.destaque}
              colors={[cores.destaque]}
            />
          ) : undefined
        }
      >
        {capa && (
          <Animated.View style={[estilos.capa, { opacity: opacidadeCapa, transform: [{ scale: escala }] }]}>
            {capa.imagem ? (
              <Image
                source={{ uri: capa.imagem }}
                style={estilos.imagemCapa}
                contentFit="cover"
                accessibilityLabel={capa.descricao}
                transition={200}
              />
            ) : (
              <View style={[estilos.imagemCapa, estilos.semImagem]} accessibilityLabel={capa.descricao}>
                {capa.inicial ? (
                  <Texto variante="titulo1" cor={cores.secundaria} style={estilos.inicial}>
                    {capa.inicial.charAt(0).toUpperCase()}
                  </Texto>
                ) : (
                  <Icone nome={capa.icone ?? 'paw'} tamanho={48} cor={cores.secundaria} />
                )}
              </View>
            )}
          </Animated.View>
        )}
        <View style={[estilos.cabecalho, capa && estilos.cabecalhoComCapa]}>
          <View style={[estilos.titulos, capa && estilos.titulosComCapa]}>
            {sobretitulo && (
              <Texto variante="legenda" cor={cores.textoSecundario}>
                {sobretitulo}
              </Texto>
            )}
            <Texto variante="titulo1" style={capa ? estilos.centro : undefined}>
              {titulo}
            </Texto>
            {subtitulo && (
              <Texto cor={cores.textoSecundario} style={capa ? estilos.centro : undefined}>
                {subtitulo}
              </Texto>
            )}
          </View>
          {acessorio}
        </View>
        {children}
      </Animated.ScrollView>
        {vidro && barra}
        {/* O rodapé fica logo acima da dock, nunca atrás dela. */}
        {rodape && (
          <View
            style={[
              estilos.rodape,
              { bottom: teclado > 0 ? teclado + espaco.sm : (naDock || comDockGlobal ? ESPACO_DA_DOCK - espaco.sm : espaco.md) + baixo },
            ]}
          >
            {rodape}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
  // No celular o Stack nativo já desliza as telas; no navegador ele só troca, então a Tela anima.
  return Platform.OS === 'web' ? <TrocaNaWeb naDock={naDock}>{corpo}</TrocaNaWeb> : corpo;
}

const estilos = criarEstilos(() => ({
  troca: { flex: 1 },
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: espaco.xl, paddingHorizontal: espaco.lg + 4, gap: espaco.lg },
  conteudoComVoltar: { paddingTop: espaco.sm },
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.md,
    paddingHorizontal: espaco.lg + 4,
    paddingTop: espaco.sm,
    paddingBottom: espaco.sm,
    zIndex: 2,
  },
  fundoBarra: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: cores.fundo,
    borderBottomWidth: 1,
    borderBottomColor: cores.cartaoBorda,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  tituloBarra: { flex: 1, alignItems: 'center' },
  pilulaAcao: {
    width: 48,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.elevado,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  pilulaTitulo: {
    maxWidth: '100%',
    paddingVertical: espaco.sm,
    paddingHorizontal: espaco.lg,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.elevado,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  corpo: { flex: 1 },
  rodape: { position: 'absolute', left: espaco.md, right: espaco.md, bottom: espaco.md },
  barraVidro: { position: 'absolute', top: 0, left: 0, right: 0 },
  // Translúcida: a cor de fundo com transparência e, na web, o desfoque do que passa por baixo.
  fundoVidro: {
    backgroundColor: translucida(cores.fundo),
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(18px)' } as object) : {}),
  },
  conteudoComVidro: { paddingTop: 72 },
  semVoltar: { width: 40 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: espaco.md },
  cabecalhoComCapa: { flexDirection: 'column' },
  titulos: { flex: 1, gap: 2 },
  titulosComCapa: { alignItems: 'center', alignSelf: 'stretch' },
  centro: { textAlign: 'center' },
  capa: { alignItems: 'center', height: ALTURA_CAPA, justifyContent: 'center' },
  imagemCapa: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: cores.destaque,
    backgroundColor: cores.elevado,
  },
  semImagem: { alignItems: 'center', justifyContent: 'center', backgroundColor: cores.destaqueFundo },
  inicial: { fontSize: 48, lineHeight: 56 },
  voltar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.elevado,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
