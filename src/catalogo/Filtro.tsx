import { Pressable } from 'react-native';
import type { NomeIcone } from '../componentes';
import { alvoToqueMinimo, cores, espaco, raio } from '../tema/tokens';
import { criarEstilos } from '../tema/estilos';
import { Icone, Texto } from '../componentes';

interface Props {
  rotulo: string;
  ativo: boolean;
  aoTocar: () => void;
  icone?: NomeIcone;
}

/** Filtro de categoria: o estado vem também do texto para o leitor de tela (UX-02, seção 6). */
export function Filtro({ rotulo, ativo, aoTocar, icone }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: ativo }}
      accessibilityLabel={`${rotulo}${ativo ? ', filtro ativo' : ''}`}
      onPress={aoTocar}
      style={({ pressed }) => [estilos.filtro, ativo && estilos.ativo, pressed && { transform: [{ scale: 0.96 }] }]}
    >
      {icone && <Icone nome={icone} tamanho={18} cor={ativo ? cores.sobrePrimaria : cores.secundaria} />}
      <Texto variante="legenda" negrito cor={ativo ? cores.sobrePrimaria : cores.texto}>
        {rotulo}
      </Texto>
    </Pressable>
  );
}

const estilos = criarEstilos(() => ({
  filtro: {
    minHeight: alvoToqueMinimo,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.xs,
    justifyContent: 'center',
    paddingHorizontal: espaco.lg,
    borderRadius: raio.pilula,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.elevado,
  },
  ativo: { backgroundColor: cores.primaria, borderColor: cores.primaria },
}));
