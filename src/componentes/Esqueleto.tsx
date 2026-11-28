import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco, raio } from '../tema/tokens';

interface Props {
  /** O que está carregando, para o leitor de tela ("Carregando os pets"). */
  rotulo: string;
  /** Quantos cartões de mentira mostrar. */
  linhas?: number;
}

/**
 * Esqueleto de carregamento: cartões cinza com o formato do conteúdo, pulsando devagar, no lugar
 * da rodinha. Quem pede menos movimento no sistema vê os cartões parados.
 */
export function Esqueleto({ rotulo, linhas = 3 }: Props) {
  const [opacidade] = useState(() => new Animated.Value(0.55));

  useEffect(() => {
    let laco: Animated.CompositeAnimation | null = null;
    let ativo = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduzir) => {
        if (!ativo || reduzir) return;
        laco = Animated.loop(
          Animated.sequence([
            Animated.timing(opacidade, { toValue: 1, duration: 700, useNativeDriver: true }),
            Animated.timing(opacidade, { toValue: 0.55, duration: 700, useNativeDriver: true }),
          ]),
        );
        laco.start();
      });
    return () => {
      ativo = false;
      laco?.stop();
    };
  }, [opacidade]);

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={rotulo} style={estilos.lista}>
      {Array.from({ length: linhas }, (_, i) => (
        <Animated.View key={i} style={[estilos.cartao, { opacity: opacidade }]}>
          <View style={estilos.circulo} />
          <View style={estilos.textos}>
            <View style={[estilos.barra, { width: i % 2 ? '55%' : '70%' }]} />
            <View style={[estilos.barra, estilos.barraFina, { width: i % 2 ? '80%' : '45%' }]} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

const estilos = criarEstilos(() => ({
  lista: { gap: espaco.sm, alignSelf: 'stretch' },
  cartao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.md,
    padding: espaco.lg,
    borderRadius: raio.cartao,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.cartao,
  },
  circulo: { width: 44, height: 44, borderRadius: 22, backgroundColor: cores.superficie },
  textos: { flex: 1, gap: espaco.sm },
  barra: { height: 14, borderRadius: 7, backgroundColor: cores.superficie },
  barraFina: { height: 10 },
}));
