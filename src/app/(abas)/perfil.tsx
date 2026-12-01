import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../../api/cliente';
import { destinoDaPantera, usePlanoPantera } from '../../assistente/usePlanoPantera';
import { Botao, Icone, IconePantera, Tela, Texto } from '../../componentes';
import type { NomeIcone } from '../../componentes/Icone';
import { removerAparelho } from '../../notificacoes/push';
import { sessao } from '../../sessao/sessao';
import { criarEstilos } from '../../tema/estilos';
import { alvoToqueMinimo, cores, espaco, raio } from '../../tema/tokens';

interface Item {
  titulo: string;
  detalhe: string;
  icone: NomeIcone;
  destino: Href;
}

/** As opções do perfil em dois grupos, cada uma com o ícone do que faz. */
const GRUPOS: { titulo: string; itens: Item[] }[] = [
  {
    titulo: 'Conta',
    itens: [
      { titulo: 'Meus dados', detalhe: 'Nome, telefone e e-mail de acesso', icone: 'account-edit-outline', destino: '/meus-dados' },
      { titulo: 'Pagamentos', detalhe: 'A pagar, histórico e reembolsos', icone: 'credit-card-outline', destino: '/pagamentos' },
      { titulo: 'Plano PANTERA', detalhe: 'Assinatura da Pantera', icone: 'crown-outline', destino: '/pantera' },
    ],
  },
  {
    titulo: 'App',
    itens: [
      { titulo: 'Configurações', detalhe: 'Aparência e preferências', icone: 'cog-outline', destino: '/configuracoes' },
      { titulo: 'Notificações', detalhe: 'Avisos e lembretes recebidos', icone: 'bell-outline', destino: '/notificacoes' },
      { titulo: 'Privacidade', detalhe: 'Dados, compartilhamentos e termos', icone: 'shield-lock-outline', destino: '/privacidade' },
      { titulo: 'Ajuda e suporte', detalhe: 'Fale com a equipe do Jaguara', icone: 'help-circle-outline', destino: '/suporte' },
    ],
  },
];

/** Aba Perfil: quem está na conta, a Pantera em destaque e as opções com ícones (UX-01, seção 3). */
export default function Perfil() {
  const [conta, setConta] = useState<{ nome?: string; email?: string } | null>(null);
  const temPantera = usePlanoPantera();

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/conta')
      .then(({ data }) => ativo && setConta((data as { nome?: string; email?: string } | undefined) ?? null))
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, []);

  const nome = conta?.nome?.trim() ?? '';

  return (
    <Tela titulo="Perfil">
      <View style={estilos.quem}>
        <View style={estilos.avatar}>
          <Texto negrito cor={cores.sobrePrimaria} style={estilos.inicial}>
            {(nome.charAt(0) || '?').toUpperCase()}
          </Texto>
        </View>
        <View style={estilos.quemTexto}>
          <Texto variante="titulo2" numberOfLines={1}>
            {nome || 'Sua conta'}
          </Texto>
          {conta?.email ? (
            <Texto variante="legenda" cor={cores.textoSecundario} numberOfLines={1}>
              {conta.email}
            </Texto>
          ) : null}
        </View>
      </View>

      {/* A Pantera em destaque: quem assina conversa, quem não assina conhece o plano. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={temPantera === false ? 'Conhecer a Pantera, a assistente com IA' : 'Conversar com a Pantera, a assistente com IA'}
        onPress={() => router.push(destinoDaPantera(temPantera))}
        style={({ pressed }) => [estilos.pantera, pressed && estilos.pressionado]}
      >
        <View style={estilos.panteraIcone}>
          <IconePantera tamanho={26} cor={cores.texto} />
        </View>
        <View style={estilos.itemTexto}>
          <Texto negrito>Pantera</Texto>
          <Texto variante="legenda" cor={cores.textoSecundario}>
            {temPantera === false
              ? 'A assistente do dia a dia do seu pet. Conheça o plano.'
              : 'Tire dúvidas da rotina do seu pet com a assistente.'}
          </Texto>
        </View>
        <Icone nome="chevron-right" tamanho={22} cor={cores.textoSecundario} />
      </Pressable>

      {GRUPOS.map((g) => (
        <View key={g.titulo} style={estilos.grupo}>
          <Texto variante="legenda" negrito cor={cores.destaque} style={estilos.grupoTitulo} accessibilityRole="header">
            {g.titulo.toUpperCase()}
          </Texto>
          <View style={estilos.lista}>
            {g.itens.map((item, i) => (
              <Pressable
                key={item.titulo}
                accessibilityRole="button"
                accessibilityLabel={item.titulo}
                accessibilityHint={item.detalhe}
                onPress={() => router.push(item.destino)}
                style={({ pressed }) => [estilos.item, i > 0 && estilos.itemComLinha, pressed && { backgroundColor: cores.superficie }]}
              >
                <View style={estilos.itemIcone}>
                  <Icone nome={item.icone} tamanho={22} cor={cores.secundaria} />
                </View>
                <View style={estilos.itemTexto}>
                  <Texto negrito>{item.titulo}</Texto>
                  <Texto variante="legenda" cor={cores.textoSecundario}>
                    {item.detalhe}
                  </Texto>
                </View>
                <Icone nome="chevron-right" tamanho={22} cor={cores.textoSecundario} />
              </Pressable>
            ))}
          </View>
        </View>
      ))}

      <Botao
        titulo="Sair"
        icone="logout"
        variante="secundaria"
        larguraTotal
        onPress={() =>
          void removerAparelho()
            .then(() => sessao.sair())
            .then(() => router.replace('/boas-vindas'))
        }
      />
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  quem: { flexDirection: 'row', alignItems: 'center', gap: espaco.md },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.primaria,
  },
  inicial: { fontSize: 24, lineHeight: 30 },
  quemTexto: { flex: 1, gap: 2 },
  pantera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.md,
    padding: espaco.md,
    borderRadius: raio.cartao,
    borderWidth: 1.5,
    borderColor: cores.destaqueBorda,
    backgroundColor: cores.destaqueFundo,
  },
  panteraIcone: {
    minWidth: 52,
    height: 44,
    paddingHorizontal: espaco.sm,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.elevado,
  },
  pressionado: { transform: [{ scale: 0.98 }] },
  grupo: { gap: espaco.xs },
  grupoTitulo: { letterSpacing: 0.8, paddingHorizontal: espaco.xs },
  lista: {
    borderRadius: raio.cartao,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.cartao,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.md,
    minHeight: alvoToqueMinimo + 16,
    paddingHorizontal: espaco.md,
    paddingVertical: espaco.sm,
  },
  itemComLinha: { borderTopWidth: 1, borderTopColor: cores.borda },
  itemIcone: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.superficie,
  },
  itemTexto: { flex: 1, gap: 2 },
}));
