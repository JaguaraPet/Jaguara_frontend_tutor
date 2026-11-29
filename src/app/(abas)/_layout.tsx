import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Redirect, router, Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { ComponentProps } from 'react';
import { avisar } from '../../componentes';
import { atualizarNaoLidas, marcarLida } from '../../notificacoes/naoLidas';
import { ouvirAdiamentos, ouvirAvisos, registrarAparelho } from '../../notificacoes/push';
import { temTermoPendente } from '../../privacidade/termos';
import { useUsuario } from '../../sessao/useUsuario';
import { familiaPorPeso } from '../../tema/fontes';
import { Dock, DentroDaDock } from '../../componentes/Dock';
import { ABAS } from '../../navegacao/abas';
import { cores } from '../../tema/tokens';

type NomeIcone = ComponentProps<typeof MaterialCommunityIcons>['name'];

const abas = ABAS;
const ICONES = Object.fromEntries(abas.map((a) => [a.nome, a.icone]));

/** As abas exigem login: sem sessão, o tutor vai para as boas-vindas. */
export default function LayoutAbas() {
  const usuario = useUsuario();
  const usuarioId = usuario?.id;
  const [termoPendente, setTermoPendente] = useState(false);

  // Com a sessão aberta, registra o aparelho para os lembretes por push (UC-31).
  useEffect(() => {
    if (usuarioId) void registrarAparelho().catch(() => null);
  }, [usuarioId]);

  // Número do sino e do ícone: ao entrar, ao voltar para o app e quando chega um aviso.
  useEffect(() => {
    if (!usuarioId) return;
    const atualizar = () => void atualizarNaoLidas().catch(() => null);
    atualizar();
    const volta = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') atualizar();
    });
    const parar = ouvirAvisos({
      aoChegar: atualizar,
      // Tocou no aviso: conta como lido e abre a lista de notificações.
      aoAbrir: (notificacaoId) => {
        if (notificacaoId) void marcarLida(notificacaoId).catch(() => null);
        else atualizar();
        router.push('/notificacoes');
      },
    });
    return () => {
      volta.remove();
      parar();
    };
  }, [usuarioId]);

  // "Lembrar em 15 min" tocado no aviso: adia pela API e confirma num aviso curto.
  useEffect(() => {
    if (!usuarioId) return;
    return ouvirAdiamentos((ok) =>
      avisar(ok ? 'Combinado: lembro de novo em 15 minutos' : 'Não foi possível adiar o lembrete', ok ? 'sucesso' : 'erro'),
    );
  }, [usuarioId]);

  // CT-46-03: versão nova de termo obrigatório pede aceite antes das demais telas.
  useEffect(() => {
    if (usuarioId) void temTermoPendente().then(setTermoPendente).catch(() => null);
  }, [usuarioId]);

  if (!usuario) return <Redirect href="/boas-vindas" />;
  if (termoPendente) return <Redirect href="/termos-pendentes" />;

  return (
    <DentroDaDock.Provider value>
    <Tabs
      tabBar={(props) => <Dock {...props} icones={ICONES} />}
      screenOptions={{
        headerShown: false,
        // Trocar de aba desliza o conteúdo de leve, em vez de piscar.
        animation: 'shift',
        sceneStyle: { backgroundColor: cores.fundo },
        tabBarActiveTintColor: cores.destaque,
        tabBarInactiveTintColor: cores.textoSecundario,
        tabBarLabelStyle: { fontFamily: familiaPorPeso('600'), fontSize: 12 },
        // A dock flutua por cima do conteúdo: o fundo da tela continua atrás dela.
        tabBarStyle: { position: 'absolute', backgroundColor: 'transparent', borderTopWidth: 0, elevation: 0 },
      }}
    >
      {abas.map((aba) => (
        <Tabs.Screen
          key={aba.nome}
          name={aba.nome}
          options={{
            title: aba.titulo,
            tabBarAccessibilityLabel: aba.titulo,
            tabBarIcon: ({ color, size, focused }) => (
              <MaterialCommunityIcons
                name={focused ? aba.icone : (`${aba.icone}-outline` as NomeIcone)}
                size={size}
                color={color as string}
              />
            ),
          }}
        />
      ))}
    </Tabs>
    </DentroDaDock.Provider>
  );
}
