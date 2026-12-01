import * as roteador from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** De quanto em quanto tempo a tela aberta busca de novo na API. */
export const ATUALIZAR_MS = 20_000;

type Efeito = () => void | (() => void);

/** Na tela do app vale o foco da navegação; fora dela (testes sem o roteador), a montagem. */
const useFocoDaTela: (efeito: Efeito) => void =
  typeof roteador.useFocusEffect === 'function'
    ? roteador.useFocusEffect
    : function useMontagem(efeito: Efeito) {
        useEffect(efeito, [efeito]);
      };

/**
 * Mantém a tela em dia sem precisar sair e voltar: enquanto ela está aberta e o app na frente,
 * chama `recarregar` a cada 20 segundos e também quando a pessoa volta para o app. Serve para
 * pedidos, agendamentos, avisos e pagamentos que mudam do lado da empresa.
 */
export function useAtualizarSozinho(recarregar: () => void, intervalo = ATUALIZAR_MS) {
  const atual = useRef(recarregar);
  useEffect(() => {
    atual.current = recarregar;
  }, [recarregar]);

  useFocoDaTela(
    useCallback(() => {
      const id = setInterval(() => {
        if (AppState.currentState === 'active') atual.current();
      }, intervalo);
      const volta = AppState.addEventListener('change', (estado) => {
        if (estado === 'active') atual.current();
      });
      return () => {
        clearInterval(id);
        volta.remove();
      };
    }, [intervalo]),
  );
}
