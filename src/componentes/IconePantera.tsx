import { View } from 'react-native';
import { cores } from '../tema/tokens';
import { Icone } from './Icone';

/**
 * Símbolo da Pantera, a assistente virtual: a pata do Jaguara com um brilho dourado no canto,
 * para a IA ter a cara da marca em vez de um ícone genérico de inteligência artificial.
 */
export function IconePantera({ tamanho = 24, cor = cores.texto }: { tamanho?: number; cor?: string }) {
  const brilho = Math.round(tamanho * 0.55);
  return (
    <View style={{ width: tamanho, height: tamanho }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icone nome="paw" tamanho={tamanho} cor={cor} />
      <View style={{ position: 'absolute', top: -Math.round(tamanho * 0.22), right: -Math.round(tamanho * 0.28) }}>
        <Icone nome="creation" tamanho={brilho} cor={cores.primaria} />
      </View>
    </View>
  );
}
