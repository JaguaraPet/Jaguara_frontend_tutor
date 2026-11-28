import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import type { ComponentProps } from 'react';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../../../api/cliente';
import type { components } from '../../../api/esquema';
import { Alerta, Botao, Esqueleto, Gaveta, Opcoes, Tela, Texto, Vazio } from '../../../componentes';
import { cores, espaco, raio } from '../../../tema/tokens';
import { criarEstilos } from '../../../tema/estilos';

type Item = components['schemas']['ItemLinhaDoTempo'];
type TipoItem = NonNullable<Item['tipo']>;
type Filtro = TipoItem | 'TODOS';

const ROTULO: Record<TipoItem, { rotulo: string; icone: ComponentProps<typeof MaterialCommunityIcons>['name'] }> = {
  VACINACAO: { rotulo: 'Vacina', icone: 'needle' },
  EXAME: { rotulo: 'Exame', icone: 'flask' },
  TRATAMENTO: { rotulo: 'Medicamento', icone: 'pill' },
  EVENTO: { rotulo: 'Compromisso', icone: 'calendar' },
  ATENDIMENTO: { rotulo: 'Atendimento', icone: 'stethoscope' },
  SINTOMA: { rotulo: 'Sintoma', icone: 'clipboard-pulse-outline' },
  FOTO: { rotulo: 'Foto', icone: 'image' },
};

const FILTROS: { valor: Filtro; rotulo: string }[] = [
  { valor: 'TODOS', rotulo: 'Tudo' },
  ...(Object.keys(ROTULO) as TipoItem[]).map((t) => ({ valor: t, rotulo: ROTULO[t].rotulo })),
];

const reais = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;

/** "R$ 120,00 · pago", "R$ 120,00 · falta R$ 40,00" ou "sem custo" (pacote, plano). */
function situacaoDoValor(i: Item): { texto: string; aberto: boolean } | null {
  if (i.valor === undefined) return null;
  const pago = i.pago ?? 0;
  if (i.valor === 0) return { texto: 'Sem custo (pacote ou plano)', aberto: false };
  if (pago >= i.valor) return { texto: `${reais(i.valor)} · pago`, aberto: false };
  return { texto: `${reais(i.valor)} · falta ${reais(i.valor - pago)}`, aberto: true };
}

const quando = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Sao_Paulo' }) : '';

/** Linha do tempo do pet (UC-35): vacinas, exames, remédios, compromissos e atendimentos em ordem. */
export default function LinhaDoTempo() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const [itens, setItens] = useState<Item[] | null>(null);
  const [erro, setErro] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>('TODOS');
  /** Atendimento aberto na gaveta: o que foi feito, quanto custou e se falta pagar. */
  const [aberto, setAberto] = useState<Item | null>(null);

  useEffect(() => {
    let ativo = true;
    void api.GET('/pets/{petId}/linha-do-tempo', { params: { path: { petId } } }).then(({ data, error }) => {
      if (!ativo) return;
      setErro(!!error);
      setItens(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [petId]);

  // Mais recentes primeiro na tela; a API devolve em ordem cronológica.
  const visiveis = [...(itens ?? [])].reverse().filter((i) => filtro === 'TODOS' || i.tipo === filtro);

  return (
    <Tela titulo="Linha do tempo" subtitulo="Tudo o que aconteceu com o pet, do mais recente ao mais antigo.">
      {erro && <Alerta tipo="erro" titulo="Linha do tempo indisponível" />}
      <Opcoes<Filtro> rotulo="Mostrar" opcoes={FILTROS} valor={filtro} aoMudar={setFiltro} />
      {itens === null ? (
        <Esqueleto rotulo="Carregando a linha do tempo" />
      ) : visiveis.length === 0 ? (
        <Vazio icone="timeline-text-outline" titulo="Nada registrado ainda." />
      ) : (
        <View style={estilos.lista}>
          {visiveis.map((i, n) => {
            const info = ROTULO[i.tipo ?? 'EVENTO'];
            const valor = situacaoDoValor(i);
            const tocavel = i.tipo === 'ATENDIMENTO' && valor !== null;
            return (
              <Pressable
                key={`${i.tipo}-${i.referenciaId}-${n}`}
                style={({ pressed }) => [estilos.item, tocavel && pressed && estilos.pressionado]}
                disabled={!tocavel}
                onPress={() => setAberto(i)}
                accessible
                accessibilityRole={tocavel ? 'button' : undefined}
                accessibilityLabel={`${quando(i.data)}, ${info.rotulo}: ${i.titulo}${valor ? `, ${valor.texto}` : ''}`}
                accessibilityHint={tocavel ? 'Abre o atendimento' : undefined}
              >
                <View style={estilos.marca}>
                  <MaterialCommunityIcons name={info.icone} size={18} color={cores.sobreCor} />
                </View>
                <View style={estilos.texto}>
                  <Texto variante="legenda" cor={cores.textoSecundario}>
                    {quando(i.data)} · {info.rotulo}
                  </Texto>
                  <Texto>{i.titulo}</Texto>
                  {valor && (
                    <View style={[estilos.valor, valor.aberto && estilos.valorAberto]}>
                      <Texto variante="legenda" negrito cor={valor.aberto ? cores.erro : cores.texto}>
                        {valor.texto}
                      </Texto>
                    </View>
                  )}
                  {i.imagemUrl && (
                    <Image source={{ uri: i.imagemUrl }} style={estilos.foto} contentFit="cover" accessibilityLabel={i.titulo} />
                  )}
                </View>
                {tocavel && <MaterialCommunityIcons name="chevron-right" size={22} color={cores.textoSecundario} />}
              </Pressable>
            );
          })}
        </View>
      )}
      <Gaveta aberta={!!aberto} titulo={aberto?.titulo ?? 'Atendimento'} aoFechar={() => setAberto(null)}>
        {aberto && <DetalheDoAtendimento item={aberto} aoFechar={() => setAberto(null)} />}
      </Gaveta>
    </Tela>
  );
}

/** O atendimento da linha do tempo: quando, o que foi feito, o valor e, se faltar, pagar. */
function DetalheDoAtendimento({ item, aoFechar }: { item: Item; aoFechar: () => void }) {
  const valor = item.valor ?? 0;
  const pago = item.pago ?? 0;
  const falta = Math.max(0, Math.round((valor - pago) * 100) / 100);
  return (
    <View style={estilos.detalhe}>
      <Texto variante="legenda" cor={cores.textoSecundario}>
        {quando(item.data)}
      </Texto>
      {item.detalhe ? (
        <View style={estilos.bloco}>
          <Texto variante="legenda" negrito>
            O que foi feito
          </Texto>
          <Texto>{item.detalhe}</Texto>
        </View>
      ) : null}
      <View style={estilos.contas}>
        <View style={estilos.conta}>
          <Texto variante="legenda" cor={cores.textoSecundario}>
            Valor
          </Texto>
          <Texto negrito>{reais(valor)}</Texto>
        </View>
        <View style={estilos.conta}>
          <Texto variante="legenda" cor={cores.textoSecundario}>
            Pago
          </Texto>
          <Texto negrito>{reais(pago)}</Texto>
        </View>
        <View style={estilos.conta}>
          <Texto variante="legenda" cor={cores.textoSecundario}>
            Falta
          </Texto>
          <Texto negrito cor={falta > 0 ? cores.erro : cores.texto}>{reais(falta)}</Texto>
        </View>
      </View>
      {falta > 0 && item.agendamentoId ? (
        <Botao
          titulo={`Pagar ${reais(falta)}`}
          larguraTotal
          onPress={() => {
            aoFechar();
            router.push({
              pathname: '/pagar/[agendamentoId]',
              params: { agendamentoId: item.agendamentoId!, servico: item.titulo ?? 'Atendimento', valor: String(falta), tipo: 'atendimento' },
            });
          }}
        />
      ) : null}
      <Botao
        titulo="Ver pagamentos e recibos"
        variante="secundaria"
        larguraTotal
        onPress={() => {
          aoFechar();
          router.push('/pagamentos');
        }}
      />
    </View>
  );
}

const estilos = criarEstilos(() => ({
  lista: { gap: espaco.md, alignSelf: 'stretch' },
  item: { flexDirection: 'row', gap: espaco.md, alignItems: 'flex-start' },
  pressionado: { opacity: 0.7 },
  valor: {
    alignSelf: 'flex-start',
    paddingHorizontal: espaco.sm,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: cores.superficie,
  },
  valorAberto: { backgroundColor: cores.destaqueFundo },
  detalhe: { gap: espaco.md },
  bloco: { gap: espaco.xs },
  contas: { flexDirection: 'row', gap: espaco.sm },
  conta: {
    flex: 1,
    gap: 2,
    padding: espaco.sm,
    borderRadius: raio.padrao,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.elevado,
  },
  marca: {
    width: 32,
    height: 32,
    borderRadius: raio.padrao * 2,
    backgroundColor: cores.secundaria,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texto: { flex: 1, gap: espaco.xs },
  foto: { width: '100%', aspectRatio: 4 / 3, borderRadius: raio.padrao * 2 },
}));
