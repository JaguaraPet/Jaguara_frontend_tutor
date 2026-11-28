import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { api } from '../../api/cliente';
import { duracao, local, preco, rotuloCategoria, rotuloTipo } from '../../catalogo/catalogo';
import type { EmpresaPublica, Servico } from '../../catalogo/catalogo';
import { Abas, Alerta, Botao, Cartao, Esqueleto, Icone, PainelDaAba, Tela, Texto, Vazio } from '../../componentes';
import type { Aba } from '../../componentes';
import { criarEstilos } from '../../tema/estilos';
import { cores, espaco, raio } from '../../tema/tokens';

const FALHA = 'Não deu para abrir a empresa agora. Tente de novo.';

const PAGAMENTO: Record<string, string> = {
  PIX: 'PIX',
  CARTAO_CREDITO: 'cartão de crédito',
  CARTAO_DEBITO: 'cartão de débito',
  DINHEIRO: 'dinheiro',
  BOLETO: 'boleto',
};
const rotuloPagamento = (forma: string) => PAGAMENTO[forma] ?? forma;

type Parte = 'servicos' | 'sobre';

/**
 * Perfil público da empresa e catálogo de serviços ativos (UC-33): logo no topo, nota e preço
 * em destaque, e o resto em abas (Serviços e Sobre) para não rolar sem fim.
 */
export default function PerfilEmpresa() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const [empresa, setEmpresa] = useState<EmpresaPublica | null>(null);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [parte, setParte] = useState<Parte>('servicos');
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;
    const carregar = async () => {
      const caminho = { params: { path: { empresaId } } };
      const [perfil, catalogo] = await Promise.all([
        api.GET('/empresas/{empresaId}', caminho),
        api.GET('/empresas/{empresaId}/servicos', caminho),
      ]);
      if (!ativo) return;
      if (!perfil.data) {
        setErro(perfil.response.status === 404 ? 'Esta empresa não está mais disponível.' : FALHA);
        return;
      }
      setEmpresa(perfil.data);
      setServicos((catalogo.data ?? []).filter((s) => s.ativo !== false));
    };
    carregar().catch(() => {
      if (ativo) setErro(FALHA);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId, versao]);

  if (erro) {
    return (
      <Tela titulo="Empresa">
        <Alerta tipo="erro" titulo="Empresa indisponível" mensagem={erro} />
        <Botao titulo="Voltar para a busca" variante="secundaria" onPress={() => router.back()} />
      </Tela>
    );
  }
  if (!empresa) {
    return (
      <Tela titulo="Empresa">
        <Esqueleto rotulo="Carregando a empresa" />
      </Tela>
    );
  }

  const nome = empresa.nomeFantasia ?? 'Empresa';
  const abas: Aba<Parte>[] = [
    { chave: 'servicos', rotulo: 'Serviços', contador: servicos.length },
    { chave: 'sobre', rotulo: 'Sobre' },
  ];
  const whatsapp = empresa.whatsapp ? `https://wa.me/55${empresa.whatsapp.replace(/\D/g, '')}` : null;

  return (
    <Tela
      titulo={nome}
      subtitulo={[rotuloTipo(empresa.tipo), local(empresa)].filter(Boolean).join(' · ')}
      capa={{ imagem: empresa.logoUrl, inicial: nome, descricao: `Logo de ${nome}` }}
      aoAtualizar={() => setVersao((v) => v + 1)}
    >
      <View style={estilos.destaques}>
        {typeof empresa.notaMedia === 'number' && (empresa.totalAvaliacoes ?? 0) > 0 && (
          <View style={estilos.selo} accessibilityLabel={`Nota ${empresa.notaMedia.toLocaleString('pt-BR')} em ${empresa.totalAvaliacoes} avaliações`}>
            <Icone nome="star" tamanho={16} cor={cores.destaque} />
            <Texto negrito>{empresa.notaMedia.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}</Texto>
            <Texto variante="legenda" cor={cores.textoSecundario}>
              ({empresa.totalAvaliacoes})
            </Texto>
          </View>
        )}
        {typeof empresa.precoAPartirDe === 'number' && (
          <View style={estilos.selo}>
            <Icone nome="tag-outline" tamanho={16} cor={cores.secundaria} />
            <Texto variante="legenda">a partir de {preco(empresa.precoAPartirDe)}</Texto>
          </View>
        )}
      </View>

      <View style={estilos.acoes}>
        <View style={estilos.acaoPrincipal}>
          <Botao
            titulo="Conversar"
            icone="chat-outline"
            larguraTotal
            onPress={() =>
              router.push({ pathname: '/chat/[empresaId]', params: { empresaId: empresa.id!, empresa: nome } })
            }
          />
        </View>
        {whatsapp && (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`WhatsApp ${empresa.whatsapp}`}
            onPress={() => void Linking.openURL(whatsapp)}
            style={({ pressed }) => [estilos.circulo, pressed && { transform: [{ scale: 0.94 }] }]}
          >
            <Icone nome="whatsapp" tamanho={24} cor={cores.secundaria} />
          </Pressable>
        )}
      </View>

      <Abas abas={abas} ativa={parte} aoMudar={setParte} rotulo="Partes da página da empresa" />

      <PainelDaAba chave={parte}>
        {parte === 'servicos' &&
          (servicos.length === 0 ? (
            <Vazio icone="storefront-outline" titulo="Nenhum serviço ativo" texto="Esta empresa ainda não tem serviços para pedir pelo app." />
          ) : (
            <View style={estilos.lista}>
              {servicos.map((servico) => (
                <Cartao key={servico.id} titulo={servico.nome} subtitulo={rotuloCategoria(servico.categoria)}>
                  <Texto>{servico.descricao}</Texto>
                  <View style={estilos.linha}>
                    <Texto negrito>{preco(servico.preco)}</Texto>
                    <Texto variante="legenda" cor={cores.textoSecundario}>
                      {duracao(servico.duracaoMinutos)}
                    </Texto>
                  </View>
                  <Botao
                    titulo="Solicitar agendamento"
                    variante="secundaria"
                    accessibilityLabel={`Solicitar ${servico.nome}`}
                    onPress={() =>
                      router.push({
                        pathname: '/solicitar/[servicoId]',
                        params: { servicoId: servico.id!, servico: servico.nome, empresa: nome },
                      })
                    }
                  />
                </Cartao>
              ))}
            </View>
          ))}

        {parte === 'sobre' && (
          <View style={estilos.lista}>
            {empresa.descricao ? (
              <Cartao titulo="Quem somos">
                <Texto>{empresa.descricao}</Texto>
              </Cartao>
            ) : null}
            {(empresa.horarioFuncionamento || empresa.whatsapp || empresa.telefone || empresa.formasPagamento?.length) && (
              <Cartao titulo="Como funciona">
                {empresa.horarioFuncionamento ? (
                  <View style={estilos.contato}>
                    <Icone nome="clock-outline" tamanho={18} cor={cores.textoSecundario} />
                    <Texto style={estilos.contatoTexto}>{empresa.horarioFuncionamento}</Texto>
                  </View>
                ) : null}
                {empresa.whatsapp ? (
                  <View style={estilos.contato}>
                    <Icone nome="whatsapp" tamanho={18} cor={cores.secundaria} />
                    <Texto cor={cores.secundaria} accessibilityRole="link" onPress={() => whatsapp && void Linking.openURL(whatsapp)}>
                      WhatsApp {empresa.whatsapp}
                    </Texto>
                  </View>
                ) : empresa.telefone ? (
                  <View style={estilos.contato}>
                    <Icone nome="phone-outline" tamanho={18} cor={cores.textoSecundario} />
                    <Texto>{empresa.telefone}</Texto>
                  </View>
                ) : null}
                {empresa.instagram ? (
                  <View style={estilos.contato}>
                    <Icone nome="instagram" tamanho={18} cor={cores.textoSecundario} />
                    <Texto>@{empresa.instagram.replace(/^@/, '')}</Texto>
                  </View>
                ) : null}
                {empresa.formasPagamento?.length ? (
                  <Texto variante="legenda">Aceita: {empresa.formasPagamento.map(rotuloPagamento).join(', ')}</Texto>
                ) : null}
              </Cartao>
            )}
            {empresa.politicaCancelamento ? (
              <Alerta tipo="info" titulo="Cancelamento" mensagem={empresa.politicaCancelamento} />
            ) : null}
          </View>
        )}
      </PainelDaAba>
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  lista: { gap: espaco.md },
  linha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  contato: { flexDirection: 'row', alignItems: 'center', gap: espaco.sm },
  contatoTexto: { flex: 1 },
  destaques: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: espaco.sm },
  selo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.xs,
    paddingVertical: espaco.xs,
    paddingHorizontal: espaco.md,
    borderRadius: raio.pilula,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.cartao,
  },
  acoes: { flexDirection: 'row', alignItems: 'center', gap: espaco.sm },
  acaoPrincipal: { flex: 1 },
  circulo: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: cores.secundaria,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
