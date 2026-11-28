import * as Localizacao from 'expo-location';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../../api/cliente';
import type { components } from '../../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Confirmacao, Esqueleto, Gaveta, Tela, Texto, Vazio } from '../../../componentes';
import { mensagemDaApi } from '../../../pets/erros';
import { MapaDoPasseio } from '../../../pets/MapaDoPasseio';
import type { MarcaNoMapa } from '../../../pets/MapaDoPasseio';
import { distanciaDoTrajeto, duracaoCurta, km, ritmo, tempo } from '../../../pets/passeio';
import type { Ponto } from '../../../pets/passeio';
import { criarEstilos } from '../../../tema/estilos';
import { cores, espaco } from '../../../tema/tokens';

type Passeio = components['schemas']['Passeio'];
type Semana = components['schemas']['SemanaDePasseios'];
type Estado = 'parado' | 'andando' | 'pausado' | 'terminado';
type Marca = MarcaNoMapa & { em: string };

const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

/**
 * Passeio com trajeto: Começar grava o caminho pelo GPS (com a tela acesa), mostra o tempo, a
 * distância e o ritmo, e marca xixi e cocô no mapa. Ao terminar, salva com uma observação e já
 * marca a rotina de Passeio do dia. O trajeto fica só com a família (mostra onde ela mora).
 */
export default function PasseioDoPet() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const [dados, setDados] = useState<{ passeios: Passeio[]; semana: Semana } | null>(null);
  const [versao, setVersao] = useState(0);
  const [estado, setEstado] = useState<Estado>('parado');
  const [trajeto, setTrajeto] = useState<Ponto[]>([]);
  const [marcas, setMarcas] = useState<Marca[]>([]);
  const [segundos, setSegundos] = useState(0);
  const [inicio, setInicio] = useState<string | null>(null);
  const [observacao, setObservacao] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro' | 'info'; titulo: string; mensagem?: string } | null>(null);
  const [aberto, setAberto] = useState<Passeio | null>(null);
  const [excluir, setExcluir] = useState<Passeio | null>(null);
  const assinatura = useRef<Localizacao.LocationSubscription | null>(null);

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/pets/{petId}/passeios', { params: { path: { petId } } })
      .then(({ data }) => {
        if (ativo) setDados(data ?? { passeios: [], semana: { passeios: 0, metros: 0, segundos: 0 } });
      })
      .catch(() => {
        if (ativo) setDados({ passeios: [], semana: { passeios: 0, metros: 0, segundos: 0 } });
      });
    return () => {
      ativo = false;
    };
  }, [petId, versao]);

  // O relógio só anda enquanto está andando (pausa não conta).
  useEffect(() => {
    if (estado !== 'andando') return;
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [estado]);

  // Ao sair da tela, para o GPS e deixa a tela apagar de novo.
  useEffect(
    () => () => {
      assinatura.current?.remove();
      void deactivateKeepAwake('passeio');
    },
    [],
  );

  async function ouvirGps() {
    assinatura.current = await Localizacao.watchPositionAsync(
      { accuracy: Localizacao.Accuracy.High, distanceInterval: 5, timeInterval: 3000 },
      (p) => setTrajeto((t) => [...t, [p.coords.latitude, p.coords.longitude]]),
    );
  }

  async function comecar() {
    const { status } = await Localizacao.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setAviso({ tipo: 'erro', titulo: 'Sem acesso à localização', mensagem: 'Libere a localização para o Jaguara gravar o trajeto do passeio.' });
      return;
    }
    setAviso(null);
    setTrajeto([]);
    setMarcas([]);
    setSegundos(0);
    setObservacao('');
    setInicio(new Date().toISOString());
    setEstado('andando');
    await activateKeepAwakeAsync('passeio').catch(() => undefined);
    await ouvirGps();
  }

  function pausar() {
    assinatura.current?.remove();
    assinatura.current = null;
    setEstado('pausado');
  }

  async function continuar() {
    setEstado('andando');
    await ouvirGps();
  }

  function terminar() {
    assinatura.current?.remove();
    assinatura.current = null;
    void deactivateKeepAwake('passeio');
    setEstado('terminado');
  }

  function marcar(tipo: 'XIXI' | 'COCO') {
    const aqui = trajeto[trajeto.length - 1];
    // Sem GPS ainda (ou no computador): a marca conta igual, só fica sem lugar no mapa.
    setMarcas((m) => [...m, { tipo, ...(aqui ? { lat: aqui[0], lng: aqui[1] } : {}), em: new Date().toISOString() }]);
  }

  async function salvar() {
    if (!inicio) return;
    setSalvando(true);
    const { error } = await api.POST('/pets/{petId}/passeios', {
      params: { path: { petId } },
      body: {
        inicio,
        fim: new Date().toISOString(),
        duracaoSegundos: segundos,
        trajeto,
        marcas,
        ...(observacao.trim() ? { observacao: observacao.trim() } : {}),
      },
    });
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Passeio não salvo', mensagem: mensagemDaApi(error) });
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: 'Passeio salvo', mensagem: 'A rotina de passeio de hoje ficou como feita.' });
    setEstado('parado');
    setVersao((v) => v + 1);
  }

  async function confirmarExclusao(p: Passeio) {
    setExcluir(null);
    setAberto(null);
    const { error } = await api.DELETE('/pets/{petId}/passeios/{passeioId}', { params: { path: { petId, passeioId: p.id } } });
    setAviso(error ? { tipo: 'erro', titulo: 'Passeio não excluído', mensagem: mensagemDaApi(error) } : { tipo: 'sucesso', titulo: 'Passeio excluído' });
    if (!error) setVersao((v) => v + 1);
  }

  const metros = distanciaDoTrajeto(trajeto);
  const xixis = marcas.filter((m) => m.tipo === 'XIXI').length;
  const cocos = marcas.length - xixis;

  if (estado !== 'parado') {
    return (
      <Tela titulo={estado === 'terminado' ? 'Fim do passeio' : 'Passeio'}>
        {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
        <MapaDoPasseio trajeto={trajeto} marcas={marcas} seguir={estado === 'andando'} altura={estado === 'terminado' ? 220 : 300} />
        <View style={estilos.numeros}>
          <View style={estilos.numero}>
            <Texto variante="titulo2">{tempo(segundos)}</Texto>
            <Texto variante="legenda">tempo</Texto>
          </View>
          <View style={estilos.numero}>
            <Texto variante="titulo2">{km(metros)}</Texto>
            <Texto variante="legenda">distância</Texto>
          </View>
          <View style={estilos.numero}>
            <Texto variante="titulo2">{ritmo(segundos, metros) || '–'}</Texto>
            <Texto variante="legenda">ritmo</Texto>
          </View>
        </View>
        {estado === 'terminado' ? (
          <>
            <Texto>
              {xixis} {xixis === 1 ? 'xixi' : 'xixis'} e {cocos} {cocos === 1 ? 'cocô' : 'cocôs'} marcados.
            </Texto>
            <Campo rotulo="Observação (opcional)" value={observacao} onChangeText={setObservacao} multiline placeholder="Ex.: encontrou outro cão, ficou agitado" />
            <Botao titulo="Salvar passeio" larguraTotal carregando={salvando} onPress={() => void salvar()} />
            <Botao titulo="Descartar" variante="texto" onPress={() => setEstado('parado')} />
          </>
        ) : (
          <>
            <View style={estilos.linha}>
              <View style={estilos.metade}>
                <Botao titulo={`Xixi${xixis ? ` (${xixis})` : ''}`} variante="secundaria" larguraTotal onPress={() => marcar('XIXI')} />
              </View>
              <View style={estilos.metade}>
                <Botao titulo={`Cocô${cocos ? ` (${cocos})` : ''}`} variante="secundaria" larguraTotal onPress={() => marcar('COCO')} />
              </View>
            </View>
            <View style={estilos.linha}>
              <View style={estilos.metade}>
                {estado === 'andando' ? (
                  <Botao titulo="Pausar" icone="pause" variante="secundaria" larguraTotal onPress={pausar} />
                ) : (
                  <Botao titulo="Continuar" icone="play" variante="secundaria" larguraTotal onPress={() => void continuar()} />
                )}
              </View>
              <View style={estilos.metade}>
                <Botao titulo="Terminar" icone="flag-checkered" larguraTotal onPress={terminar} />
              </View>
            </View>
            <Texto variante="legenda" cor={cores.textoSecundario}>
              Deixe o app aberto nesta tela: o trajeto é gravado com a tela acesa.
            </Texto>
          </>
        )}
      </Tela>
    );
  }

  if (!dados) {
    return (
      <Tela titulo="Passeios">
        <Esqueleto rotulo="Carregando os passeios" />
      </Tela>
    );
  }

  return (
    <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo="Passeios" subtitulo="Grave o trajeto, o tempo e a distância.">
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      <Cartao
        titulo={`Esta semana: ${dados.semana.passeios} ${dados.semana.passeios === 1 ? 'passeio' : 'passeios'}`}
        subtitulo={dados.semana.passeios ? `${km(dados.semana.metros)} em ${duracaoCurta(dados.semana.segundos)}` : 'Nenhum passeio gravado nos últimos 7 dias.'}
      >
        <Botao titulo="Começar passeio" icone="walk" larguraTotal onPress={() => void comecar()} />
      </Cartao>

      {dados.passeios.length === 0 ? (
        <Vazio icone="map-marker-path" titulo="Nenhum passeio gravado." texto="Toque em Começar passeio ao sair: o app desenha o caminho e marca o xixi e o cocô." />
      ) : (
        <>
          <Texto variante="titulo2">Passeios</Texto>
          {dados.passeios.map((p) => (
            <Cartao
              key={p.id}
              titulo={`${quando(p.inicio)} · ${km(p.distanciaMetros)}`}
              subtitulo={[duracaoCurta(p.duracaoSegundos), p.quem, p.observacao].filter(Boolean).join(' · ')}
              aoTocar={() => setAberto(p)}
            />
          ))}
        </>
      )}

      <Gaveta aberta={!!aberto} titulo={aberto ? `Passeio de ${quando(aberto.inicio)}` : ''} aoFechar={() => setAberto(null)}>
        {aberto && (
          <>
            <MapaDoPasseio trajeto={aberto.trajeto as Ponto[]} marcas={aberto.marcas} altura={240} />
            <Texto>
              {km(aberto.distanciaMetros)} em {tempo(aberto.duracaoSegundos)}
              {ritmo(aberto.duracaoSegundos, aberto.distanciaMetros) ? ` · ${ritmo(aberto.duracaoSegundos, aberto.distanciaMetros)}` : ''}
            </Texto>
            {aberto.observacao ? <Texto variante="legenda">{aberto.observacao}</Texto> : null}
            <Botao titulo="Excluir passeio" variante="texto" onPress={() => setExcluir(aberto)} />
          </>
        )}
      </Gaveta>
      <Confirmacao
        aberta={!!excluir}
        titulo="Excluir este passeio?"
        mensagem="O trajeto e as marcas saem do histórico."
        confirmar="Confirmar exclusão"
        perigo
        aoConfirmar={() => excluir && void confirmarExclusao(excluir)}
        aoCancelar={() => setExcluir(null)}
      />
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  numeros: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', gap: espaco.sm },
  numero: { flex: 1, alignItems: 'center', gap: 2 },
  linha: { flexDirection: 'row', gap: espaco.sm, alignSelf: 'stretch' },
  metade: { flex: 1 },
}));
