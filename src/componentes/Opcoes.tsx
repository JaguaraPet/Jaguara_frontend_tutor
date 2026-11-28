import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { alvoToqueMinimo, cores, espaco, raio } from '../tema/tokens';
import { criarEstilos } from '../tema/estilos';
import { Icone } from './Icone';
import { Texto } from './Texto';

interface Props<T extends string> {
  rotulo: string;
  /** `antes`: foto ou ícone antes do nome (a foto do pet, por exemplo). */
  opcoes: { valor: T; rotulo: string; antes?: ReactNode }[];
  valor: T | '';
  aoMudar: (valor: T) => void;
  /** Botões do mesmo tamanho, em colunas iguais (ex.: 2), em vez de cada um do tamanho do texto. */
  colunas?: number;
}

/** Largura de cada botão em colunas iguais, com um respiro de 2% entre eles. */
const larguraDaColuna = (colunas?: number) =>
  colunas ? ({ width: `${(100 - (colunas - 1) * 2) / colunas}%` } as const) : undefined;

/** Escolha única em botões (pet, tipo, dia), anunciada como grupo de opções (WCAG 4.1.2). */
export function Opcoes<T extends string>({ rotulo, opcoes, valor, aoMudar, colunas }: Props<T>) {
  return (
    <View style={[estilos.grupo, !!colunas && estilos.emColunas]} accessibilityRole="radiogroup" accessibilityLabel={rotulo}>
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
              larguraDaColuna(colunas),
              !!colunas && estilos.emGrade,
              !!o.antes && estilos.comImagem,
              escolhida && estilos.escolhida,
              pressed && estilos.pressionada,
            ]}
          >
            {o.antes}
            <Texto negrito={escolhida} cor={escolhida ? cores.sobrePrimaria : cores.texto} style={colunas ? estilos.textoEmGrade : undefined}>
              {o.rotulo}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Escolha de várias opções em botões (no celular e por e-mail; 1 dia antes e na hora), anunciada
 * como caixas de marcar. A marcada ganha o fundo de destaque e um visto.
 */
export function OpcoesMultiplas<T extends string>({
  rotulo,
  opcoes,
  valores,
  aoMudar,
  colunas,
  todos,
}: {
  rotulo: string;
  opcoes: { valor: T; rotulo: string }[];
  valores: T[];
  aoMudar: (valores: T[]) => void;
  colunas?: number;
  /** Mostra "Marcar todos" / "Desmarcar todos" acima das opções. */
  todos?: boolean;
}) {
  const tudoMarcado = opcoes.every((o) => valores.includes(o.valor));
  return (
    <View style={estilos.comTodos}>
      {todos && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tudoMarcado ? `Desmarcar todos: ${rotulo}` : `Marcar todos: ${rotulo}`}
          onPress={() => aoMudar(tudoMarcado ? [] : opcoes.map((o) => o.valor))}
          hitSlop={8}
          style={({ pressed }) => [estilos.todos, pressed && estilos.pressionada]}
        >
          <Icone nome={tudoMarcado ? 'checkbox-blank-outline' : 'checkbox-multiple-marked-outline'} tamanho={18} cor={cores.secundaria} />
          <Texto variante="legenda" negrito cor={cores.secundaria}>
            {tudoMarcado ? 'Desmarcar todos' : 'Marcar todos'}
          </Texto>
        </Pressable>
      )}
    <View style={[estilos.grupo, !!colunas && estilos.emColunas]} accessibilityLabel={rotulo}>
      {opcoes.map((o) => {
        const marcada = valores.includes(o.valor);
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="checkbox"
            accessibilityLabel={o.rotulo}
            accessibilityState={{ checked: marcada }}
            onPress={() => aoMudar(marcada ? valores.filter((v) => v !== o.valor) : [...valores, o.valor])}
            style={({ pressed }) => [
              estilos.opcao,
              larguraDaColuna(colunas),
              !!colunas && estilos.emGrade,
              marcada && estilos.escolhida,
              pressed && estilos.pressionada,
            ]}
          >
            {marcada && <Icone nome="check" tamanho={16} cor={cores.sobrePrimaria} />}
            <Texto negrito={marcada} cor={marcada ? cores.sobrePrimaria : cores.texto} style={colunas ? estilos.textoEmGrade : undefined}>
              {o.rotulo}
            </Texto>
          </Pressable>
        );
      })}
    </View>
    </View>
  );
}

const estilos = criarEstilos(() => ({
  grupo: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
  emColunas: { columnGap: 0, rowGap: espaco.sm, justifyContent: 'space-between' },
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
  // Em colunas o texto pode ocupar duas linhas: cantos arredondados (não pílula) e texto no meio.
  emGrade: { borderRadius: 14, paddingVertical: espaco.sm, flexShrink: 1 },
  textoEmGrade: { textAlign: 'center', flexShrink: 1 },
  comTodos: { gap: espaco.sm },
  todos: { flexDirection: 'row', alignItems: 'center', gap: espaco.xs, alignSelf: 'flex-end', minHeight: 32 },
  // Com foto, o círculo encosta mais na borda esquerda da pílula.
  comImagem: { paddingLeft: espaco.xs },
  escolhida: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  pressionada: { transform: [{ scale: 0.96 }] },
}));
