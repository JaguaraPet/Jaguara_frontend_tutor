import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, render, screen } from '@testing-library/react-native';
import { Dimensions, Keyboard, Platform, StyleSheet, Text } from 'react-native';
import { Tela } from '.';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => false },
  useFocusEffect: jest.fn(),
  useGlobalSearchParams: () => ({}),
  usePathname: () => '/assistente',
}));

describe('Tela com o teclado do Android', () => {
  const original = Platform.OS;
  afterEach(() => {
    Platform.OS = original;
    jest.restoreAllMocks();
  });

  it('o rodapé fixo (o campo do chat) sobe acima do teclado e volta quando ele fecha', async () => {
    Platform.OS = 'android';
    const ouvintes: Record<string, ((e: unknown) => void)[]> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((nome: string, f: (e: unknown) => void) => {
      (ouvintes[nome] ??= []).push(f);
      return { remove: jest.fn() };
    }) as never);
    const avisar = (nome: string, e: unknown) => ouvintes[nome]?.forEach((f) => f(e));
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 400, height: 800, scale: 1, fontScale: 1 });
    await render(
      <Tela titulo="Pantera" rodape={<Text>campo do chat</Text>}>
        <Text>conversa</Text>
      </Tela>,
    );
    const rodape = () => screen.getByText('campo do chat').parent!;
    const fundo = () => StyleSheet.flatten(rodape().props.style as never) as { bottom: number };
    const antes = fundo().bottom;
    await act(async () => avisar('keyboardDidShow', { endCoordinates: { screenY: 500, height: 300 } }));
    expect(fundo().bottom).toBe(300 + 8);
    await act(async () => avisar('keyboardDidHide', {}));
    expect(fundo().bottom).toBe(antes);
  });
});
