import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { createContext, useContext, useEffect, useState } from 'react';
import type { ComponentProps } from 'react';
import { Animated, Platform, Pressable, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { criarEstilos } from '../tema/estilos';
import { familiaPorPeso } from '../tema/fontes';
import { cores, espaco } from '../tema/tokens';
import { Texto } from './Texto';

type NomeIcone = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** As telas das abas ficam sob a dock: o fim da rolagem ganha espaço para ela. */
export const DentroDaDock = createContext(false);
export const useDentroDaDock = () => useContext(DentroDaDock);

/**
 * Telas fora das abas que também mostram a dock (DockGlobal): ganham o espaço no fim da rolagem,
 * mas continuam com o voltar (diferente das abas, que são o começo da navegação).
 */
export const ComDockGlobal = createContext(false);
export const useComDockGlobal = () => useContext(ComDockGlobal);

/** Altura da dock somada à margem de baixo, para o espaço no fim das telas. */
export const ESPACO_DA_DOCK = 104;

/** "#FAF6EC" -> "#FAF6ECE0" (88% opaca), para o vidro. */
const translucida = (cor: string) => (/^#[0-9a-f]{6}$/i.test(cor) ? `${cor}E0` : cor);

/** Uma aba da dock: nome da rota, título e ícone. */
export interface AbaDaDock {
  chave: string;
  titulo: string;
  icone: NomeIcone;
}

/**
 * Dock das abas: uma barra flutuante de vidro, com cantos arredondados e sombra, acima da borda
 * da tela. A aba ativa ganha uma pílula que desliza até ela. Cada aba mostra ícone e nome.
 */
export function Dock({ state, descriptors, emitter, navigateToTab, icones }: BottomTabBarProps & { icones: Record<string, NomeIcone> }) {
  const abas = state.routes.map((rota) => {
    const { options } = descriptors[rota.key];
    return {
      chave: rota.key,
      titulo: typeof options.title === 'string' ? options.title : rota.name,
      icone: icones[rota.name] ?? ('circle-outline' as NomeIcone),
      rotuloAcessivel: options.tabBarAccessibilityLabel,
    };
  });
  return (
    <DockVisual
      abas={abas}
      ativa={state.index}
      aoTocar={(i) => {
        const rota = state.routes[i];
        const evento = emitter.emit({ type: 'tabPress', target: rota.key, canPreventDefault: true });
        if (state.index !== i && !evento.defaultPrevented) navigateToTab(rota.key);
      }}
      aoSegurar={(i) => emitter.emit({ type: 'tabLongPress', target: state.routes[i].key })}
    />
  );
}

/**
 * O desenho da dock, sem depender das abas: as abas usam com a navegação delas e as outras telas
 * (DockGlobal) com a aba da seção em que a pessoa está.
 */
export function DockVisual({
  abas,
  ativa,
  aoTocar,
  aoSegurar,
}: {
  abas: (AbaDaDock & { rotuloAcessivel?: string })[];
  /** Índice da aba destacada; -1 para nenhuma. */
  ativa: number;
  aoTocar: (indice: number) => void;
  aoSegurar?: (indice: number) => void;
}) {
  const margem = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const [largura, setLargura] = useState(0);
  const [posicao] = useState(() => new Animated.Value(Math.max(ativa, 0)));
  const quantidade = abas.length;

  useEffect(() => {
    if (ativa < 0) return;
    Animated.spring(posicao, { toValue: ativa, useNativeDriver: true, friction: 9, tension: 80 }).start();
  }, [ativa, posicao]);

  const larguraDaAba = largura / quantidade;

  return (
    <View pointerEvents="box-none" style={[estilos.area, { paddingBottom: Math.max(margem, espaco.sm) + espaco.xs }]}>
      <View
        style={estilos.dock}
        accessibilityRole="tablist"
        // A largura útil desconta o respiro (4 de cada lado) e a borda (1 de cada lado).
        onLayout={(e) => setLargura(e.nativeEvent.layout.width - 10)}
      >
        {largura > 0 && ativa >= 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              estilos.indicador,
              {
                width: larguraDaAba - 6,
                transform: [
                  { translateX: Animated.add(Animated.multiply(posicao, larguraDaAba), 3) },
                ],
              },
            ]}
          />
        )}
        {abas.map((aba, i) => {
          const eAtiva = ativa === i;
          return (
            <Pressable
              key={aba.chave}
              accessibilityRole="tab"
              accessibilityState={{ selected: eAtiva }}
              accessibilityLabel={aba.rotuloAcessivel ?? aba.titulo}
              onPress={() => aoTocar(i)}
              onLongPress={aoSegurar ? () => aoSegurar(i) : undefined}
              style={({ pressed }) => [estilos.aba, pressed && { transform: [{ scale: 0.94 }] }]}
            >
              <MaterialCommunityIcons
                name={eAtiva ? aba.icone : (`${aba.icone}-outline` as NomeIcone)}
                size={24}
                color={eAtiva ? cores.destaque : cores.textoSecundario}
              />
              <Texto
                numberOfLines={1}
                style={[estilos.rotulo, { color: eAtiva ? cores.texto : cores.textoSecundario, fontFamily: familiaPorPeso(eAtiva ? '700' : '600') }]}
              >
                {aba.titulo}
              </Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const estilos = criarEstilos(() => ({
  area: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: espaco.md },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 66,
    paddingHorizontal: 4,
    borderRadius: 33,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: translucida(cores.barra),
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(18px)' } as object) : {}),
  },
  indicador: {
    position: 'absolute',
    left: 4,
    top: 5,
    bottom: 5,
    // Cantos menos redondos que a dock: o nome da aba fica embaixo, onde um círculo já fecharia.
    borderRadius: 22,
    backgroundColor: cores.destaqueFundo,
    borderWidth: 1,
    borderColor: cores.destaqueBorda,
  },
  aba: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1, height: '100%' },
  rotulo: { fontSize: 11 },
}));
