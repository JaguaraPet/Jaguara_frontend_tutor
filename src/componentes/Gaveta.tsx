import { useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';
import { Texto } from './Texto';

interface Props {
  aberta: boolean;
  titulo: string;
  aoFechar: () => void;
  children: ReactNode;
}

const NATIVO = Platform.OS !== 'web';
/** Quanto arrastar para baixo (ou a velocidade) para a gaveta fechar ao soltar. */
const ARRASTO_PARA_FECHAR = 100;
const VELOCIDADE_PARA_FECHAR = 0.8;

/**
 * Gaveta que sobe do rodapé, como nos apps nativos, para escolhas rápidas e formulários curtos.
 * O fundo escurece no lugar e só a gaveta sobe. Fecha tocando fora, no Voltar do Android ou
 * puxando a alça (ou o título) para baixo.
 */
export function Gaveta({ aberta, titulo, aoFechar, children }: Props) {
  const margem = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const { height: alturaDaTela } = useWindowDimensions();
  // Continua montada enquanto a gaveta desce, para a saída também ser animada.
  const [montada, setMontada] = useState(aberta);
  const [progresso] = useState(() => new Animated.Value(0));
  const [arrasto] = useState(() => new Animated.Value(0));
  if (aberta && !montada) setMontada(true);

  useEffect(() => {
    if (aberta) {
      arrasto.setValue(0);
      Animated.timing(progresso, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVO }).start();
      return;
    }
    Animated.timing(progresso, { toValue: 0, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: NATIVO }).start(
      ({ finished }) => {
        if (finished) setMontada(false);
      },
    );
  }, [aberta, progresso, arrasto]);

  const puxar = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
    onPanResponderMove: (_, g) => arrasto.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > ARRASTO_PARA_FECHAR || g.vy > VELOCIDADE_PARA_FECHAR) {
        aoFechar();
        return;
      }
      Animated.spring(arrasto, { toValue: 0, useNativeDriver: NATIVO, friction: 8, tension: 90, overshootClamping: true }).start();
    },
    onPanResponderTerminate: () => {
      Animated.spring(arrasto, { toValue: 0, useNativeDriver: NATIVO, friction: 8, tension: 90, overshootClamping: true }).start();
    },
  });

  const subida = progresso.interpolate({ inputRange: [0, 1], outputRange: [alturaDaTela, 0] });
  const deslocamento = Animated.add(subida, arrasto);
  // O véu clareia enquanto a gaveta é puxada para baixo.
  const veu = Animated.multiply(
    progresso,
    arrasto.interpolate({ inputRange: [0, 400], outputRange: [1, 0.3], extrapolate: 'clamp' }),
  );

  return (
    <Modal visible={montada} transparent animationType="none" onRequestClose={aoFechar}>
      <KeyboardAvoidingView style={estilos.area} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View pointerEvents="none" style={[estilos.veu, { opacity: veu }]} />
        <Pressable style={estilos.fora} accessibilityRole="button" accessibilityLabel="Fechar" onPress={aoFechar} />
        <Animated.View
          style={[estilos.gaveta, { paddingBottom: margem + espaco.lg, transform: [{ translateY: deslocamento }] }]}
          accessibilityViewIsModal
        >
          <View {...puxar.panHandlers} style={estilos.puxador}>
            <View style={estilos.alca} />
            <Texto variante="titulo2" accessibilityRole="header">
              {titulo}
            </Texto>
          </View>
          <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const estilos = criarEstilos(() => ({
  area: { flex: 1, justifyContent: 'flex-end' },
  veu: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: cores.veu },
  fora: { flex: 1 },
  gaveta: {
    maxHeight: '75%',
    paddingHorizontal: espaco.lg + 4,
    gap: espaco.md,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: cores.elevado,
  },
  // A área de puxar vai da alça ao título, para não exigir mira na barrinha.
  puxador: {
    paddingTop: espaco.sm,
    gap: espaco.md,
    ...(Platform.OS === 'web' ? ({ cursor: 'grab', touchAction: 'none', userSelect: 'none' } as object) : {}),
  },
  alca: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: cores.borda },
  conteudo: { gap: espaco.sm, paddingBottom: espaco.sm },
}));
