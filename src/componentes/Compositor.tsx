import { useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { criarEstilos } from '../tema/estilos';
import { familiaPorPeso } from '../tema/fontes';
import { cores, espaco } from '../tema/tokens';
import { Icone } from './Icone';

interface Props {
  valor: string;
  aoMudar: (texto: string) => void;
  aoEnviar: () => void;
  /** Nome do campo para o leitor de tela ("Sua mensagem"). */
  rotulo: string;
  placeholder?: string;
  desativado?: boolean;
}

/** "#FAF6EC" -> "#FAF6ECEB", para o vidro. */
const translucida = (cor: string) => (/^#[0-9a-f]{6}$/i.test(cor) ? `${cor}EB` : cor);

/**
 * Caixa de mensagem flutuante das conversas, como nos apps de chat: uma pílula de vidro no rodapé
 * com o texto e o botão redondo de enviar, que só acende quando há o que mandar.
 */
export function Compositor({ valor, aoMudar, aoEnviar, rotulo, placeholder, desativado }: Props) {
  const [focado, setFocado] = useState(false);
  const pode = !desativado && !!valor.trim();
  return (
    <View style={[estilos.pilula, focado && estilos.pilulaFocada]}>
      <TextInput
        accessibilityLabel={rotulo}
        onFocus={() => setFocado(true)}
        onBlur={() => setFocado(false)}
        value={valor}
        onChangeText={aoMudar}
        placeholder={placeholder ?? rotulo}
        placeholderTextColor={cores.textoSecundario}
        multiline
        maxLength={4000}
        // No navegador a caixa de várias linhas nasce com duas; aqui começa com uma e cresce.
        {...(Platform.OS === 'web' ? ({ numberOfLines: 1 } as object) : {})}
        style={estilos.entrada}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Enviar"
        accessibilityState={{ disabled: !pode }}
        disabled={!pode}
        onPress={aoEnviar}
        style={({ pressed }) => [estilos.enviar, !pode && estilos.enviarApagado, pressed && { transform: [{ scale: 0.92 }] }]}
      >
        <Icone nome="arrow-up" tamanho={22} cor={pode ? cores.sobrePrimaria : cores.textoSecundario} />
      </Pressable>
    </View>
  );
}

const estilos = criarEstilos(() => ({
  pilula: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: espaco.sm,
    minHeight: 56,
    paddingVertical: 6,
    paddingLeft: espaco.lg,
    paddingRight: 6,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: translucida(cores.elevado),
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(18px)' } as object) : {}),
  },
  pilulaFocada: { borderColor: cores.destaque },
  entrada: {
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingTop: 11,
    paddingBottom: 11,
    lineHeight: 22,
    textAlignVertical: 'center',
    fontSize: 16,
    fontFamily: familiaPorPeso('400'),
    color: cores.texto,
  },
  enviar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.primaria,
  },
  enviarApagado: { backgroundColor: cores.superficie },
}));
