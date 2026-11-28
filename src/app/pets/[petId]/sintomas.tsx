import { getDocumentAsync } from 'expo-document-picker';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { mascararHora } from '../../../agenda/agenda';
import { api } from '../../../api/cliente';
import type { components } from '../../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Confirmacao, Esqueleto, Gaveta, Opcoes, Tela, Texto, Vazio } from '../../../componentes';
import { hojeBrasilia } from '../../../pets/datas';
import { mensagemDaApi } from '../../../pets/erros';
import { dataBr, dataIso, mascararData } from '../../../pets/formulario';
import { INTENSIDADES, SINTOMAS, rotuloSintoma } from '../../../pets/sintomas';
import type { Intensidade, TipoSintoma } from '../../../pets/sintomas';
import { criarEstilos } from '../../../tema/estilos';
import { cores, espaco, raio } from '../../../tema/tokens';

type Sintoma = components['schemas']['Sintoma'];
type Aviso = { tipo: 'sucesso' | 'erro' | 'alerta'; titulo: string; mensagem?: string };
type Foto = { uri: string; name: string; size?: number; mimeType?: string };

const agoraHhMm = () =>
  new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

/**
 * Diário de sintomas: a família anota vômito, coceira, falta de apetite... com a intensidade e uma
 * foto, para mostrar ao veterinário. O app não diagnostica; com sintoma forte, lembra de procurar
 * o veterinário.
 */
export default function Sintomas() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const [lista, setLista] = useState<Sintoma[] | null>(null);
  const [versao, setVersao] = useState(0);
  const [aberto, setAberto] = useState(false);
  const [tipo, setTipo] = useState<TipoSintoma>('VOMITO');
  const [intensidade, setIntensidade] = useState<Intensidade>('LEVE');
  const [dia, setDia] = useState(dataBr(hojeBrasilia()));
  const [hora, setHora] = useState(agoraHhMm());
  const [descricao, setDescricao] = useState('');
  const [foto, setFoto] = useState<Foto | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [excluir, setExcluir] = useState<Sintoma | null>(null);
  // Instante fixo da tela, para contar os últimos 30 dias sem refazer a conta a cada desenho.
  const [agora] = useState(() => Date.now());

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/pets/{petId}/sintomas', { params: { path: { petId }, query: { dias: 366 } } })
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

  function abrir() {
    setTipo('VOMITO');
    setIntensidade('LEVE');
    setDia(dataBr(hojeBrasilia()));
    setHora(agoraHhMm());
    setDescricao('');
    setFoto(null);
    setAberto(true);
  }

  async function escolherFoto() {
    const r = await getDocumentAsync({ type: ['image/*'], copyToCacheDirectory: true });
    if (!r.canceled && r.assets[0]) setFoto(r.assets[0]);
  }

  async function salvar() {
    const iso = dataIso(dia);
    if (!iso || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) {
      setAviso({ tipo: 'erro', titulo: 'Confira quando foi', mensagem: 'Informe o dia (DD/MM/AAAA) e a hora (HH:MM).' });
      return;
    }
    if (tipo === 'OUTRO' && !descricao.trim()) {
      setAviso({ tipo: 'erro', titulo: 'Descreva o sintoma', mensagem: 'Em "Outro", conte o que o pet teve.' });
      return;
    }
    setSalvando(true);
    const { data, error } = await api.POST('/pets/{petId}/sintomas', {
      params: { path: { petId } },
      body: {
        tipo,
        intensidade,
        dataHora: new Date(`${iso}T${hora}:00-03:00`).toISOString(),
        ...(descricao.trim() ? { descricao: descricao.trim() } : {}),
        ...(foto ? { foto: { nomeArquivo: foto.name, tamanhoBytes: Math.max(1, foto.size ?? 1) } } : {}),
      },
    });
    let fotoFalhou = false;
    if (!error && data?.urlEnvio && foto) {
      try {
        const conteudo = await (await fetch(foto.uri)).blob();
        const envio = await fetch(data.urlEnvio, {
          method: 'PUT',
          headers: foto.mimeType ? { 'Content-Type': foto.mimeType } : undefined,
          body: conteudo,
        });
        fotoFalhou = !envio.ok;
      } catch {
        fotoFalhou = true;
      }
    }
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Sintoma não anotado', mensagem: mensagemDaApi(error) });
      return;
    }
    setAviso(
      intensidade === 'FORTE'
        ? {
            tipo: 'alerta',
            titulo: 'Sintoma forte anotado',
            mensagem: 'O app não avalia sintomas. Se o pet não melhorar ou piorar, procure um veterinário.',
          }
        : {
            tipo: 'sucesso',
            titulo: 'Sintoma anotado',
            mensagem: fotoFalhou ? 'A foto não foi enviada; confira a conexão.' : undefined,
          },
    );
    setAberto(false);
    setVersao((v) => v + 1);
  }

  async function confirmarExclusao(s: Sintoma) {
    setExcluir(null);
    const { error } = await api.DELETE('/pets/{petId}/sintomas/{sintomaId}', {
      params: { path: { petId, sintomaId: s.id } },
    });
    setAviso(error ? { tipo: 'erro', titulo: 'Sintoma não excluído', mensagem: mensagemDaApi(error) } : { tipo: 'sucesso', titulo: 'Sintoma excluído' });
    if (!error) setVersao((v) => v + 1);
  }

  if (lista === null) {
    return (
      <Tela titulo="Sintomas">
        <Esqueleto rotulo="Carregando os sintomas" />
      </Tela>
    );
  }

  const ultimos30 = lista.filter((s) => agora - Date.parse(s.dataHora) <= 30 * 86_400_000).length;

  return (
    <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo="Sintomas" subtitulo="Anote o que o pet teve, para mostrar ao veterinário.">
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      {lista.length === 0 ? (
        <Vazio
          icone="clipboard-pulse-outline"
          titulo="Nenhum sintoma anotado."
          texto="Vômito, coceira, falta de apetite: anote quando acontecer, com uma foto se ajudar. O app não diagnostica; o diário é para o veterinário."
          acao={{ titulo: 'Anotar sintoma', aoTocar: abrir }}
        />
      ) : (
        <Cartao
          titulo={`${ultimos30} ${ultimos30 === 1 ? 'sintoma' : 'sintomas'} nos últimos 30 dias`}
          subtitulo="Vai junto no resumo para a consulta."
        >
          <Botao titulo="Anotar sintoma" icone="plus" larguraTotal onPress={abrir} />
        </Cartao>
      )}

      <Gaveta aberta={aberto} titulo="Anotar sintoma" aoFechar={() => setAberto(false)}>
        <Opcoes rotulo="O que o pet teve" opcoes={SINTOMAS} valor={tipo} aoMudar={setTipo} colunas={2} />
        <Opcoes rotulo="Intensidade" opcoes={INTENSIDADES} valor={intensidade} aoMudar={setIntensidade} colunas={3} />
        <View style={estilos.linha}>
          <View style={estilos.metade}>
            <Campo seletor="data" ate={hojeBrasilia()} rotulo="Dia" keyboardType="number-pad" value={dia} onChangeText={(t) => setDia(mascararData(t))} />
          </View>
          <View style={estilos.metade}>
            <Campo seletor="hora" rotulo="Hora" keyboardType="number-pad" value={hora} onChangeText={(t) => setHora(mascararHora(t))} />
          </View>
        </View>
        <Campo
          rotulo={tipo === 'OUTRO' ? 'O que aconteceu' : 'Detalhes (opcional)'}
          value={descricao}
          onChangeText={setDescricao}
          multiline
        />
        {foto ? (
          <View style={estilos.fotoEscolhida}>
            <Image source={{ uri: foto.uri }} style={estilos.miniatura} contentFit="cover" accessibilityLabel="Foto escolhida" />
            <Botao titulo="Tirar a foto" variante="texto" icone="close" onPress={() => setFoto(null)} />
          </View>
        ) : (
          <Botao titulo="Juntar uma foto (opcional)" variante="secundaria" icone="camera-outline" onPress={() => void escolherFoto()} />
        )}
        <Botao titulo="Salvar" larguraTotal carregando={salvando} onPress={() => void salvar()} />
        <Botao titulo="Cancelar" variante="texto" onPress={() => setAberto(false)} />
      </Gaveta>

      {lista.map((s) => (
        <View key={s.id} style={estilos.item}>
          {s.fotoUrl ? (
            <Image source={{ uri: s.fotoUrl }} style={estilos.miniatura} contentFit="cover" accessibilityLabel={`Foto: ${rotuloSintoma(s.tipo)}`} />
          ) : null}
          <View style={estilos.dados}>
            <Texto negrito cor={s.intensidade === 'FORTE' ? cores.erro : cores.texto}>
              {s.tipo === 'OUTRO' && s.descricao ? s.descricao : rotuloSintoma(s.tipo)} ·{' '}
              {INTENSIDADES.find((i) => i.valor === s.intensidade)?.rotulo.toLowerCase()}
            </Texto>
            <Texto variante="legenda">
              {[quando(s.dataHora), s.quem, s.tipo !== 'OUTRO' ? s.descricao : null].filter(Boolean).join(' · ')}
            </Texto>
          </View>
          <Botao titulo="Excluir" variante="texto" accessibilityLabel={`Excluir ${rotuloSintoma(s.tipo)} de ${quando(s.dataHora)}`} onPress={() => setExcluir(s)} />
        </View>
      ))}
      <Confirmacao
        aberta={!!excluir}
        titulo={excluir ? `Excluir ${rotuloSintoma(excluir.tipo).toLowerCase()} de ${quando(excluir.dataHora)}?` : ''}
        mensagem="Sai do diário e da linha do tempo."
        confirmar="Confirmar exclusão"
        perigo
        aoConfirmar={() => excluir && void confirmarExclusao(excluir)}
        aoCancelar={() => setExcluir(null)}
      />
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  linha: { flexDirection: 'row', gap: espaco.sm, alignSelf: 'stretch' },
  metade: { flex: 1 },
  fotoEscolhida: { flexDirection: 'row', alignItems: 'center', gap: espaco.sm },
  miniatura: { width: 52, height: 52, borderRadius: raio.padrao },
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
