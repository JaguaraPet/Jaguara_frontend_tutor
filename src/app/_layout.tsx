import { Platform } from 'react-native';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Avisos } from '../componentes/Avisos';
import { ComDockGlobal } from '../componentes/Dock';
import { DockGlobal } from '../componentes/DockGlobal';
import { ContextoBarraDoApp } from '../componentes/Tela';
import type { BarraDoApp } from '../componentes/Tela';
import { AvatarDaConta, PilulaGlobal } from '../sessao/BarraGlobal';
import { mostraDockGlobal } from '../navegacao/abas';
import { sessao } from '../sessao/sessao';
import { fontesDoApp } from '../tema/fontes';
import { carregarPreferenciaTema, useModoTema } from '../tema/preferencia';
import { aplicarModo, cores } from '../tema/tokens';

void SplashScreen.preventAutoHideAsync();

/** A barra do topo do Início, repetida em todas as telas de quem está logado. */
const BARRA_DO_APP: BarraDoApp = {
  esquerda: () => <AvatarDaConta />,
  direita: (acao) => <PilulaGlobal acao={acao} />,
};

/** Telas de cadastro: abrem por cima, como janela, e fecham voltando para onde estavam. */
const CADASTROS = ['pets/novo', 'eventos/novo', 'solicitar/[servicoId]'];

export default function LayoutRaiz() {
  const [fontesCarregadas, erroFontes] = useFonts(fontesDoApp);
  const [sessaoPronta, setSessaoPronta] = useState(false);
  const [temaPronto, setTemaPronto] = useState(false);
  const modo = useModoTema();
  const caminho = usePathname();

  // Restaura a sessão pelo refresh token guardado antes de decidir a primeira tela.
  useEffect(() => {
    void sessao.renovar().finally(() => setSessaoPronta(true));
    void carregarPreferenciaTema().finally(() => setTemaPronto(true));
  }, []);

  // A paleta muda antes de desenhar as telas; a chave do Stack remonta tudo no modo novo.
  aplicarModo(modo);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(cores.fundo).catch(() => null);
    // No navegador (app web no celular), a página atrás das telas também segue o tema: a
    // transição deixa a tela meio transparente e mostrava o branco da página no modo escuro.
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.backgroundColor = cores.fundo;
      document.documentElement.style.colorScheme = modo === 'escuro' ? 'dark' : 'light';
      document.body.style.backgroundColor = cores.fundo;
      // No app instalado no iPhone, a barra de status (relógio, bateria e o recorte da câmera)
      // pinta com esta cor: igual ao fundo da tela, ela some atrás das letras certas para o tema.
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', cores.fundo));
    }
  }, [modo]);

  const pronto = (fontesCarregadas || !!erroFontes) && sessaoPronta && temaPronto;
  useEffect(() => {
    if (pronto) void SplashScreen.hideAsync();
  }, [pronto]);

  if (!pronto) return null;

  // A navegação pinta o fundo de cada tela com a cor do tema dela; sem isso aparecia um clarão
  // branco (ou preto) por meio segundo enquanto a próxima tela montava ou deslizava.
  const base = modo === 'escuro' ? DarkTheme : DefaultTheme;
  const temaNavegacao = {
    ...base,
    colors: {
      ...base.colors,
      background: cores.fundo,
      card: cores.fundo,
      text: cores.texto,
      border: cores.borda,
      primary: cores.destaque,
    },
  };

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: cores.fundo }}>
      <ThemeProvider value={temaNavegacao}>
        <StatusBar style={modo === 'escuro' ? 'light' : 'dark'} />
        <ContextoBarraDoApp.Provider value={BARRA_DO_APP}>
        <ComDockGlobal.Provider value={mostraDockGlobal(caminho)}>
        <Stack
          key={modo}
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: cores.fundo },
            // Telas novas deslizam da direita, e voltar com o gesto de arrastar da borda funciona.
            animation: 'slide_from_right',
            gestureEnabled: true,
          }}
        >
          {/* Cadastros abrem como janela que sobe de baixo (padrão de telas), mesmo com etapas. */}
          {CADASTROS.map((nome) => (
            <Stack.Screen key={nome} name={nome} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          ))}
        </Stack>
        </ComDockGlobal.Provider>
        </ContextoBarraDoApp.Provider>
        <DockGlobal />
        <Avisos />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
