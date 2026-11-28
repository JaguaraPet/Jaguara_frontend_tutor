import { View } from 'react-native';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';
import { Botao } from './Botao';
import { Icone } from './Icone';
import type { NomeIcone } from './Icone';
import { Texto } from './Texto';

interface Props {
  icone: NomeIcone;
  titulo: string;
  texto?: string;
  /** Convite para começar, como "Cadastrar pet". */
  acao?: { titulo: string; aoTocar: () => void };
}

/** Tela vazia com ilustração vetorial e um convite para começar, no lugar de uma frase solta. */
export function Vazio({ icone, titulo, texto, acao }: Props) {
  return (
    <View style={estilos.vazio}>
      <View style={estilos.desenho}>
        <View style={estilos.anel} />
        <Icone nome={icone} tamanho={44} cor={cores.secundaria} />
      </View>
      <Texto variante="titulo2" style={estilos.centro}>
        {titulo}
      </Texto>
      {texto && (
        <Texto cor={cores.textoSecundario} style={estilos.centro}>
          {texto}
        </Texto>
      )}
      {acao && <Botao titulo={acao.titulo} variante="secundaria" onPress={acao.aoTocar} />}
    </View>
  );
}

const estilos = criarEstilos(() => ({
  vazio: { alignItems: 'center', gap: espaco.sm, paddingVertical: espaco.xl, alignSelf: 'stretch' },
  desenho: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center', marginBottom: espaco.sm },
  anel: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: cores.destaqueFundo,
    borderWidth: 1,
    borderColor: cores.destaqueBorda,
  },
  centro: { textAlign: 'center' },
}));
