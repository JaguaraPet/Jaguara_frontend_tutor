import { View } from 'react-native';
import { criarEstilos } from '../tema/estilos';
import { cores } from '../tema/tokens';
import { Texto } from './Texto';

interface Props {
  feitos: number;
  total: number;
  tamanho?: number;
  /** Texto para o leitor de tela; o padrão é "3 de 5 cuidados feitos hoje". */
  rotulo?: string;
}

/**
 * Anel de progresso do dia ("3 de 5"), feito com duas metades que giram, sem biblioteca de
 * gráficos. A cor do anel é a de destaque; o que falta fica na cor da superfície.
 */
export function AnelProgresso({ feitos, total, tamanho = 56, rotulo }: Props) {
  const fracao = total > 0 ? Math.min(1, feitos / total) : 0;
  const graus = fracao * 360;
  const espessura = Math.max(5, Math.round(tamanho / 9));
  const base = { width: tamanho, height: tamanho, borderRadius: tamanho / 2, borderWidth: espessura };
  // Cada metade mostra até 180 graus: a direita enche primeiro, depois a esquerda.
  const direita = Math.min(graus, 180);
  const esquerda = Math.max(graus - 180, 0);
  const metade = (rotacao: number, lado: 'direita' | 'esquerda') => (
    <View style={[estilos.janela, { width: tamanho / 2, height: tamanho }, lado === 'direita' ? { right: 0 } : { left: 0 }]}>
      <View
        style={[
          base,
          estilos.arco,
          lado === 'direita'
            ? { right: 0, borderLeftColor: 'transparent', borderBottomColor: 'transparent', transform: [{ rotate: `${rotacao - 135}deg` }] }
            : { left: 0, borderRightColor: 'transparent', borderTopColor: 'transparent', transform: [{ rotate: `${rotacao - 135}deg` }] },
        ]}
      />
    </View>
  );
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={rotulo ?? `${feitos} de ${total} cuidados feitos hoje`}
      accessibilityValue={{ min: 0, max: total, now: feitos }}
      style={{ width: tamanho, height: tamanho }}
    >
      <View style={[base, estilos.trilho]} />
      {direita > 0 && metade(direita, 'direita')}
      {esquerda > 0 && metade(esquerda, 'esquerda')}
      <View style={[estilos.centro, { width: tamanho, height: tamanho }]}>
        <Texto negrito style={{ fontSize: Math.round(tamanho / 3.6) }}>
          {feitos}/{total}
        </Texto>
      </View>
    </View>
  );
}

const estilos = criarEstilos(() => ({
  trilho: { position: 'absolute', borderColor: cores.superficie },
  janela: { position: 'absolute', top: 0, overflow: 'hidden' },
  arco: { position: 'absolute', top: 0, borderColor: cores.destaque },
  centro: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
}));
