import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { Alerta, Botao, Campo, Cartao, Gaveta, Opcoes, Texto } from '../componentes';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco, raio } from '../tema/tokens';
import { hojeBrasilia } from './datas';
import { mensagemDaApi } from './erros';
import { dataBr, dataIso, mascararData } from './formulario';

type Racao = components['schemas']['Racao'];
const SO_AVISO = 'nenhuma';

const ORIGEM: Record<string, string> = {
  INFORMADO: 'pelo que você informou',
  PLANO: 'pela meta do plano alimentar',
  REFEICOES: 'pela média das refeições registradas',
};

/** "4,5" ou "4.5" para 4.5 (kg); null se não for um tamanho de pacote. */
export const lerKg = (t: string) => {
  const n = Number(t.trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n <= 50 ? n : null;
};

/**
 * Quando a ração acaba: o tutor informa o pacote e quando abriu; com o consumo do dia (o que ele
 * informa, a meta do plano ou a média das refeições), o app mostra quando acaba e lembra de
 * comprar 5 dias antes, na loja padrão (uma loja do Jaguara onde ele é cliente) ou só avisando.
 */
export function RacaoDoPacote({ petId }: { petId: string }) {
  const [racao, setRacao] = useState<Racao | null>(null);
  const [versao, setVersao] = useState(0);
  const [aberto, setAberto] = useState(false);
  const [form, setForm] = useState({ pacote: '', abertoEm: '', consumo: '', loja: SO_AVISO });
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/pets/{petId}/racao', { params: { path: { petId } } })
      .then(({ data }) => {
        if (ativo) setRacao(data ?? null);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [petId, versao]);

  function abrir() {
    const e = racao?.estoque;
    setForm({
      pacote: e ? String(e.pacoteGramas / 1000).replace('.', ',') : '',
      abertoEm: dataBr(e?.abertoEm ?? hojeBrasilia()),
      consumo: e?.consumoInformadoGramas ? String(e.consumoInformadoGramas) : '',
      loja: e ? (e.empresaId ?? SO_AVISO) : (racao?.lojaSugerida ?? SO_AVISO),
    });
    setAberto(true);
  }

  async function salvar() {
    const pacoteKg = lerKg(form.pacote);
    const abertoEm = dataIso(form.abertoEm);
    const consumo = form.consumo.trim() ? Number(form.consumo.trim()) : null;
    if (!pacoteKg || !abertoEm || (consumo !== null && !(Number.isInteger(consumo) && consumo > 0))) {
      setAviso({ tipo: 'erro', titulo: 'Confira a ração', mensagem: 'Informe o pacote em kg (ex.: 10), o dia em que abriu e, se quiser, os gramas por dia.' });
      return;
    }
    setSalvando(true);
    const { data, error } = await api.PUT('/pets/{petId}/racao', {
      params: { path: { petId } },
      body: { pacoteKg, abertoEm, consumoDiarioGramas: consumo, empresaId: form.loja === SO_AVISO ? null : form.loja },
    });
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Ração não salva', mensagem: mensagemDaApi(error) });
      return;
    }
    setRacao(data ?? null);
    setAviso({ tipo: 'sucesso', titulo: 'Pronto: o app avisa 5 dias antes de acabar' });
    setAberto(false);
  }

  async function pacoteNovo() {
    const { data, error } = await api.POST('/pets/{petId}/racao/pacote-novo', { params: { path: { petId } } });
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Não foi possível', mensagem: mensagemDaApi(error) });
      return;
    }
    setRacao(data ?? null);
    setAviso({ tipo: 'sucesso', titulo: 'Pacote novo: a conta recomeçou hoje' });
  }

  async function parar() {
    await api.DELETE('/pets/{petId}/racao', { params: { path: { petId } } });
    setAberto(false);
    setVersao((v) => v + 1);
  }

  if (!racao || !Array.isArray(racao.lojas)) return null;
  const e = racao.estoque;
  const lojas = [...racao.lojas.map((l) => ({ valor: l.empresaId, rotulo: l.nome })), { valor: SO_AVISO, rotulo: 'Nenhuma, só avisar' }];
  const total = e?.acabaEm && e.abertoEm ? Math.max(1, (Date.parse(e.acabaEm) - Date.parse(e.abertoEm)) / 86_400_000) : 1;
  const resta = e?.diasRestantes ?? 0;

  return (
    <>
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      {!e ? (
        <Cartao titulo="Quando a ração acaba" subtitulo="Diga o tamanho do pacote e o app lembra de comprar uns dias antes.">
          <Botao titulo="Acompanhar a ração" icone="package-variant-closed" variante="secundaria" onPress={abrir} />
        </Cartao>
      ) : (
        <Cartao
          titulo={
            e.acabaEm
              ? resta > 0
                ? `A ração acaba por volta de ${dataBr(e.acabaEm).slice(0, 5)} (${resta} ${resta === 1 ? 'dia' : 'dias'})`
                : 'A ração já deve ter acabado'
              : 'Informe quanto o pet come por dia'
          }
          subtitulo={[
            `Pacote de ${(e.pacoteGramas / 1000).toLocaleString('pt-BR')} kg aberto em ${dataBr(e.abertoEm)}`,
            racao.consumoDiarioGramas ? `${racao.consumoDiarioGramas} g por dia, ${ORIGEM[racao.origemDoConsumo ?? ''] ?? 'pela conta'}` : null,
            e.lojaNome ? `lembrete com a ${e.lojaNome}` : 'só o lembrete',
          ]
            .filter(Boolean)
            .join(' · ')}
        >
          <View style={estilos.trilho} accessible accessibilityRole="progressbar" accessibilityLabel="Ração que resta" accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(1, Math.max(0, resta / total)) * 100) }}>
            <View style={[estilos.barra, { width: `${Math.min(1, Math.max(0, resta / total)) * 100}%`, backgroundColor: resta <= 5 ? cores.alerta : cores.secundaria }]} />
          </View>
          <View style={estilos.acoes}>
            <Botao titulo="Abri um pacote novo" icone="refresh" variante="secundaria" onPress={() => void pacoteNovo()} />
            {e.empresaId && e.lojaNome && (
              <Botao
                titulo={`Ver a ração na ${e.lojaNome}`}
                variante="texto"
                onPress={() => router.push({ pathname: '/produtos', params: { empresaId: e.empresaId!, empresa: e.lojaNome! } })}
              />
            )}
            <Botao titulo="Alterar" variante="texto" onPress={abrir} />
          </View>
        </Cartao>
      )}

      <Gaveta aberta={aberto} titulo="Ração do pacote" aoFechar={() => setAberto(false)}>
        <Campo seletor="numero" passo={0.5} rotulo="Tamanho do pacote (kg)" keyboardType="decimal-pad" value={form.pacote} onChangeText={(t) => setForm({ ...form, pacote: t })} />
        <Campo seletor="data" rotulo="Aberto em (DD/MM/AAAA)" keyboardType="number-pad" value={form.abertoEm} onChangeText={(t) => setForm({ ...form, abertoEm: mascararData(t) })} />
        <Campo seletor="numero" passo={10}
          rotulo={racao.origemDoConsumo && racao.origemDoConsumo !== 'INFORMADO' ? `Gramas por dia (opcional; hoje uso ${racao.consumoDiarioGramas} g)` : 'Gramas por dia'}
          keyboardType="number-pad"
          value={form.consumo}
          onChangeText={(t) => setForm({ ...form, consumo: t.replace(/\D/g, '') })}
        />
        <Texto variante="legenda" negrito>
          Onde comprar de novo
        </Texto>
        <Opcoes rotulo="Loja padrão" opcoes={lojas} valor={form.loja} aoMudar={(v) => setForm({ ...form, loja: v })} />
        {racao.lojas.length === 0 && (
          <Texto variante="legenda" cor={cores.textoSecundario}>
            Nenhuma loja do Jaguara onde você é cliente vende ração ainda; o app só avisa.
          </Texto>
        )}
        <Botao titulo="Salvar" larguraTotal carregando={salvando} onPress={() => void salvar()} />
        {e && <Botao titulo="Parar de acompanhar" variante="texto" onPress={() => void parar()} />}
      </Gaveta>
    </>
  );
}

const estilos = criarEstilos(() => ({
  trilho: { height: 10, borderRadius: raio.padrao, backgroundColor: cores.desabilitado, overflow: 'hidden', alignSelf: 'stretch' },
  barra: { height: '100%' },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
}));
