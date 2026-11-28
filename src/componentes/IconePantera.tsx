import { View } from 'react-native';
import { cores } from '../tema/tokens';
import { Icone } from './Icone';
import { Texto } from './Texto';

/**
 * Símbolo da Pantera, a assistente virtual: a pata do Jaguara com "IA" pequeno ao lado, para ficar
 * claro de relance que é a inteligência artificial (e com a cara da marca, não um ícone genérico).
 */
export function IconePantera({
  tamanho = 24,
  cor = cores.texto,
  sigla = true,
}: {
  tamanho?: number;
  cor?: string;
  /** Mostra o "IA" ao lado da pata. */
  sigla?: boolean;
}) {
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icone nome="paw" tamanho={tamanho} cor={cor} />
      {sigla && (
        <Texto
          negrito
          cor={cores.destaque}
          style={{ fontSize: Math.max(10, Math.round(tamanho * 0.46)), lineHeight: Math.round(tamanho * 0.6), letterSpacing: 0.3 }}
        >
          IA
        </Texto>
      )}
    </View>
  );
}
