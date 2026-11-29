import { useId, useState } from 'react';
import { Pressable, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { familiaPorPeso } from '../tema/fontes';
import { alvoToqueMinimo, cores, espaco, fonte, raio } from '../tema/tokens';
import { Icone } from './Icone';
import type { NomeIcone } from './Icone';
import { Calendario, GradeHora } from './Seletores';
import { Texto } from './Texto';

interface Props extends TextInputProps {
  rotulo: string;
  erro?: string;
  ajuda?: string;
  desabilitado?: boolean;
  /**
   * Escolher tocando, além de digitar: `data` abre um calendário (DD/MM/AAAA), `hora` uma grade
   * de horas e minutos (HH:MM) e `numero` põe − e + ao lado. O valor escolhido chega pelo
   * `onChangeText`, como se tivesse sido digitado.
   */
  seletor?: 'data' | 'hora' | 'numero';
  /** Número: quanto cada − ou + muda (0,05 kg, 10 g, 1 dia). As casas decimais saem daqui. */
  passo?: number;
  minimo?: number;
  maximo?: number;
  /** Data: primeiro e último dia que dá para escolher (AAAA-MM-DD). */
  desde?: string;
  ate?: string;
}

const casasDe = (passo: number) => (String(passo).split('.')[1] ?? '').length;

/** "4.3" com 2 casas → "4,3"; "10" → "10": vírgula e sem zeros sobrando. */
function formatarNumero(n: number, casas: number): string {
  const fixo = n.toFixed(casas);
  return (casas > 0 ? fixo.replace(/\.?0+$/, '') : fixo).replace('.', ',');
}

/**
 * Campo de texto com rótulo sempre visível (UX-02, seção 6). A mensagem de erro diz o que
 * corrigir e é anunciada pelo leitor de tela; a borda usa `textoSecundario` (contraste 3:1).
 * Com `seletor`, data, hora e números também se escolhem tocando.
 */
export function Campo({
  rotulo,
  erro,
  ajuda,
  desabilitado,
  style,
  onFocus,
  onBlur,
  seletor,
  passo = 1,
  minimo = 0,
  maximo,
  desde,
  ate,
  ...props
}: Props) {
  const [foco, setFoco] = useState(false);
  const [aberto, setAberto] = useState(false);
  // Senha: o olho ao lado mostra o que foi digitado, para conferir antes de enviar.
  const senha = !!props.secureTextEntry;
  const [verSenha, setVerSenha] = useState(false);
  const id = useId();
  const corBorda = erro ? cores.erro : foco ? cores.destaque : cores.textoSecundario;
  const valor = typeof props.value === 'string' ? props.value : '';
  const mudar = (t: string) => props.onChangeText?.(t);

  const somar = (sinal: 1 | -1) => {
    const casas = casasDe(passo);
    const atual = Number(valor.replace(',', '.'));
    const base = valor.trim() && Number.isFinite(atual) ? atual : sinal > 0 ? minimo - passo : minimo;
    let novo = Math.round((base + sinal * passo) * 10 ** casas) / 10 ** casas;
    novo = Math.max(minimo, maximo !== undefined ? Math.min(maximo, novo) : novo);
    mudar(formatarNumero(novo, casas));
  };

  const campo = (
    <TextInput
      accessibilityLabel={rotulo}
      accessibilityLabelledBy={`${id}-rotulo`}
      accessibilityState={{ disabled: !!desabilitado }}
      aria-invalid={!!erro}
      editable={!desabilitado}
      placeholderTextColor={cores.textoSecundario}
      onFocus={(e) => {
        setFoco(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFoco(false);
        onBlur?.(e);
      }}
      style={[
        estilos.campo,
        (seletor || senha) && estilos.campoComSeletor,
        {
          borderColor: corBorda,
          borderWidth: foco || erro ? 2 : 1,
          backgroundColor: desabilitado ? cores.desabilitado : cores.elevado,
          color: desabilitado ? cores.textoSecundario : cores.texto,
        },
        style,
      ]}
      {...props}
      secureTextEntry={senha && !verSenha}
    />
  );

  return (
    <View style={estilos.grupo}>
      <Texto variante="legenda" negrito nativeID={`${id}-rotulo`}>
        {rotulo}
      </Texto>
      {senha && !seletor ? (
        <View style={estilos.linha}>
          {campo}
          <BotaoAoLado
            icone={verSenha ? 'eye-off-outline' : 'eye-outline'}
            rotulo={verSenha ? `Esconder ${rotulo.toLowerCase()}` : `Mostrar ${rotulo.toLowerCase()}`}
            marcado={verSenha}
            alterna
            desabilitado={desabilitado}
            aoTocar={() => setVerSenha((v) => !v)}
          />
        </View>
      ) : seletor ? (
        <View style={estilos.linha}>
          {seletor === 'numero' && (
            <BotaoAoLado icone="minus" rotulo={`Diminuir ${rotulo}`} desabilitado={desabilitado} aoTocar={() => somar(-1)} />
          )}
          {campo}
          {seletor === 'numero' && (
            <BotaoAoLado icone="plus" rotulo={`Aumentar ${rotulo}`} desabilitado={desabilitado} aoTocar={() => somar(1)} />
          )}
          {seletor !== 'numero' && (
            <BotaoAoLado
              icone={aberto ? 'chevron-up' : seletor === 'data' ? 'calendar-month-outline' : 'clock-outline'}
              rotulo={aberto ? `Fechar a escolha de ${rotulo}` : `Escolher ${seletor === 'data' ? 'o dia' : 'a hora'}: ${rotulo}`}
              marcado={aberto}
              desabilitado={desabilitado}
              aoTocar={() => setAberto((a) => !a)}
            />
          )}
        </View>
      ) : (
        campo
      )}
      {aberto && seletor === 'data' && (
        <Calendario
          valor={valor}
          desde={desde}
          ate={ate}
          aoEscolher={(d) => {
            mudar(d);
            setAberto(false);
          }}
        />
      )}
      {aberto && seletor === 'hora' && <GradeHora valor={valor} aoEscolher={mudar} aoTerminar={() => setAberto(false)} />}
      {erro ? (
        <Texto variante="legenda" cor={cores.erro} accessibilityLiveRegion="polite" accessibilityRole="alert">
          {erro}
        </Texto>
      ) : ajuda ? (
        <Texto variante="legenda" cor={cores.textoSecundario}>
          {ajuda}
        </Texto>
      ) : null}
    </View>
  );
}

function BotaoAoLado({
  icone,
  rotulo,
  aoTocar,
  marcado,
  alterna,
  desabilitado,
}: {
  icone: NomeIcone;
  rotulo: string;
  aoTocar: () => void;
  marcado?: boolean;
  /** Liga e desliga (o olho da senha), em vez de abrir e fechar uma escolha. */
  alterna?: boolean;
  desabilitado?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={alterna ? { disabled: !!desabilitado, checked: !!marcado } : { disabled: !!desabilitado, expanded: marcado }}
      disabled={desabilitado}
      onPress={aoTocar}
      style={({ pressed }) => [
        estilos.botao,
        { borderColor: marcado ? cores.secundaria : cores.cartaoBorda, backgroundColor: marcado ? cores.destaqueFundo : cores.elevado },
        pressed && estilos.pressionado,
      ]}
    >
      <Icone nome={icone} tamanho={22} cor={desabilitado ? cores.textoSecundario : cores.secundaria} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: espaco.xs, alignSelf: 'stretch' },
  linha: { flexDirection: 'row', alignItems: 'stretch', gap: espaco.sm },
  campo: {
    minHeight: alvoToqueMinimo,
    paddingHorizontal: espaco.md,
    paddingVertical: espaco.sm,
    borderRadius: raio.padrao,
    fontSize: fonte.corpo.tamanho,
    fontFamily: familiaPorPeso('400'),
  },
  campoComSeletor: { flex: 1, minWidth: 0 },
  botao: {
    width: alvoToqueMinimo + 4,
    minHeight: alvoToqueMinimo,
    borderRadius: raio.padrao,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressionado: { transform: [{ scale: 0.94 }] },
});
