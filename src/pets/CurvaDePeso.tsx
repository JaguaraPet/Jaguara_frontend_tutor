import { useState } from 'react';
import { View } from 'react-native';
import { Texto } from '../componentes';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';
import { dataBr } from './formulario';

export interface PontoDePeso {
  data: string;
  pesoKg: number;
  /** EMPRESA: a clínica pesou no atendimento (ponto em outra cor). */
  origem?: 'FAMILIA' | 'EMPRESA';
}

/** Cor do ponto: família no verde-azulado, clínica no âmbar. */
export const corDaOrigem = (origem?: 'FAMILIA' | 'EMPRESA') => (origem === 'EMPRESA' ? cores.destaque : cores.secundaria);

const ALTURA = 168;
const MARGEM = 14;
const ESPESSURA = 3;

/** "4.25" para "4,25". */
export const kg = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`;

/**
 * Pontos do gráfico: o tempo no eixo de baixo (proporcional às datas, para um mês sem pesagem
 * aparecer como um trecho mais longo) e o peso no eixo do lado, com folga em cima e embaixo.
 */
export function pontosDaCurva(pesos: PontoDePeso[], largura: number, altura = ALTURA) {
  if (pesos.length === 0 || largura <= 0) return { pontos: [], minimo: 0, maximo: 0 };
  const tempos = pesos.map((p) => Date.parse(p.data));
  const valores = pesos.map((p) => p.pesoKg);
  const menorPeso = Math.min(...valores);
  const maiorPeso = Math.max(...valores);
  // Folga de 10% (ou meio quilo, se o peso não mudou) para a linha não colar na borda.
  const folga = Math.max((maiorPeso - menorPeso) * 0.1, maiorPeso === menorPeso ? Math.max(0.5, maiorPeso * 0.05) : 0);
  const minimo = Math.max(0, menorPeso - folga);
  const maximo = maiorPeso + folga;
  const inicio = Math.min(...tempos);
  const fim = Math.max(...tempos);
  const util = { largura: largura - 2 * MARGEM, altura: altura - 2 * MARGEM };
  const pontos = pesos.map((p, i) => ({
    ...p,
    x: MARGEM + (fim === inicio ? util.largura / 2 : ((tempos[i] - inicio) / (fim - inicio)) * util.largura),
    y: MARGEM + (1 - (p.pesoKg - minimo) / (maximo - minimo)) * util.altura,
  }));
  return { pontos, minimo, maximo };
}

/**
 * Curva de peso do pet, desenhada com componentes simples (sem biblioteca de gráfico): um traço
 * entre cada pesagem e um ponto em cada uma, com o mais recente em destaque. Para quem usa leitor
 * de tela, o gráfico vira uma frase com o primeiro e o último peso.
 */
export function CurvaDePeso({ pesos }: { pesos: PontoDePeso[] }) {
  const [largura, setLargura] = useState(0);
  const { pontos, minimo, maximo } = pontosDaCurva(pesos, largura);
  const primeiro = pesos[0];
  const ultimo = pesos[pesos.length - 1];
  const naClinica = pesos.filter((p) => p.origem === 'EMPRESA').length;
  const resumo =
    primeiro && ultimo
      ? `Curva de peso: ${kg(primeiro.pesoKg)} em ${dataBr(primeiro.data)} e ${kg(ultimo.pesoKg)} em ${dataBr(ultimo.data)}, em ${pesos.length} ${pesos.length === 1 ? 'pesagem' : 'pesagens'}${naClinica ? `, ${naClinica} na clínica` : ''}.`
      : 'Curva de peso sem pesagens.';

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={resumo} style={estilos.caixa}>
      <View style={estilos.eixo}>
        <Texto variante="legenda">{kg(Math.round(maximo * 10) / 10)}</Texto>
        <Texto variante="legenda">{kg(Math.round(minimo * 10) / 10)}</Texto>
      </View>
      <View style={estilos.area} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
        {/* Linhas de guia: topo, meio e base. */}
        {[0, 0.5, 1].map((f) => (
          <View key={f} style={[estilos.guia, { top: MARGEM + f * (ALTURA - 2 * MARGEM) }]} />
        ))}
        {pontos.slice(1).map((b, i) => {
          const a = pontos[i];
          const comprimento = Math.hypot(b.x - a.x, b.y - a.y);
          const angulo = Math.atan2(b.y - a.y, b.x - a.x);
          return (
            <View
              key={`t${b.data}`}
              style={[
                estilos.traco,
                {
                  width: comprimento,
                  left: (a.x + b.x) / 2 - comprimento / 2,
                  top: (a.y + b.y) / 2 - ESPESSURA / 2,
                  transform: [{ rotate: `${angulo}rad` }],
                },
              ]}
            />
          );
        })}
        {pontos.map((p, i) => {
          const atual = i === pontos.length - 1;
          const tamanho = atual ? 15 : 10;
          return (
            <View
              key={p.data}
              style={[
                estilos.ponto,
                atual && estilos.pontoAtual,
                {
                  backgroundColor: corDaOrigem(p.origem),
                  width: tamanho,
                  height: tamanho,
                  borderRadius: tamanho / 2,
                  left: p.x - tamanho / 2,
                  top: p.y - tamanho / 2,
                },
              ]}
            />
          );
        })}
      </View>
      {primeiro && ultimo && (
        <View style={estilos.datas}>
          <Texto variante="legenda">{dataBr(primeiro.data).slice(0, 5)}</Texto>
          {pesos.length > 1 && <Texto variante="legenda">{dataBr(ultimo.data).slice(0, 5)}</Texto>}
        </View>
      )}
      {/* Legenda das cores: só aparece quando a clínica também pesou. */}
      {pesos.some((p) => p.origem === 'EMPRESA') && (
        <View style={estilos.legenda}>
          {(['FAMILIA', 'EMPRESA'] as const).map((o) => (
            <View key={o} style={estilos.itemLegenda}>
              <View style={[estilos.bolinha, { backgroundColor: corDaOrigem(o) }]} />
              <Texto variante="legenda">{o === 'EMPRESA' ? 'Pesado na clínica' : 'Pesado pela família'}</Texto>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const estilos = criarEstilos(() => ({
  caixa: { alignSelf: 'stretch', gap: espaco.xs },
  eixo: {
    position: 'absolute',
    left: 0,
    top: MARGEM - 8,
    height: ALTURA - 2 * MARGEM + 16,
    justifyContent: 'space-between',
    zIndex: 1,
  },
  area: { height: ALTURA, marginLeft: 56, overflow: 'hidden' },
  guia: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: cores.borda },
  traco: { position: 'absolute', height: ESPESSURA, borderRadius: ESPESSURA, backgroundColor: cores.secundaria },
  ponto: { position: 'absolute', borderWidth: 2, borderColor: cores.elevado },
  pontoAtual: { borderWidth: 3, borderColor: cores.primaria },
  legenda: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.md, marginLeft: 56 },
  itemLegenda: { flexDirection: 'row', alignItems: 'center', gap: espaco.xs },
  bolinha: { width: 10, height: 10, borderRadius: 5 },
  datas: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: 56 },
}));
