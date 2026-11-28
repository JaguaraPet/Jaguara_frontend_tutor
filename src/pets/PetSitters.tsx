import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { Alerta, Botao, Campo, Cartao, Confirmacao, OpcoesMultiplas, Texto } from '../componentes';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';
import { hojeBrasilia } from './datas';
import { mensagemDaApi } from './erros';
import { dataBr, dataIso, mascararData } from './formulario';

type Cuidado = components['schemas']['Cuidado'];
type Escopo = Cuidado['escopos'][number];

export const ESCOPOS_SITTER: { valor: Escopo; rotulo: string }[] = [
  { valor: 'ALIMENTACAO', rotulo: 'Alimentação' },
  { valor: 'PESO', rotulo: 'Peso' },
  { valor: 'SAUDE', rotulo: 'Vacinas, alergias e exames' },
  { valor: 'DOCUMENTOS', rotulo: 'Documentos' },
];

const SITUACAO: Record<Cuidado['status'], string> = {
  PENDENTE: 'Esperando a resposta',
  ACEITO: 'Aceito',
  RECUSADO: 'Recusado',
  ENCERRADO: 'Encerrado',
};

/** "10/12 a 15/12". */
export const periodo = (c: { inicio: string; fim: string }) =>
  c.inicio === c.fim ? dataBr(c.inicio).slice(0, 5) : `${dataBr(c.inicio).slice(0, 5)} a ${dataBr(c.fim).slice(0, 5)}`;

/**
 * Pet sitter por um período: o principal chama uma pessoa com conta no Jaguara, com as datas e o
 * que ela vê. Rotinas e remédios vão sempre; depois do aceite, só no período, ela cuida do dia a
 * dia e a família vê o que foi feito. No fim, o acesso acaba sozinho.
 */
export function PetSitters({ petId, souPrincipal }: { petId: string; souPrincipal: boolean }) {
  const [lista, setLista] = useState<Cuidado[] | null>(null);
  const [versao, setVersao] = useState(0);
  const [form, setForm] = useState({ email: '', inicio: dataBr(hojeBrasilia()), fim: '' });
  const [escopos, setEscopos] = useState<Escopo[]>(['ALIMENTACAO']);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);
  const [encerrar, setEncerrar] = useState<Cuidado | null>(null);

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/pets/{petId}/cuidadores', { params: { path: { petId } } })
      .then(({ data }) => {
        if (ativo) setLista(data ?? []);
      })
      .catch(() => {
        if (ativo) setLista([]);
      });
    return () => {
      ativo = false;
    };
  }, [petId, versao]);

  async function convidar() {
    const inicio = dataIso(form.inicio);
    const fim = dataIso(form.fim);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) || !inicio || !fim) {
      setAviso({ tipo: 'erro', titulo: 'Confira o convite', mensagem: 'Informe o e-mail da conta Jaguara do pet sitter e as datas (DD/MM/AAAA).' });
      return;
    }
    setSalvando(true);
    const { error } = await api.POST('/pets/{petId}/cuidadores', {
      params: { path: { petId } },
      body: { email: form.email.trim(), inicio, fim, escopos },
    });
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Convite não enviado', mensagem: mensagemDaApi(error) });
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: 'Convite enviado', mensagem: 'O pet sitter aceita ou recusa no app. Você é avisado.' });
    setForm({ email: '', inicio: dataBr(hojeBrasilia()), fim: '' });
    setVersao((v) => v + 1);
  }

  async function confirmarEncerrar(c: Cuidado) {
    setEncerrar(null);
    const { error } = await api.DELETE('/pets/{petId}/cuidadores/{cuidadoId}', { params: { path: { petId, cuidadoId: c.id } } });
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Não foi possível encerrar', mensagem: mensagemDaApi(error) }
        : { tipo: 'sucesso', titulo: c.status === 'PENDENTE' ? 'Convite cancelado' : 'Cuidado encerrado' },
    );
    if (!error) setVersao((v) => v + 1);
  }

  const visiveis = (lista ?? []).filter((c) => c.status === 'PENDENTE' || c.status === 'ACEITO');

  return (
    <View style={estilos.bloco}>
      <Texto variante="titulo2">Pet sitter por um período</Texto>
      <Texto variante="legenda" cor={cores.textoSecundario}>
        Alguém com conta no Jaguara cuida do pet entre as datas: marca rotinas e dá os remédios, e você vê o que foi feito. Não edita o
        pet nem mexe nos responsáveis. Para quem não usa o Jaguara, mande a ficha por e-mail em Compartilhar perfil.
      </Texto>
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      {visiveis.map((c) => (
        <Cartao
          key={c.id}
          titulo={`${c.sitterNome} · ${periodo(c)}`}
          subtitulo={`${c.emAndamento ? 'Cuidando agora' : SITUACAO[c.status]} · vê rotinas, remédios${c.escopos.length ? `, ${c.escopos.map((e) => ESCOPOS_SITTER.find((x) => x.valor === e)?.rotulo.toLowerCase()).join(', ')}` : ''}`}
        >
          {souPrincipal && (
            <Botao
              titulo={c.status === 'PENDENTE' ? 'Cancelar convite' : 'Encerrar agora'}
              variante="texto"
              accessibilityLabel={`${c.status === 'PENDENTE' ? 'Cancelar o convite de' : 'Encerrar o cuidado de'} ${c.sitterNome}`}
              onPress={() => setEncerrar(c)}
            />
          )}
        </Cartao>
      ))}
      {souPrincipal && (
        <Cartao titulo="Chamar um pet sitter">
          <Campo rotulo="E-mail da conta Jaguara do pet sitter" keyboardType="email-address" autoCapitalize="none" value={form.email} onChangeText={(t) => setForm({ ...form, email: t })} />
          <View style={estilos.linha}>
            <View style={estilos.metade}>
              <Campo seletor="data" rotulo="De" keyboardType="number-pad" value={form.inicio} onChangeText={(t) => setForm({ ...form, inicio: mascararData(t) })} />
            </View>
            <View style={estilos.metade}>
              <Campo seletor="data" rotulo="Até" keyboardType="number-pad" value={form.fim} onChangeText={(t) => setForm({ ...form, fim: mascararData(t) })} />
            </View>
          </View>
          <OpcoesMultiplas rotulo="Além de rotinas e remédios, pode ver" opcoes={ESCOPOS_SITTER} valores={escopos} aoMudar={setEscopos} colunas={2} />
          <Botao titulo="Enviar convite" icone="account-clock-outline" larguraTotal carregando={salvando} onPress={() => void convidar()} />
        </Cartao>
      )}
      <Confirmacao
        aberta={!!encerrar}
        titulo={encerrar ? (encerrar.status === 'PENDENTE' ? `Cancelar o convite de ${encerrar.sitterNome}?` : `Encerrar o cuidado de ${encerrar.sitterNome}?`) : ''}
        mensagem="A pessoa perde o acesso ao pet na hora e é avisada."
        confirmar={encerrar?.status === 'PENDENTE' ? 'Cancelar convite' : 'Encerrar'}
        perigo
        aoConfirmar={() => encerrar && void confirmarEncerrar(encerrar)}
        aoCancelar={() => setEncerrar(null)}
      />
    </View>
  );
}

const estilos = criarEstilos(() => ({
  bloco: { gap: espaco.md, alignSelf: 'stretch' },
  linha: { flexDirection: 'row', gap: espaco.sm, alignSelf: 'stretch' },
  metade: { flex: 1 },
}));
