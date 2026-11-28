import { useState } from 'react';
import { TIPOS_EVENTO, mascararHora, montarEvento } from './agenda';
import type { TipoEvento, ValoresEvento } from './agenda';
import { Alerta, Botao, Campo, Opcoes, Texto } from '../componentes';
import { mascararData } from '../pets/formulario';

export type CorpoEvento = Extract<ReturnType<typeof montarEvento>, { ok: true }>['corpo'];

interface Props {
  inicial: ValoresEvento;
  tituloBotao: string;
  /** Título do alerta quando a API recusa. */
  tituloErro: string;
  /** Envia à API e devolve a mensagem de erro, ou null quando deu certo. */
  aoSalvar: (corpo: CorpoEvento) => Promise<string | null>;
  aoCancelar: () => void;
}

/** Campos do evento do calendário (UC-10), para criar e para alterar. */
export function FormularioEvento({ inicial, tituloBotao, tituloErro, aoSalvar, aoCancelar }: Props) {
  const [v, setV] = useState<ValoresEvento>(inicial);
  const [erros, setErros] = useState<Partial<Record<keyof ValoresEvento, string>>>({});
  const [erroApi, setErroApi] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const mudar = (campo: keyof ValoresEvento) => (valor: string) => setV((a) => ({ ...a, [campo]: valor }));

  async function salvar() {
    const montado = montarEvento(v);
    if (!montado.ok) {
      setErros(montado.erros);
      return;
    }
    setErros({});
    setErroApi(null);
    setSalvando(true);
    const erro = await aoSalvar(montado.corpo);
    setSalvando(false);
    if (erro) setErroApi(erro);
  }

  return (
    <>
      {erroApi && <Alerta tipo="erro" titulo={tituloErro} mensagem={erroApi} />}
      <Campo rotulo="Título" value={v.titulo} onChangeText={mudar('titulo')} erro={erros.titulo} />
      <Texto variante="legenda" negrito>
        Tipo
      </Texto>
      <Opcoes<TipoEvento> rotulo="Tipo" opcoes={TIPOS_EVENTO} valor={v.tipo} aoMudar={(t) => setV((a) => ({ ...a, tipo: t }))} />
      <Campo seletor="data"
        rotulo="Data (DD/MM/AAAA)"
        keyboardType="number-pad"
        value={v.data}
        onChangeText={(t) => mudar('data')(mascararData(t))}
        erro={erros.data}
      />
      <Campo seletor="hora"
        rotulo="Início (HH:MM)"
        keyboardType="number-pad"
        value={v.inicio}
        onChangeText={(t) => mudar('inicio')(mascararHora(t))}
        erro={erros.inicio}
      />
      <Campo seletor="hora"
        rotulo="Fim (opcional)"
        keyboardType="number-pad"
        ajuda="Sem fim, o evento ocupa uma hora."
        value={v.fim}
        onChangeText={(t) => mudar('fim')(mascararHora(t))}
        erro={erros.fim}
      />
      <Campo rotulo="Local (opcional)" value={v.local} onChangeText={mudar('local')} />
      <Campo rotulo="Observações (opcional)" value={v.descricao} onChangeText={mudar('descricao')} multiline />
      <Botao titulo={tituloBotao} larguraTotal carregando={salvando} onPress={() => void salvar()} />
      <Botao titulo="Cancelar" variante="texto" onPress={aoCancelar} />
    </>
  );
}
