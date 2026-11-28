import { useContext, useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { criarEstilos } from '../tema/estilos';
import { espaco, raio } from '../tema/tokens';
import { Icone } from './Icone';
import { Texto } from './Texto';

type Tipo = 'sucesso' | 'erro' | 'info';
interface Aviso {
  id: number;
  texto: string;
  tipo: Tipo;
}

let proximo = 0;
let ouvinte: ((a: Aviso) => void) | null = null;

/**
 * Aviso curto que sobe do rodapé e some sozinho ("Remédio marcado"), no lugar das caixas fixas
 * na tela para confirmações rápidas. Funciona de qualquer tela; quem mostra é o <Avisos /> da raiz.
 */
export function avisar(texto: string, tipo: Tipo = 'sucesso') {
  proximo += 1;
  ouvinte?.({ id: proximo, texto, tipo });
}

/**
 * Cores fixas, iguais no claro e no escuro: fundo escuro com texto claro sempre tem contraste
 * (antes o fundo seguia a cor do texto do tema e, no escuro, ficava branco com letra branca).
 */
const FUNDO: Record<Tipo, string> = { sucesso: '#1F3B2A', erro: '#8C1D17', info: '#1E2B33' };
const TEXTO = '#FAF6EC';

const ICONE: Record<Tipo, 'check-circle' | 'alert-circle' | 'information'> = {
  sucesso: 'check-circle',
  erro: 'alert-circle',
  info: 'information',
};

/** Fica uma vez na raiz do app e mostra os avisos de avisar(). */
export function Avisos() {
  const [atual, setAtual] = useState<Aviso | null>(null);
  const [posicao] = useState(() => new Animated.Value(0));
  const margem = useContext(SafeAreaInsetsContext)?.bottom ?? 0;

  useEffect(() => {
    ouvinte = setAtual;
    return () => {
      ouvinte = null;
    };
  }, []);

  useEffect(() => {
    if (!atual) return;
    posicao.setValue(0);
    Animated.spring(posicao, { toValue: 1, useNativeDriver: true, friction: 8 }).start();
    const saida = setTimeout(() => {
      Animated.timing(posicao, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setAtual(null));
    }, 2800);
    return () => clearTimeout(saida);
  }, [atual, posicao]);

  if (!atual) return null;
  return (
    <View pointerEvents="none" style={[estilos.area, { bottom: margem + 96 }]}>
      <Animated.View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[
          estilos.aviso,
          { backgroundColor: FUNDO[atual.tipo] },
          {
            opacity: posicao,
            transform: [{ translateY: posicao.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
          },
        ]}
      >
        <Icone nome={ICONE[atual.tipo]} tamanho={20} cor={TEXTO} />
        <Texto cor={TEXTO} negrito style={estilos.texto}>
          {atual.texto}
        </Texto>
      </Animated.View>
    </View>
  );
}

const estilos = criarEstilos(() => ({
  area: { position: 'absolute', left: espaco.lg, right: espaco.lg, alignItems: 'center' },
  aviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.sm,
    maxWidth: 480,
    paddingVertical: espaco.md,
    paddingHorizontal: espaco.lg,
    borderRadius: raio.pilula,
    borderWidth: 1,
    borderColor: 'rgba(250, 246, 236, 0.18)',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  texto: { flexShrink: 1 },
}));
