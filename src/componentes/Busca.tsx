import { useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { criarEstilos } from '../tema/estilos';
import { familiaPorPeso } from '../tema/fontes';
import { cores, espaco } from '../tema/tokens';
import { Icone } from './Icone';
import { Texto } from './Texto';

interface Props {
  rotulo: string;
  valor: string;
  aoMudar: (texto: string) => void;
  aoBuscar: () => void;
  placeholder?: string;
}

/** Campo de busca em pílula, com a lupa e o Buscar dentro dela, como nos apps nativos. */
export function Busca({ rotulo, valor, aoMudar, aoBuscar, placeholder }: Props) {
  const [focado, setFocado] = useState(false);
  return (
    <View style={[estilos.pilula, focado && estilos.pilulaFocada]}>
      <Icone nome="magnify" tamanho={22} cor={cores.textoSecundario} />
      <TextInput
        accessibilityLabel={rotulo}
        onFocus={() => setFocado(true)}
        onBlur={() => setFocado(false)}
        value={valor}
        onChangeText={aoMudar}
        placeholder={placeholder ?? rotulo}
        placeholderTextColor={cores.textoSecundario}
        returnKeyType="search"
        onSubmitEditing={aoBuscar}
        style={estilos.entrada}
      />
      <Pressable
        accessibilityRole="button"
        onPress={aoBuscar}
        style={({ pressed }) => [estilos.buscar, pressed && { transform: [{ scale: 0.95 }] }]}
      >
        <Texto negrito cor={cores.sobrePrimaria}>
          Buscar
        </Texto>
      </Pressable>
    </View>
  );
}

const estilos = criarEstilos(() => ({
  pilula: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.sm,
    height: 54,
    paddingLeft: espaco.lg,
    paddingRight: 5,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.elevado,
  },
  pilulaFocada: { borderColor: cores.destaque },
  entrada: {
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
    flex: 1, minWidth: 0, height: '100%', fontSize: 16, fontFamily: familiaPorPeso('400'), color: cores.texto },
  buscar: {
    height: 44,
    paddingHorizontal: espaco.lg,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.primaria,
  },
}));
