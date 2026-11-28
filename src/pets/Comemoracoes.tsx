import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Image, Platform, Share, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import type { components } from '../api/esquema';
import { Botao, RolagemLateral, Texto } from '../componentes';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco, raio } from '../tema/tokens';
import { FotoPet } from './FotoPet';

type Celebracao = NonNullable<components['schemas']['HojeTutor']['celebracoes']>[number];

const CANTO = require('../../assets/images/onca-canto.png');
const FUNDO = require('../../assets/images/onca-fundo-escuro.png');

/** Cores fixas da imagem dos stories: fica igual no modo claro e no escuro. */
const HISTORIA = { fundo: '#1A3826', texto: '#FBF5E6', destaque: '#F5B700', suave: '#CFE3D2' };

const anos = (n: number) => `${n} ${n === 1 ? 'ano' : 'anos'}`;

/** Título e mensagem para compartilhar de cada comemoração. */
export function textoDaComemoracao(c: Celebracao) {
  if (c.tipo === 'ANIVERSARIO') {
    return {
      chamada: 'Hoje é dia de festa',
      destaque: `${c.petNome} faz ${anos(c.anos)}`,
      titulo: `Hoje é aniversário de ${c.petNome}!`,
      detalhe: `${c.petNome} faz ${anos(c.anos)} hoje.`,
      mensagem: `Hoje ${c.petNome} faz ${anos(c.anos)}! Parabéns pra essa companhia que deixa tudo melhor. #Jaguara`,
    };
  }
  return {
    chamada: 'Aniversário no Jaguara',
    destaque: `${anos(c.anos)} com ${c.petNome}`,
    titulo: `${anos(c.anos)} de ${c.petNome} no Jaguara`,
    detalhe: `Há ${anos(c.anos)} vocês cuidam de ${c.petNome} por aqui.`,
    mensagem: `Faz ${anos(c.anos)} que cuido de ${c.petNome} com o Jaguara: vacinas, rotina e tudo no mesmo lugar. #Jaguara`,
  };
}

interface Props {
  celebracoes: Celebracao[];
  /** Fotos dos pets, para o destaque mostrar quem faz aniversário. */
  fotos?: Record<string, string | null | undefined>;
}

/**
 * Destaque de aniversário na tela Hoje (identidade Selvagem): a foto do pet, um pedaço de
 * pelagem de onça no canto e os atalhos para compartilhar e para o álbum.
 */
export function Comemoracoes({ celebracoes, fotos = {} }: Props) {
  const [largura, setLargura] = useState(0);
  /** A comemoração sendo transformada em imagem para os stories. */
  const [historia, setHistoria] = useState<Celebracao | null>(null);
  const [gerando, setGerando] = useState(false);
  const imagem = useRef<ComponentRef<typeof View>>(null);
  if (celebracoes.length === 0) return null;

  // No celular, compartilha uma imagem vertical (9:16), que o Instagram e o WhatsApp aceitam
  // nos stories e no status; no navegador, o texto.
  async function compartilhar(c: Celebracao) {
    const t = textoDaComemoracao(c);
    if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync().catch(() => false))) {
      void Share.share({ message: t.mensagem });
      return;
    }
    setGerando(true);
    setHistoria(c);
  }

  async function imagemPronta() {
    const c = historia;
    if (!c || !imagem.current) return;
    try {
      // Espera a foto do pet carregar antes de fotografar o cartão.
      await new Promise((r) => setTimeout(r, 350));
      const uri = await captureRef(imagem, { format: 'png', quality: 1, width: 1080, height: 1920 });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: textoDaComemoracao(c).titulo, UTI: 'public.png' });
    } catch {
      void Share.share({ message: textoDaComemoracao(c).mensagem });
    } finally {
      setGerando(false);
      setHistoria(null);
    }
  }

  const cartao = (c: Celebracao) => {
    const t = textoDaComemoracao(c);
    return (
      <View key={`${c.petId}-${c.tipo}`} style={[estilos.cartao, celebracoes.length > 1 && { width: largura * 0.86 }]}>
        <Image source={CANTO} style={estilos.canto} accessibilityElementsHidden importantForAccessibility="no" />
        <View style={estilos.topo} accessible accessibilityLabel={`${t.titulo} ${t.detalhe}`}>
          <View style={estilos.foto}>
            <FotoPet petId={c.petId} nome={c.petNome} fotoUrl={fotos[c.petId] ?? undefined} tamanho={58} />
          </View>
          <View style={estilos.textos}>
            <Texto variante="legenda" negrito cor={cores.destaque}>
              {t.chamada}
            </Texto>
            <Texto variante="titulo2" style={estilos.destaque}>
              {t.destaque}
            </Texto>
          </View>
        </View>
        <View style={estilos.acoes}>
          <Botao titulo="Compartilhar nos stories" icone="share-variant" carregando={gerando} onPress={() => void compartilhar(c)} />
          <Botao
            titulo="Ver o álbum"
            variante="secundaria"
            onPress={() => router.push({ pathname: '/pets/[petId]/album', params: { petId: c.petId } })}
          />
        </View>
      </View>
    );
  };

  // A imagem dos stories é desenhada fora da tela, só enquanto é gerada.
  const desenhoDaHistoria = historia && (
    <View style={estilos.foraDaTela} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View ref={imagem} testID="imagem-dos-stories" collapsable={false} style={estilos.historia} onLayout={() => void imagemPronta()}>
        <Image source={FUNDO} style={estilos.historiaFundo} resizeMode="cover" />
        <Image source={CANTO} style={estilos.historiaCanto} />
        <Texto negrito style={[estilos.historiaChamada, { color: HISTORIA.destaque }]}>
          {textoDaComemoracao(historia).chamada}
        </Texto>
        <View style={estilos.historiaFoto}>
          <FotoPet petId={historia.petId} nome={historia.petNome} fotoUrl={fotos[historia.petId] ?? undefined} tamanho={190} />
        </View>
        <Texto negrito style={[estilos.historiaTitulo, { color: HISTORIA.texto }]}>
          {textoDaComemoracao(historia).destaque}
        </Texto>
        <Texto style={[estilos.historiaDetalhe, { color: HISTORIA.suave }]}>{textoDaComemoracao(historia).detalhe}</Texto>
        <Texto negrito style={[estilos.historiaMarca, { color: HISTORIA.destaque }]}>
          Jaguara
        </Texto>
      </View>
    </View>
  );

  if (celebracoes.length === 1)
    return (
      <>
        {cartao(celebracoes[0])}
        {desenhoDaHistoria}
      </>
    );

  // Mais de uma festa no dia: os cartões passam de lado, para não empurrar o resto da tela.
  return (
    <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
      {desenhoDaHistoria}
      {largura > 0 && (
        <RolagemLateral
          snapToInterval={largura * 0.86 + espaco.md}
          decelerationRate="fast"
          contentContainerStyle={{ gap: espaco.md }}
          accessibilityLabel="Comemorações de hoje"
        >
          {celebracoes.map(cartao)}
        </RolagemLateral>
      )}
    </View>
  );
}

const estilos = criarEstilos(() => ({
  cartao: {
    backgroundColor: cores.destaqueFundo,
    borderWidth: 1,
    borderColor: cores.destaqueBorda,
    borderRadius: raio.cartao + 4,
    padding: espaco.lg,
    gap: espaco.md,
    overflow: 'hidden',
  },
  canto: { position: 'absolute', top: 0, right: 0, width: 110, height: 56 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.md, paddingRight: 56 },
  foto: { borderWidth: 3, borderColor: cores.primaria, borderRadius: 999 },
  textos: { flex: 1, gap: 2 },
  destaque: { fontSize: 22, lineHeight: 26 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm, alignItems: 'center' },
  foraDaTela: { position: 'absolute', left: -10000, top: 0, opacity: 1 },
  historia: {
    width: 360,
    height: 640,
    backgroundColor: HISTORIA.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaco.lg,
    padding: espaco.xl,
    overflow: 'hidden',
  },
  historiaFundo: { position: 'absolute', top: 0, left: 0, width: 360, height: 640, opacity: 0.35 },
  historiaCanto: { position: 'absolute', top: 0, right: 0, width: 220, height: 112 },
  historiaChamada: { fontSize: 18, letterSpacing: 1, textTransform: 'uppercase', textAlign: 'center' },
  historiaFoto: { borderWidth: 6, borderColor: HISTORIA.destaque, borderRadius: 999 },
  historiaTitulo: { fontSize: 38, lineHeight: 44, textAlign: 'center' },
  historiaDetalhe: { fontSize: 17, textAlign: 'center' },
  historiaMarca: { position: 'absolute', bottom: 40, fontSize: 22, letterSpacing: 2 },
}));
