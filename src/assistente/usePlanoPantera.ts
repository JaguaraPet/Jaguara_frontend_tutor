import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { api } from '../api/cliente';

/**
 * O tutor assina o PANTERA? null enquanto consulta. Refaz ao voltar para a tela, para valer logo
 * depois de assinar. Quem assina conversa com a Pantera; quem não assina conhece o plano.
 */
export function usePlanoPantera(): boolean | null {
  const [temPlano, setTemPlano] = useState<boolean | null>(null);
  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      void api
        .GET('/assinaturas/atual')
        .then(({ data }) => {
          const situacao = data as { plano?: string; vigente?: boolean } | undefined;
          if (ativo) setTemPlano(situacao?.plano === 'PANTERA' && !!situacao.vigente);
        })
        .catch(() => ativo && setTemPlano(null));
      return () => {
        ativo = false;
      };
    }, []),
  );
  return temPlano;
}

/** Para onde o atalho da Pantera leva: a conversa (quem assina) ou o plano (quem não assina). */
export const destinoDaPantera = (temPlano: boolean | null) => (temPlano === false ? '/pantera' : '/assistente');
