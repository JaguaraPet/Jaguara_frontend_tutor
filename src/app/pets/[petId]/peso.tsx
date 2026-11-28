import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../../api/cliente';
import type { components } from '../../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Confirmacao, Esqueleto, Gaveta, Opcoes, Tela, Texto, Vazio } from '../../../componentes';
import { corDaOrigem, CurvaDePeso, kg } from '../../../pets/CurvaDePeso';
import { lerPeso, noPeriodo, variacao } from '../../../pets/peso';
import type { Periodo } from '../../../pets/peso';
import { hojeBrasilia } from '../../../pets/datas';
import { mensagemDaApi } from '../../../pets/erros';
import { dataBr, dataIso, mascararData } from '../../../pets/formulario';
import { criarEstilos } from '../../../tema/estilos';
import { cores, espaco } from '../../../tema/tokens';

type RegistroPeso = components['schemas']['RegistroPeso'];
type Aviso = { tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string };

const PERIODOS: { valor: Periodo; rotulo: string }[] = [
  { valor: '3', rotulo: '3 meses' },
  { valor: '6', rotulo: '6 meses' },
  { valor: '12', rotulo: '1 ano' },
  { valor: 'tudo', rotulo: 'Tudo' },
];

/**
 * Peso do pet: a família registra o peso (um por dia) e vê a curva ao longo do tempo, como num
 * app de exercícios. O app não diz se o pet está acima ou abaixo do peso: isso é com o
 * veterinário.
 */
export default function Peso() {
  // Vindo da rotina "Pesar o pet" do Início: abre o registro e, ao salvar, marca a rotina.
  const { petId, rotina, horario } = useLocalSearchParams<{ petId: string; rotina?: string; horario?: string }>();
  const [pesos, setPesos] = useState<RegistroPeso[] | null>(null);
  const [versao, setVersao] = useState(0);
  const [periodo, setPeriodo] = useState<Periodo>('6');
  const [registrando, setRegistrando] = useState(!!rotina);
  const [form, setForm] = useState({ peso: '', data: dataBr(hojeBrasilia()), observacao: '' });
  const [erros, setErros] = useState<{ peso?: string; data?: string }>({});
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [excluir, setExcluir] = useState<RegistroPeso | null>(null);

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/pets/{petId}/pesos', { params: { path: { petId } } })
      .then(({ data }) => {
        if (ativo) setPesos(data?.pesos ?? []);
      })
      .catch(() => {
        if (ativo) setPesos([]);
      });
    return () => {
      ativo = false;
    };
  }, [petId, versao]);

  function abrir() {
    setForm({ peso: '', data: dataBr(hojeBrasilia()), observacao: '' });
    setErros({});
    setRegistrando(true);
  }

  async function salvar() {
    const peso = lerPeso(form.peso);
    const data = dataIso(form.data);
    const novos = {
      peso: peso ? undefined : 'Informe o peso em kg (ex.: 4,2), até 200 kg.',
      data: !data ? 'Informe o dia (DD/MM/AAAA).' : data > hojeBrasilia() ? 'Registre um peso de hoje ou de antes.' : undefined,
    };
    setErros(novos);
    if (novos.peso || novos.data || !peso || !data) return;
    setSalvando(true);
    const { error } = await api.POST('/pets/{petId}/pesos', {
      params: { path: { petId } },
      body: { pesoKg: peso, data, ...(form.observacao.trim() ? { observacao: form.observacao.trim() } : {}) },
    });
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Peso não registrado', mensagem: mensagemDaApi(error) });
      return;
    }
    if (rotina && data === hojeBrasilia()) {
      await api
        .POST('/rotinas/{rotinaId}/feitos', { params: { path: { rotinaId: rotina } }, body: horario ? { horario } : {} })
        .catch(() => undefined);
    }
    setAviso({
      tipo: 'sucesso',
      titulo: `Peso de ${kg(peso)} registrado`,
      ...(rotina && data === hojeBrasilia() ? { mensagem: 'A rotina "Pesar o pet" de hoje ficou como feita.' } : {}),
    });
    setRegistrando(false);
    setVersao((v) => v + 1);
  }

  async function confirmarExclusao(r: RegistroPeso) {
    setExcluir(null);
    const { error } = await api.DELETE('/pets/{petId}/pesos/{registroId}', {
      params: { path: { petId, registroId: r.id } },
    });
    setAviso(error ? { tipo: 'erro', titulo: 'Peso não excluído', mensagem: mensagemDaApi(error) } : { tipo: 'sucesso', titulo: 'Peso excluído' });
    if (!error) setVersao((v) => v + 1);
  }

  if (pesos === null) {
    return (
      <Tela titulo="Peso">
        <Esqueleto rotulo="Carregando o peso" />
      </Tela>
    );
  }

  const ultimo = pesos[pesos.length - 1];
  const anterior = pesos[pesos.length - 2];
  const doPeriodo = noPeriodo(pesos, periodo);

  return (
    <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo="Peso" subtitulo="A curva do peso ao longo do tempo.">
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}

      {ultimo ? (
        <Cartao
          titulo={`Peso atual: ${kg(ultimo.pesoKg)}`}
          subtitulo={[
            `pesado em ${dataBr(ultimo.data)}${ultimo.quem ? ` por ${ultimo.quem}` : ''}`,
            anterior ? `${variacao(ultimo.pesoKg, anterior.pesoKg)} desde ${dataBr(anterior.data)}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        >
          {pesos.length > 1 && (
            <>
              <Opcoes rotulo="Período da curva" opcoes={PERIODOS} valor={periodo} aoMudar={setPeriodo} colunas={2} />
              <CurvaDePeso pesos={doPeriodo} />
            </>
          )}
          <Botao titulo="Registrar peso" icone="scale-bathroom" larguraTotal onPress={abrir} />
        </Cartao>
      ) : (
        <Vazio
          icone="scale-bathroom"
          titulo="Nenhum peso registrado."
          texto="Pese o pet de tempos em tempos e registre aqui: o app desenha a curva. Quem diz se está no peso certo é o veterinário."
          acao={{ titulo: 'Registrar peso', aoTocar: abrir }}
        />
      )}

      <Gaveta aberta={registrando} titulo="Registrar peso" aoFechar={() => setRegistrando(false)}>
        <Campo seletor="numero" passo={0.05}
          rotulo="Peso (kg)"
          keyboardType="decimal-pad"
          value={form.peso}
          onChangeText={(t) => setForm({ ...form, peso: t })}
          erro={erros.peso}
        />
        <Campo seletor="data" ate={hojeBrasilia()}
          rotulo="Dia (DD/MM/AAAA)"
          keyboardType="number-pad"
          value={form.data}
          onChangeText={(t) => setForm({ ...form, data: mascararData(t) })}
          erro={erros.data}
        />
        <Campo rotulo="Observação (opcional)" value={form.observacao} onChangeText={(t) => setForm({ ...form, observacao: t })} />
        <Texto variante="legenda">Pesar de novo no mesmo dia troca o peso daquele dia.</Texto>
        <Botao titulo="Salvar peso" larguraTotal carregando={salvando} onPress={() => void salvar()} />
        <Botao titulo="Cancelar" variante="texto" onPress={() => setRegistrando(false)} />
      </Gaveta>

      {pesos.length > 0 && <Texto variante="titulo2">Pesagens</Texto>}
      {[...pesos].reverse().map((r, i, lista) => {
        const antes = lista[i + 1];
        return (
          <View key={r.id} style={estilos.linha}>
            <View style={[estilos.bolinha, { backgroundColor: corDaOrigem(r.origem) }]} />
            <View style={estilos.dados}>
              <Texto negrito>{kg(r.pesoKg)}</Texto>
              <Texto variante="legenda">
                {[dataBr(r.data), r.quem, r.observacao].filter(Boolean).join(' · ')}
              </Texto>
            </View>
            {antes && (
              <Texto variante="legenda" cor={cores.textoSecundario}>
                {variacao(r.pesoKg, antes.pesoKg)}
              </Texto>
            )}
            <Botao
              titulo="Excluir"
              variante="texto"
              accessibilityLabel={`Excluir o peso de ${dataBr(r.data)}`}
              onPress={() => setExcluir(r)}
            />
          </View>
        );
      })}
      <Confirmacao
        aberta={!!excluir}
        titulo={excluir ? `Excluir o peso de ${dataBr(excluir.data)}?` : ''}
        mensagem="O ponto sai da curva. Se era o mais recente, o peso do cadastro volta ao anterior."
        confirmar="Confirmar exclusão"
        perigo
        aoConfirmar={() => excluir && void confirmarExclusao(excluir)}
        aoCancelar={() => setExcluir(null)}
      />
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.sm,
    paddingVertical: espaco.xs,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
    alignSelf: 'stretch',
  },
  dados: { flex: 1, gap: 2 },
  bolinha: { width: 10, height: 10, borderRadius: 5 },
}));
