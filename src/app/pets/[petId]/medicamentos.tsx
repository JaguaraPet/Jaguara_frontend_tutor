import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { api } from '../../../api/cliente';
import type { components } from '../../../api/esquema';
import { Abas, Alerta, Botao, BotoesEtapas, Campo, Cartao, Confirmacao, Esqueleto, Gaveta, Opcoes, PainelDaAba, ProgressoEtapas, Tela, Texto, Vazio } from '../../../componentes';
import { hojeBrasilia } from '../../../pets/datas';
import { mensagemDaApi } from '../../../pets/erros';
import { dataBr, mascararData } from '../../../pets/formulario';
import { INTERVALOS, VIAS, montarTratamento, resumoTratamento } from '../../../saude/tratamento';
import type { ValoresTratamento } from '../../../saude/tratamento';
import { mascararHora } from '../../../agenda/agenda';
import { cores } from '../../../tema/tokens';

type Tratamento = components['schemas']['Tratamento'];

/** O cadastro do remédio em duas etapas curtas. */
const ETAPAS = ['O remédio', 'Quando dar'] as const;

/** Medicamentos do pet (UC-14, RN18): cada dose vira lembrete para os responsáveis. */
export default function Medicamentos() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const [hoje] = useState(() => hojeBrasilia());
  const [parte, setParte] = useState<'uso' | 'anteriores'>('uso');
  const [lista, setLista] = useState<Tratamento[] | null>(null);
  const [formulario, setFormulario] = useState(false);
  const [v, setV] = useState<ValoresTratamento>({
    medicamento: '',
    dosagem: '',
    via: 'Oral',
    intervalo: '8',
    inicio: dataBr(hoje),
    fim: '',
    primeiraDose: '08:00',
    observacoes: '',
  });
  const [erros, setErros] = useState<Partial<Record<keyof ValoresTratamento, string>>>({});
  const [salvando, setSalvando] = useState(false);
  const [etapa, setEtapa] = useState(0);
  const [finalizando, setFinalizando] = useState<Tratamento | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);
  const [versao, setVersao] = useState(0);
  const mudar = (campo: keyof ValoresTratamento) => (valor: string) => setV((a) => ({ ...a, [campo]: valor }));

  useEffect(() => {
    let ativo = true;
    void api.GET('/pets/{petId}/tratamentos', { params: { path: { petId } } }).then(({ data }) => {
      if (ativo) setLista(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [petId, versao]);

  /** Primeira etapa: o remédio e a dose. Sem erro neles, segue para os horários. */
  function continuar() {
    const montado = montarTratamento(v, hoje);
    const daEtapa = montado.ok
      ? {}
      : Object.fromEntries(Object.entries(montado.erros).filter(([c]) => c === 'medicamento' || c === 'dosagem'));
    setErros(daEtapa);
    if (Object.keys(daEtapa).length === 0) setEtapa(1);
  }

  function fechar() {
    setFormulario(false);
    setEtapa(0);
    setErros({});
  }

  async function salvar() {
    const montado = montarTratamento(v, hoje);
    if (!montado.ok) {
      setErros(montado.erros);
      return;
    }
    setErros({});
    setSalvando(true);
    const { data, error } = await api.POST('/pets/{petId}/tratamentos', {
      params: { path: { petId } },
      body: montado.corpo,
    });
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Medicamento não salvo', mensagem: mensagemDaApi(error) });
      return;
    }
    setAviso({
      tipo: 'sucesso',
      titulo: 'Medicamento salvo',
      mensagem: `${data?.lembretesAgendados ?? 0} lembretes de dose agendados para os responsáveis.`,
    });
    fechar();
    setV((a) => ({ ...a, medicamento: '', dosagem: '', fim: '', observacoes: '' }));
    setVersao((n) => n + 1);
  }

  async function finalizar() {
    if (!finalizando?.id) return;
    const { error } = await api.POST('/tratamentos/{tratamentoId}/finalizacao', {
      params: { path: { tratamentoId: finalizando.id } },
    });
    setFinalizando(null);
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Tratamento não finalizado', mensagem: mensagemDaApi(error) }
        : { tipo: 'sucesso', titulo: 'Tratamento finalizado', mensagem: 'Os lembretes que ainda não saíram foram cancelados.' },
    );
    setVersao((n) => n + 1);
  }

  const ativos = (lista ?? []).filter((t) => t.status === 'ATIVO');
  const anteriores = (lista ?? []).filter((t) => t.status !== 'ATIVO');

  return (
    <Tela aoAtualizar={() => setVersao((n) => n + 1)} acao={{ rotulo: 'Novo medicamento', aoTocar: () => setFormulario(true) }} titulo="Medicamentos" subtitulo="Os responsáveis recebem um lembrete em cada dose.">
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      <Confirmacao
        aberta={!!finalizando}
        titulo={`Finalizar ${finalizando?.medicamento ?? ''} hoje?`}
        mensagem="Os lembretes das próximas doses são cancelados."
        confirmar="Finalizar"
        cancelar="Cancelar"
        aoConfirmar={() => void finalizar()}
        aoCancelar={() => setFinalizando(null)}
      />

      <Gaveta aberta={formulario} titulo="Novo medicamento" aoFechar={() => setFormulario(false)}>
          <ProgressoEtapas titulos={ETAPAS} atual={etapa} />
          {etapa === 0 && (
            <>
              <Campo rotulo="Medicamento" value={v.medicamento} onChangeText={mudar('medicamento')} erro={erros.medicamento} />
              <Campo rotulo="Dose" value={v.dosagem} onChangeText={mudar('dosagem')} erro={erros.dosagem} />
              <Texto variante="legenda" negrito>
                Como é dado
              </Texto>
              <Opcoes rotulo="Como é dado" opcoes={VIAS.map((x) => ({ valor: x, rotulo: x }))} valor={v.via} aoMudar={mudar('via')} />
            </>
          )}
          {etapa === 1 && (
            <>
              <Texto variante="legenda" negrito>
                De quantas em quantas horas
              </Texto>
              <Opcoes
                rotulo="Intervalo"
                opcoes={INTERVALOS.map((x) => ({ valor: x, rotulo: x === '24' ? '1 vez por dia' : `${x} em ${x} h` }))}
                valor={v.intervalo}
                aoMudar={mudar('intervalo')}
              />
              {erros.intervalo && <Texto cor={cores.erro}>{erros.intervalo}</Texto>}
              <Campo seletor="data"
                rotulo="Início (DD/MM/AAAA)"
                keyboardType="number-pad"
                value={v.inicio}
                onChangeText={(t) => mudar('inicio')(mascararData(t))}
                erro={erros.inicio}
              />
              <Campo seletor="data"
                rotulo="Fim (opcional)"
                keyboardType="number-pad"
                ajuda="Sem fim, os lembretes cobrem os próximos 30 dias."
                value={v.fim}
                onChangeText={(t) => mudar('fim')(mascararData(t))}
                erro={erros.fim}
              />
              <Campo seletor="hora"
                rotulo="Primeira dose (HH:MM)"
                keyboardType="number-pad"
                value={v.primeiraDose}
                onChangeText={(t) => mudar('primeiraDose')(mascararHora(t))}
                erro={erros.primeiraDose}
              />
              <Campo rotulo="Observações (opcional)" value={v.observacoes} onChangeText={mudar('observacoes')} multiline />
            </>
          )}
          <BotoesEtapas
            atual={etapa}
            total={ETAPAS.length}
            aoVoltar={() => setEtapa(0)}
            aoContinuar={continuar}
            tituloFinal="Salvar medicamento"
            carregando={salvando}
            aoConcluir={() => void salvar()}
          />
          <Botao titulo="Cancelar" variante="texto" onPress={() => fechar()} />
      </Gaveta>

      {lista === null ? (
        <Esqueleto rotulo="Carregando os medicamentos" />
      ) : (
        <>
          <Abas
            abas={[
              { chave: 'uso', rotulo: 'Em uso', contador: ativos.length },
              { chave: 'anteriores', rotulo: 'Anteriores' },
            ]}
            ativa={parte}
            aoMudar={setParte}
            rotulo="Medicamentos em uso e anteriores"
          />
          <PainelDaAba chave={parte}>
          {parte === 'uso' && ativos.length === 0 && (
            <Vazio icone="pill" titulo="Nenhum medicamento em uso." />
          )}
          {parte === 'uso' && ativos.map((t) => (
            <Cartao key={t.id} titulo={`${t.medicamento} · ${t.dosagem}`} subtitulo={resumoTratamento(t)}>
              <Texto variante="legenda">{t.viaAdministracao}</Texto>
              {t.observacoes ? <Texto>{t.observacoes}</Texto> : null}
              <Botao
                titulo="Finalizar"
                variante="texto"
                accessibilityLabel={`Finalizar ${t.medicamento}`}
                onPress={() => setFinalizando(t)}
              />
            </Cartao>
          ))}
          {parte === 'anteriores' && anteriores.length === 0 && (
            <Vazio icone="history" titulo="Nenhum medicamento anterior." />
          )}
          {parte === 'anteriores' &&
            anteriores.map((t) => (
              <Cartao key={t.id} titulo={`${t.medicamento} · ${t.dosagem}`} subtitulo={resumoTratamento(t)} />
            ))}
          </PainelDaAba>
        </>
      )}
    </Tela>
  );
}
