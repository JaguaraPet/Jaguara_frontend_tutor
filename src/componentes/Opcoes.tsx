import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { alvoToqueMinimo, cores, espaco, raio } from '../tema/tokens';
import { criarEstilos } from '../tema/estilos';
import { Texto } from './Texto';

interface Props<T extends string> {
  rotulo: string;
  /** `antes`: foto ou ícone antes do nome (a foto do pet, por exemplo). */
  opcoes: { valor: T; rotulo: string; antes?: ReactNode }[];
  valor: T | '';
  aoMudar: (valor: T) => void;
}

/** Escolha única em botões (pet, tipo, dia), anunciada como grupo de opções (WCAG 4.1.2). */
export function Opcoes<T extends string>({ rotulo, opcoes, valor, aoMudar }: Props<T>) {
  return (
    <View style={estilos.grupo} accessibilityRole="radiogroup" accessibilityLabel={rotulo}>
      {opcoes.map((o) => {
        const escolhida = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="radio"
            accessibilityLabel={o.rotulo}
            accessibilityState={{ checked: escolhida }}
            onPress={() => aoMudar(o.valor)}
            style={({ pressed }) => [
              estilos.opcao,
              !!o.antes && estilos.comImagem,
              escolhida && estilos.escolhida,
              pressed && estilos.pressionada,
            ]}
          >
            {o.antes}
            <Texto negrito={escolhida} cor={escolhida ? cores.sobrePrimaria : cores.texto}>
              {o.rotulo}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = criarEstilos(() => ({
  grupo: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
  opcao: {
    minHeight: alvoToqueMinimo,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.sm,
    justifyContent: 'center',
    paddingHorizontal: espaco.md,
    borderWidth: 1,
    borderColor: cores.textoSecundario,
    borderRadius: raio.pilula,
    backgroundColor: cores.elevado,
  },
  // Com foto, o círculo encosta mais na borda esquerda da pílula.
  comImagem: { paddingLeft: espaco.xs },
  escolhida: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  pressionada: { transform: [{ scale: 0.96 }] },
}));
