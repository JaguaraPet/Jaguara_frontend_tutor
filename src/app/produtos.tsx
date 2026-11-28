import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { Alerta, avisar, Botao, Busca, Campo, Confirmacao, Esqueleto, Gaveta, Icone, Opcoes, Tela, Texto, Vazio } from '../componentes';
import { abrirPagamento, reais } from '../pagamento/contas';
import { mensagemDaApi } from '../pets/erros';
import { criarEstilos } from '../tema/estilos';
import { alvoToqueMinimo, cores, espaco, raio } from '../tema/tokens';

type Produto = components['schemas']['Produto'];
type Categoria = components['schemas']['CategoriaProduto'];
type Empresa = components['schemas']['EmpresaPublica'];
type Pet = components['schemas']['Pet'];

const CATEGORIAS: { valor: Categoria | 'TODAS'; rotulo: string }[] = [
  { valor: 'TODAS', rotulo: 'Tudo' },
  { valor: 'ALIMENTACAO', rotulo: 'Ração' },
  { valor: 'PETISCO', rotulo: 'Petiscos' },
  { valor: 'HIGIENE', rotulo: 'Higiene' },
  { valor: 'ACESSORIO', rotulo: 'Acessórios' },
  { valor: 'BRINQUEDO', rotulo: 'Brinquedos' },
  { valor: 'MEDICAMENTO', rotulo: 'Medicamentos' },
  { valor: 'OUTRO', rotulo: 'Outros' },
];

/** Reserva em montagem: sempre de uma loja só (não é marketplace). */
interface Reserva {
  empresaId: string;
  empresa: string;
  itens: Record<string, number>;
}

/**
 * Produtos das lojas em que o tutor é cliente (ou de uma loja escolhida), com busca, tipo e foto.
 * O tutor monta a reserva numa loja e escolhe retirar ou, se a loja entrega, receber pela entrega
 * da própria loja. Paga pelo app agora ou na retirada.
 */
export default function Produtos() {
  const params = useLocalSearchParams<{ empresaId?: string; empresa?: string }>();
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [categoria, setCategoria] = useState<Categoria | 'TODAS'>('TODAS');
  const [produtos, setProdutos] = useState<Produto[] | null>(null);
  const [erro, setErro] = useState(false);
  const [reserva, setReserva] = useState<Reserva | null>(null);
  const [outraLoja, setOutraLoja] = useState<Produto | null>(null);
  const [finalizando, setFinalizando] = useState(false);

  const [versao, setVersao] = useState(0);
  const carregar = () => setVersao((v) => v + 1);

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/produtos', {
        params: {
          query: {
            ...(params.empresaId ? { empresaId: params.empresaId } : {}),
            ...(termo.trim() ? { busca: termo.trim() } : {}),
            ...(categoria !== 'TODAS' ? { categoria } : {}),
          },
        },
      })
      .then(({ data, error }) => {
        if (!ativo) return;
        setErro(!!error);
        setProdutos(data ?? []);
      });
    return () => {
      ativo = false;
    };
  }, [params.empresaId, termo, categoria, versao]);

  const quantidade = (p: Produto) => (reserva?.empresaId === p.empresaId ? (reserva.itens[p.id] ?? 0) : 0);

  function mudar(p: Produto, delta: number) {
    if (reserva && reserva.empresaId !== p.empresaId && delta > 0) {
      setOutraLoja(p);
      return;
    }
    const atual = quantidade(p);
    const limite = p.estoque ?? 99;
    const nova = Math.max(0, Math.min(limite, atual + delta));
    const itens = { ...(reserva?.itens ?? {}), [p.id]: nova };
    if (nova === 0) delete itens[p.id];
    setReserva(Object.keys(itens).length ? { empresaId: p.empresaId, empresa: p.empresa ?? 'Loja', itens } : null);
  }

  const escolhidos = (produtos ?? []).filter((p) => reserva?.empresaId === p.empresaId && (reserva.itens[p.id] ?? 0) > 0);
  const totalItens = escolhidos.reduce((t, p) => t + (reserva?.itens[p.id] ?? 0), 0);
  const total = escolhidos.reduce((t, p) => t + p.preco * (reserva?.itens[p.id] ?? 0), 0);

  // Agrupa por loja quando a lista mistura lojas (cada loja numa seção).
  const lojas = [...new Set((produtos ?? []).map((p) => p.empresaId))];

  return (
    <Tela
      titulo={params.empresa ? `Produtos · ${params.empresa}` : 'Produtos'}
      subtitulo="Reserve para retirar na loja ou receber pela entrega da própria loja."
      aoAtualizar={carregar}
      rodape={
        reserva && totalItens > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reservar ${totalItens} ${totalItens === 1 ? 'item' : 'itens'} em ${reserva.empresa}, ${reais(total)}`}
            onPress={() => setFinalizando(true)}
            style={({ pressed }) => [estilos.barraReserva, pressed && estilos.pressionado]}
          >
            <Icone nome="shopping-outline" tamanho={22} cor={cores.sobrePrimaria} />
            <Texto negrito cor={cores.sobrePrimaria}>
              Reservar {totalItens} {totalItens === 1 ? 'item' : 'itens'} · {reais(total)}
            </Texto>
          </Pressable>
        ) : undefined
      }
    >
      <Busca rotulo="Buscar produto" placeholder="Ração, petisco, coleira…" valor={busca} aoMudar={setBusca} aoBuscar={() => setTermo(busca)} />
      <Opcoes<Categoria | 'TODAS'>
        rotulo="Tipo"
        opcoes={CATEGORIAS}
        valor={categoria}
        aoMudar={(c) => {
          setCategoria(c);
          setProdutos(null);
        }}
      />
      {erro && <Alerta tipo="erro" titulo="Não deu para buscar os produtos agora." />}
      {produtos === null ? (
        <Esqueleto rotulo="Carregando os produtos" />
      ) : produtos.length === 0 ? (
        <Vazio
          icone="shopping-outline"
          titulo={termo || categoria !== 'TODAS' ? 'Nenhum produto com essa busca.' : 'Nenhum produto por aqui ainda.'}
          texto="Aparecem os produtos das lojas em que você é cliente."
        />
      ) : (
        lojas.map((empresaId) => {
          const daLoja = produtos.filter((p) => p.empresaId === empresaId);
          return (
            <View key={empresaId} style={estilos.secao}>
              {!params.empresaId && (
                <Texto variante="titulo2" accessibilityRole="header">
                  {daLoja[0]?.empresa ?? 'Loja'}
                </Texto>
              )}
              <View style={estilos.grade}>
                {daLoja.map((p) => (
                  <CartaoProduto key={p.id} produto={p} quantidade={quantidade(p)} aoMudar={(d) => mudar(p, d)} />
                ))}
              </View>
            </View>
          );
        })
      )}

      <Confirmacao
        aberta={!!outraLoja}
        titulo="Cada reserva é de uma loja"
        mensagem={`Você está reservando em ${reserva?.empresa ?? 'outra loja'}. Termine essa reserva ou comece uma nova em ${outraLoja?.empresa ?? 'outra loja'}.`}
        confirmar="Começar nova reserva"
        cancelar="Continuar a atual"
        aoConfirmar={() => {
          const p = outraLoja;
          setOutraLoja(null);
          if (p) setReserva({ empresaId: p.empresaId, empresa: p.empresa ?? 'Loja', itens: { [p.id]: 1 } });
        }}
        aoCancelar={() => setOutraLoja(null)}
      />

      {reserva && (
        <FinalizarReserva
          aberta={finalizando}
          reserva={reserva}
          produtos={escolhidos}
          total={total}
          aoFechar={() => setFinalizando(false)}
          aoReservar={() => {
            setFinalizando(false);
            setReserva(null);
            carregar();
          }}
        />
      )}
    </Tela>
  );
}

function CartaoProduto({ produto: p, quantidade, aoMudar }: { produto: Produto; quantidade: number; aoMudar: (delta: number) => void }) {
  return (
    <View style={[estilos.produto, quantidade > 0 && estilos.produtoEscolhido]}>
      {p.fotoUrl ? (
        <Image source={{ uri: p.fotoUrl }} style={estilos.foto} accessibilityIgnoresInvertColors accessible={false} />
      ) : (
        <View style={[estilos.foto, estilos.semFoto]}>
          <Icone nome="package-variant-closed" tamanho={32} cor={cores.destaque} />
        </View>
      )}
      <Texto negrito numberOfLines={2}>
        {p.nome}
      </Texto>
      {p.descricao ? (
        <Texto variante="legenda" cor={cores.textoSecundario} numberOfLines={2}>
          {p.descricao}
        </Texto>
      ) : null}
      <Texto negrito cor={p.disponivel ? cores.texto : cores.textoSecundario}>{p.disponivel ? reais(p.preco) : 'Esgotado'}</Texto>
      {p.disponivel && (
        <View style={estilos.quantidade}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Tirar um ${p.nome}`}
            disabled={quantidade === 0}
            onPress={() => aoMudar(-1)}
            style={({ pressed }) => [estilos.passo, quantidade === 0 && estilos.passoDesligado, pressed && estilos.pressionado]}
          >
            <Icone nome="minus" tamanho={18} cor={cores.texto} />
          </Pressable>
          <Texto negrito accessibilityLabel={`${quantidade} de ${p.nome} na reserva`}>{quantidade}</Texto>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Pôr mais um ${p.nome} na reserva`}
            onPress={() => aoMudar(1)}
            style={({ pressed }) => [estilos.passo, estilos.passoMais, pressed && estilos.pressionado]}
          >
            <Icone nome="plus" tamanho={18} cor={cores.sobrePrimaria} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

/** Gaveta para fechar a reserva: retirar ou entrega da loja, pet (opcional) e observação. */
function FinalizarReserva({
  aberta,
  reserva,
  produtos,
  total,
  aoFechar,
  aoReservar,
}: {
  aberta: boolean;
  reserva: Reserva;
  produtos: Produto[];
  total: number;
  aoFechar: () => void;
  aoReservar: () => void;
}) {
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [pets, setPets] = useState<Pet[]>([]);
  const [entrega, setEntrega] = useState<'RETIRADA' | 'ENTREGA_DA_LOJA'>('RETIRADA');
  const [endereco, setEndereco] = useState('');
  const [petId, setPetId] = useState('');
  const [observacao, setObservacao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!aberta) return;
    let ativo = true;
    void Promise.all([
      api.GET('/empresas/{empresaId}', { params: { path: { empresaId: reserva.empresaId } } }),
      api.GET('/pets'),
    ]).then(([e, p]) => {
      if (!ativo) return;
      setEmpresa(e.data ?? null);
      setPets((p.data?.itens ?? []).filter((x) => x.status === 'ATIVO'));
    });
    return () => {
      ativo = false;
    };
  }, [aberta, reserva.empresaId]);

  async function reservar() {
    if (entrega === 'ENTREGA_DA_LOJA' && !endereco.trim()) {
      setErro('Informe o endereço para a loja entregar.');
      return;
    }
    setEnviando(true);
    setErro(null);
    const { data, error } = await api.POST('/pedidos', {
      body: {
        empresaId: reserva.empresaId,
        itens: produtos.map((p) => ({ produtoId: p.id, quantidade: reserva.itens[p.id] ?? 1 })),
        entrega,
        ...(entrega === 'ENTREGA_DA_LOJA' ? { enderecoEntrega: endereco.trim() } : {}),
        ...(petId ? { petId } : {}),
        ...(observacao.trim() ? { observacao: observacao.trim() } : {}),
      },
    });
    setEnviando(false);
    if (error || !data) {
      setErro(mensagemDaApi(error));
      return;
    }
    avisar(`Pedido ${data.codigo} reservado. ${reserva.empresa} vai separar.`);
    aoReservar();
    abrirPagamento('pedido', data.id, `Pedido ${data.codigo}`, data.saldo);
  }

  return (
    <Gaveta aberta={aberta} titulo={`Reservar em ${reserva.empresa}`} aoFechar={aoFechar}>
      {erro && <Alerta tipo="erro" titulo="Reserva não feita" mensagem={erro} />}
      {produtos.map((p) => (
        <Texto key={p.id}>
          {reserva.itens[p.id]} × {p.nome} · {reais(p.preco * (reserva.itens[p.id] ?? 0))}
        </Texto>
      ))}
      <Texto negrito>Total {reais(total)}</Texto>
      <Opcoes<'RETIRADA' | 'ENTREGA_DA_LOJA'>
        rotulo="Como receber"
        opcoes={[
          { valor: 'RETIRADA', rotulo: 'Retirar na loja' },
          ...(empresa?.fazEntrega ? [{ valor: 'ENTREGA_DA_LOJA' as const, rotulo: 'Entrega da loja' }] : []),
        ]}
        valor={entrega}
        aoMudar={setEntrega}
      />
      {entrega === 'ENTREGA_DA_LOJA' ? (
        <>
          {empresa?.regrasEntrega ? (
            <Texto variante="legenda" cor={cores.textoSecundario}>
              {empresa.regrasEntrega}
            </Texto>
          ) : null}
          <Campo rotulo="Endereço da entrega" value={endereco} onChangeText={setEndereco} maxLength={255} />
          <Texto variante="legenda" cor={cores.textoSecundario}>
            A entrega é feita pela própria loja, não pelo Jaguara. Combine detalhes pelo chat com a loja.
          </Texto>
        </>
      ) : (
        !empresa?.fazEntrega && (
          <Texto variante="legenda" cor={cores.textoSecundario}>
            Esta loja não faz entrega: a reserva fica separada para você retirar.
          </Texto>
        )
      )}
      {pets.length > 0 && (
        <Opcoes<string>
          rotulo="Para qual pet (opcional)"
          opcoes={[{ valor: '', rotulo: 'Nenhum' }, ...pets.map((p) => ({ valor: p.id ?? '', rotulo: p.nome ?? 'Pet' }))]}
          valor={petId}
          aoMudar={setPetId}
        />
      )}
      <Campo rotulo="Observação (opcional)" value={observacao} onChangeText={setObservacao} maxLength={500} multiline />
      <Botao titulo="Reservar e ir para o pagamento" larguraTotal carregando={enviando} onPress={() => void reservar()} />
      <Texto variante="legenda" cor={cores.textoSecundario}>
        Pague agora pelo app ou deixe para pagar na loja: o pedido fica em Pagamentos.
      </Texto>
      <Botao titulo="Ver meus pedidos" variante="texto" onPress={() => router.push({ pathname: '/pagamentos', params: { parte: 'pedidos' } })} />
    </Gaveta>
  );
}

const estilos = criarEstilos(() => ({
  secao: { gap: espaco.sm },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
  produto: {
    flexGrow: 1,
    flexBasis: 150,
    maxWidth: 260,
    gap: espaco.xs,
    padding: espaco.sm,
    borderRadius: raio.cartao,
    // Borda sempre com 2: ao escolher, só muda a cor (sem o cartão crescer e a grade pular).
    borderWidth: 2,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.elevado,
  },
  produtoEscolhido: { borderColor: cores.primaria },
  foto: { width: '100%', aspectRatio: 1, borderRadius: raio.padrao },
  semFoto: { alignItems: 'center', justifyContent: 'center', backgroundColor: cores.destaqueFundo },
  quantidade: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: espaco.xs },
  passo: {
    width: alvoToqueMinimo,
    height: alvoToqueMinimo,
    borderRadius: alvoToqueMinimo / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.elevado,
  },
  passoMais: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  passoDesligado: { opacity: 0.4 },
  pressionado: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  barraReserva: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaco.sm,
    minHeight: alvoToqueMinimo + 8,
    paddingHorizontal: espaco.lg,
    borderRadius: 999,
    backgroundColor: cores.primaria,
  },
}));
