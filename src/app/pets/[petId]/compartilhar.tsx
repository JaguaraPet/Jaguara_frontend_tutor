import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Share } from 'react-native';
import { api } from '../../../api/cliente';
import type { components } from '../../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Esqueleto, Opcoes, OpcoesMultiplas, Tela, Texto } from '../../../componentes';
import { ESCOPOS, VALIDADES, dataExpiracao, problemaNoCompartilhamento, rotuloEscopo } from '../../../pets/compartilhar';
import type { Escopo } from '../../../pets/compartilhar';
import { mensagemDaApi } from '../../../pets/erros';
import { cores } from '../../../tema/tokens';

type Compartilhamento = components['schemas']['Compartilhamento'];
type Empresa = components['schemas']['EmpresaPublica'];
type Modo = 'EMAIL' | 'EMPRESA';

const SITUACAO: Record<string, string> = { ATIVO: 'Ativo', REVOGADO: 'Revogado', EXPIRADO: 'Expirado' };

/** Compartilhar o perfil do pet por e-mail ou com uma empresa, por escopo (UC-11, RN15). */
export default function Compartilhar() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const [lista, setLista] = useState<Compartilhamento[] | null>(null);
  const [modo, setModo] = useState<Modo>('EMPRESA');
  const [email, setEmail] = useState('');
  const [recado, setRecado] = useState('');
  const [busca, setBusca] = useState('');
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [empresaId, setEmpresaId] = useState('');
  const [escopos, setEscopos] = useState<Escopo[]>(['PERFIL_BASICO']);
  const [validade, setValidade] = useState('30');
  const [link, setLink] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);
  const [versao, setVersao] = useState(0);
  // O nome de cada empresa da lista, para o tutor saber com quem compartilhou.
  const [nomes, setNomes] = useState<Record<string, string>>({});

  useEffect(() => {
    let ativo = true;
    void api.GET('/pets/{petId}/compartilhamentos', { params: { path: { petId } } }).then(({ data }) => {
      if (ativo) setLista(data ?? []);
      const ids = [...new Set((data ?? []).map((c) => c.empresaId).filter((id): id is string => !!id))];
      void Promise.all(
        ids.map((empresaId) =>
          api.GET('/empresas/{empresaId}', { params: { path: { empresaId } } }).then(({ data: e }) => [empresaId, e?.nomeFantasia ?? ''] as const),
        ),
      ).then((pares) => {
        if (ativo) setNomes(Object.fromEntries(pares.filter(([, nome]) => nome)));
      });
    });
    return () => {
      ativo = false;
    };
  }, [petId, versao]);

  async function buscarEmpresas() {
    const { data } = await api.GET('/empresas', { params: { query: { busca: busca.trim() } } });
    setEmpresas((data?.itens ?? []).slice(0, 6));
  }

  /** O que a pessoa ou empresa pode ver; "Registrar na saúde" é uma permissão à parte. */
  const paraVer = ESCOPOS.filter((e) => e.valor !== 'EDICAO_CLINICA' && (modo === 'EMPRESA' || !e.soEmpresas));

  async function compartilhar() {
    const problema = problemaNoCompartilhamento({ modo, email, empresaId, escopos });
    if (problema) {
      setAviso({ tipo: 'erro', titulo: problema });
      return;
    }
    const { data, error } = await api.POST('/pets/{petId}/compartilhamentos', {
      params: { path: { petId } },
      body: {
        escopos,
        ...(modo === 'EMAIL' ? { destinatarioEmail: email.trim(), ...(recado.trim() ? { recado: recado.trim() } : {}) } : { empresaId }),
        ...(dataExpiracao(validade) ? { dataExpiracao: dataExpiracao(validade) } : {}),
      },
    });
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Compartilhamento não criado', mensagem: mensagemDaApi(error) });
      return;
    }
    // Só o compartilhamento por e-mail tem página de link; com empresa, ela vê o pet no sistema.
    setLink(modo === 'EMAIL' ? (data?.link ?? null) : null);
    setAviso({
      tipo: 'sucesso',
      titulo: 'Perfil compartilhado',
      mensagem: modo === 'EMAIL' ? 'Enviamos o link por e-mail. Ele só aparece agora; guarde se quiser mandar de novo.' : 'A empresa já vê o que você liberou.',
    });
    setVersao((v) => v + 1);
  }

  async function revogar(c: Compartilhamento) {
    const { error } = await api.POST('/compartilhamentos/{compartilhamentoId}/revogacao', {
      params: { path: { compartilhamentoId: c.id! } },
    });
    setAviso(error ? { tipo: 'erro', titulo: 'Não foi possível revogar' } : { tipo: 'sucesso', titulo: 'Acesso revogado' });
    setVersao((v) => v + 1);
  }

  return (
    <Tela aoAtualizar={() => setVersao((v) => v + 1)} titulo="Compartilhar perfil" subtitulo="Escolha com quem e o que mostrar.">
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      {link && (
        <>
          <Botao titulo="Enviar o link" variante="secundaria" onPress={() => void Share.share({ message: link })} />
          {/* A página que quem recebe vai ver (a ficha com o recado), para conferir antes de mandar. */}
          <Botao titulo="Ver a página do link" variante="texto" icone="open-in-new" onPress={() => void Linking.openURL(link)} />
        </>
      )}

      <Cartao titulo="Novo compartilhamento">
        <Opcoes<Modo>
          rotulo="Com quem"
          opcoes={[
            { valor: 'EMPRESA', rotulo: 'Empresa no Jaguara' },
            { valor: 'EMAIL', rotulo: 'Pessoa por e-mail' },
          ]}
          valor={modo}
          aoMudar={setModo}
        />
        {modo === 'EMAIL' ? (
          <>
            <Campo rotulo="E-mail de quem recebe" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
            {/* Ficha para quem cuida (pet sitter, parente): o recado aparece no e-mail e na página do link. */}
            <Campo
              rotulo="Recado para quem cuida (opcional)"
              value={recado}
              onChangeText={setRecado}
              multiline
              maxLength={1000}
              placeholder="Ex.: meu telefone, a clínica de confiança, manias e horários do pet"
            />
          </>
        ) : (
          <>
            <Campo rotulo="Buscar empresa" value={busca} onChangeText={setBusca} onSubmitEditing={() => void buscarEmpresas()} />
            <Botao titulo="Buscar" variante="texto" onPress={() => void buscarEmpresas()} />
            {empresas.length > 0 && (
              <Opcoes rotulo="Empresa" opcoes={empresas.map((e) => ({ valor: e.id!, rotulo: e.nomeFantasia ?? '' }))} valor={empresaId} aoMudar={setEmpresaId} />
            )}
          </>
        )}
        <Texto variante="legenda" negrito>
          O que compartilhar
        </Texto>
        <OpcoesMultiplas
          rotulo="O que compartilhar"
          opcoes={paraVer}
          valores={escopos.filter((e) => paraVer.some((o) => o.valor === e))}
          aoMudar={(v) => setEscopos([...v, ...escopos.filter((e) => !paraVer.some((o) => o.valor === e))])}
          colunas={2}
          todos
        />
        {modo === 'EMPRESA' && (
          <OpcoesMultiplas
            rotulo="Permissão para a empresa"
            opcoes={ESCOPOS.filter((e) => e.valor === 'EDICAO_CLINICA')}
            valores={escopos.filter((e) => e === 'EDICAO_CLINICA')}
            aoMudar={(v) => setEscopos([...escopos.filter((e) => e !== 'EDICAO_CLINICA'), ...v])}
          />
        )}
        {modo === 'EMPRESA' && (
          <Texto variante="legenda">Peso, alimentação, rotinas, sintomas e cio: a empresa só vê, não muda nada. Desmarcado, ela não vê.</Texto>
        )}
        <Texto variante="legenda" negrito>
          Por quanto tempo
        </Texto>
        <Opcoes rotulo="Validade" opcoes={VALIDADES} valor={validade} aoMudar={setValidade} />
        <Botao titulo="Compartilhar" larguraTotal onPress={() => void compartilhar()} />
      </Cartao>

      <Texto variante="titulo2">Compartilhamentos</Texto>
      {lista === null ? (
        <Esqueleto rotulo="Carregando os compartilhamentos" />
      ) : lista.length === 0 ? (
        <Texto cor={cores.textoSecundario}>O perfil ainda não foi compartilhado.</Texto>
      ) : (
        lista.map((c) => {
          const quem = c.destinatarioEmail ?? (c.empresaId ? nomes[c.empresaId] : undefined) ?? 'Empresa';
          return (
            <Cartao
              key={c.id}
              titulo={quem}
              subtitulo={`${SITUACAO[c.status ?? ''] ?? c.status}${c.dataExpiracao ? ` · até ${new Date(c.dataExpiracao).toLocaleDateString('pt-BR')}` : ''}`}
            >
              <Texto variante="legenda">{c.escopos.map(rotuloEscopo).join(', ')}</Texto>
              {c.recado ? <Texto variante="legenda">Recado: {c.recado}</Texto> : null}
              {c.status === 'ATIVO' && (
                <Botao titulo="Revogar" variante="texto" accessibilityLabel={`Revogar acesso de ${quem}`} onPress={() => void revogar(c)} />
              )}
            </Cartao>
          );
        })
      )}
    </Tela>
  );
}
