import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Avisos } from '../componentes/Avisos';
import { sessao } from '../sessao/sessao';
import { fontesDoApp } from '../tema/fontes';
import { carregarPreferenciaTema, useModoTema } from '../tema/preferencia';
import { aplicarModo, cores } from '../tema/tokens';

void SplashScreen.preventAutoHideAsync();

export default function LayoutRaiz() {
  const [fontesCarregadas, erroFontes] = useFonts(fontesDoApp);
  const [sessaoPronta, setSessaoPronta] = useState(false);
  const [temaPronto, setTemaPronto] = useState(false);
  const modo = useModoTema();

  // Restaura a sessão pelo refresh token guardado antes de decidir a primeira tela.
  useEffect(() => {
    void sessao.renovar().finally(() => setSessaoPronta(true));
    void carregarPreferenciaTema().finally(() => setTemaPronto(true));
  }, []);

  // A paleta muda antes de desenhar as telas; a chave do Stack remonta tudo no modo novo.
  aplicarModo(modo);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(cores.fundo).catch(() => null);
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
        <Stack
          key={modo}
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: cores.fundo },
            // Telas novas deslizam da direita, e voltar com o gesto de arrastar da borda funciona.
            animation: 'slide_from_right',
            gestureEnabled: true,
          }}
        />
        <Avisos />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
