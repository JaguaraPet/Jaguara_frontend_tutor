import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../../api/cliente';
import type { components } from '../../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Confirmacao, Esqueleto, Gaveta, Tela, Texto, Vazio } from '../../../componentes';
import { hojeBrasilia } from '../../../pets/datas';
import { mensagemDaApi } from '../../../pets/erros';
import { dataBr, dataIso, mascararData } from '../../../pets/formulario';
import { criarEstilos } from '../../../tema/estilos';
import { cores, espaco } from '../../../tema/tokens';

type Ciclo = components['schemas']['CicloDoCio'];
type Resumo = components['schemas']['ResumoDoCio'];
type Aviso = { tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string };

/** "8 dias" ou "1 dia". */
const emDias = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;

/**
 * Cio da fêmea: a família marca o começo e o fim de cada ciclo e o app faz a conta da média
 * (duração e intervalo). Não é orientação médica: dúvidas sobre o ciclo são com o veterinário.
 */
export default function Cio() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const [dados, setDados] = useState<{ ciclos: Ciclo[]; resumo: Resumo } | null>(null);
  const [versao, setVersao] = useState(0);
  const [aberto, setAberto] = useState(false);
  const [form, setForm] = useState({ inicio: '', fim: '', observacao: '' });
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [excluir, setExcluir] = useState<Ciclo | null>(null);

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/pets/{petId}/cios', { params: { path: { petId } } })
      .then(({ data }) => {
        if (ativo) setDados(data ?? { ciclos: [], resumo: { emAndamento: false } });
      })
      .catch(() => {
        if (ativo) setDados({ ciclos: [], resumo: { emAndamento: false } });
      });
    return () => {
      ativo = false;
    };
  }, [petId, versao]);

  function abrir() {
    setForm({ inicio: dataBr(hojeBrasilia()), fim: '', observacao: '' });
    setAberto(true);
  }

  async function salvar() {
    const inicio = dataIso(form.inicio);
    const fim = form.fim.trim() ? dataIso(form.fim) : undefined;
    if (!inicio || fim === null) {
      setAviso({ tipo: 'erro', titulo: 'Confira as datas', mensagem: 'Use DD/MM/AAAA. Deixe o fim vazio se ainda está no cio.' });
      return;
    }
    setSalvando(true);
    const { error } = await api.POST('/pets/{petId}/cios', {
      params: { path: { petId } },
      body: { inicio, ...(fim ? { fim } : {}), ...(form.observacao.trim() ? { observacao: form.observacao.trim() } : {}) },
    });
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Cio não registrado', mensagem: mensagemDaApi(error) });
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: fim ? 'Cio registrado' : 'Cio em andamento registrado' });
    setAberto(false);
    setVersao((v) => v + 1);
  }

  async function terminou(c: Ciclo) {
    const { error } = await api.PATCH('/pets/{petId}/cios/{cicloId}', {
      params: { path: { petId, cicloId: c.id } },
      body: { fim: hojeBrasilia() },
    });
    setAviso(error ? { tipo: 'erro', titulo: 'Fim não registrado', mensagem: mensagemDaApi(error) } : { tipo: 'sucesso', titulo: 'Fim do cio registrado' });
    if (!error) setVersao((v) => v + 1);
  }

  async function confirmarExclusao(c: Ciclo) {
    setExcluir(null);
    const { error } = await api.DELETE('/pets/{petId}/cios/{cicloId}', { params: { path: { petId, cicloId: c.id } } });
    setAviso(error ? { tipo: 'erro', titulo: 'Registro não excluído', mensagem: mensagemDaApi(error) } : { tipo: 'sucesso', titulo: 'Registro excluído' });
    if (!error) setVersao((v) => v + 1);
  }

  if (!dados) {
    return (
      <Tela titulo="Cio">
        <Esqueleto rotulo="Carregando o cio" />
      </Tela>
    );
  }

  const { ciclos, resumo } = dados;
  const andamento = ciclos.find((c) => !c.fim);
  const medias = [
    resumo.mediaDuracaoDias ? `dura em média ${emDias(resumo.mediaDuracaoDias)}` : null,
    resumo.mediaIntervaloDias ? `um ciclo a cada ${emDias(resumo.mediaIntervaloDias)}, em média` : null,
  ].filter(Boolean);

  return (
    <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo="Cio" subtitulo="O começo e o fim de cada ciclo.">
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}

      {ciclos.length === 0 ? (
        <Vazio
          icone="calendar-heart"
          titulo="Nenhum cio registrado."
          texto="Marque quando começar e quando terminar. Com dois ciclos, o app mostra a média. Dúvidas sobre o ciclo, fale com o veterinário."
          acao={{ titulo: 'Registrar cio', aoTocar: abrir }}
        />
      ) : (
        <Cartao
          titulo={andamento ? `No cio desde ${dataBr(andamento.inicio)} (${emDias(andamento.dias)})` : 'Fora do cio'}
          subtitulo={medias.length ? `Pelos registros, ${medias.join(' e ')}.` : 'Com dois ciclos, aparece a média.'}
        >
          {resumo.proximoPelaMedia && !andamento && (
            <Texto>Se seguir a média, o próximo começa por volta de {dataBr(resumo.proximoPelaMedia)}.</Texto>
          )}
          {andamento ? (
            <Botao titulo="Terminou hoje" icone="check" larguraTotal onPress={() => void terminou(andamento)} />
          ) : (
            <Botao titulo="Registrar cio" icone="plus" larguraTotal onPress={abrir} />
          )}
          <Texto variante="legenda" cor={cores.textoSecundario}>
            É só a conta dos registros, não uma orientação médica.
          </Texto>
        </Cartao>
      )}

      <Gaveta aberta={aberto} titulo="Registrar cio" aoFechar={() => setAberto(false)}>
        <Campo seletor="data" ate={hojeBrasilia()} rotulo="Começou em (DD/MM/AAAA)" keyboardType="number-pad" value={form.inicio} onChangeText={(t) => setForm({ ...form, inicio: mascararData(t) })} />
        <Campo seletor="data"
          rotulo="Terminou em (vazio se ainda está)"
          keyboardType="number-pad"
          value={form.fim}
          onChangeText={(t) => setForm({ ...form, fim: mascararData(t) })}
        />
        <Campo rotulo="Observação (opcional)" value={form.observacao} onChangeText={(t) => setForm({ ...form, observacao: t })} />
        <Botao titulo="Salvar" larguraTotal carregando={salvando} onPress={() => void salvar()} />
        <Botao titulo="Cancelar" variante="texto" onPress={() => setAberto(false)} />
      </Gaveta>

      {ciclos.length > 0 && <Texto variante="titulo2">Ciclos</Texto>}
      {ciclos.map((c) => (
        <View key={c.id} style={estilos.item}>
          <View style={estilos.dados}>
            <Texto negrito>
              {dataBr(c.inicio)} {c.fim ? `a ${dataBr(c.fim)}` : '(em andamento)'}
            </Texto>
            <Texto variante="legenda">{[emDias(c.dias), c.quem, c.observacao].filter(Boolean).join(' · ')}</Texto>
          </View>
          <Botao titulo="Excluir" variante="texto" accessibilityLabel={`Excluir o cio de ${dataBr(c.inicio)}`} onPress={() => setExcluir(c)} />
        </View>
      ))}
      <Confirmacao
        aberta={!!excluir}
        titulo={excluir ? `Excluir o cio de ${dataBr(excluir.inicio)}?` : ''}
        mensagem="Sai dos registros e da média."
        confirmar="Confirmar exclusão"
        perigo
        aoConfirmar={() => excluir && void confirmarExclusao(excluir)}
        aoCancelar={() => setExcluir(null)}
      />
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.sm,
    paddingVertical: espaco.sm,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
    alignSelf: 'stretch',
  },
  dados: { flex: 1, gap: 2 },
}));
