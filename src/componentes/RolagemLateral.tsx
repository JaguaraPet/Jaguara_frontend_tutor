import { useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollViewProps } from 'react-native';
import { ScrollView, View } from 'react-native';
import { criarEstilos } from '../tema/estilos';
import { cores } from '../tema/tokens';

const FAIXAS = 8;
const LARGURA_FAIXA = 3;
const FOLGA = 4;

type Props = ScrollViewProps & {
  /** Cor de onde a lista está; o esmaecido vai até ela. Padrão: o fundo da tela. */
  corDoFundo?: string;
};

/** Esmaecido na borda, feito de faixas finas da cor do fundo, cada vez mais opacas. */
function Esmaecido({ lado, cor }: { lado: 'esquerda' | 'direita'; cor: string }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[estilos.esmaecido, lado === 'direita' ? estilos.direita : estilos.esquerda]}
    >
      {Array.from({ length: FAIXAS }, (_, i) => (
        <View key={i} style={{ width: LARGURA_FAIXA, backgroundColor: cor, opacity: ((i + 1) / FAIXAS) ** 1.6 * 0.95 }} />
      ))}
    </View>
  );
}

/**
 * Rolagem de lado (filtros, abas, opções, cartões): quando há mais coisa para um lado, a borda
 * esmaece de leve, indicando que dá para arrastar. Some quando se chega ao fim.
 */
export function RolagemLateral({ corDoFundo, onLayout, onContentSizeChange, onScroll, children, ...resto }: Props) {
  const [largura, setLargura] = useState(0);
  const [conteudo, setConteudo] = useState(0);
  const [trecho, setTrecho] = useState<'inicio' | 'meio' | 'fim'>('inicio');
  const cor = corDoFundo ?? cores.fundo;
  const cabe = largura === 0 || conteudo - largura <= FOLGA;
  const maisAEsquerda = !cabe && trecho !== 'inicio';
  const maisADireita = !cabe && trecho !== 'fim';

  return (
    <View style={estilos.area}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        {...resto}
        onLayout={(e) => {
          setLargura(e.nativeEvent.layout.width);
          onLayout?.(e);
        }}
        onContentSizeChange={(w, h) => {
          setConteudo(w);
          onContentSizeChange?.(w, h);
        }}
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
          // Só o que muda o esmaecido redesenha a lista: começo, meio ou fim.
          const x = e.nativeEvent.contentOffset.x;
          setTrecho(x <= FOLGA ? 'inicio' : conteudo - (x + largura) <= FOLGA ? 'fim' : 'meio');
          onScroll?.(e);
        }}
      >
        {children}
      </ScrollView>
      {maisAEsquerda && <Esmaecido lado="esquerda" cor={cor} />}
      {maisADireita && <Esmaecido lado="direita" cor={cor} />}
    </View>
  );
}

const estilos = criarEstilos(() => ({
  area: { position: 'relative' },
  esmaecido: { position: 'absolute', top: 0, bottom: 0, flexDirection: 'row' },
  direita: { right: 0 },
  esquerda: { left: 0, flexDirection: 'row-reverse' },
}));
