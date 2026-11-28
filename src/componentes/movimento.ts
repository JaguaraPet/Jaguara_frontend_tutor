import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** "Reduzir movimento" ligado no sistema: as animações de entrada ficam de fora. */
export function useMovimentoReduzido(): boolean {
  const [reduzido, setReduzido] = useState(false);
  useEffect(() => {
    let ativo = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (ativo) setReduzido(v);
      })
      .catch(() => undefined);
    const assinatura = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduzido);
    return () => {
      ativo = false;
      assinatura?.remove();
    };
  }, []);
  return reduzido;
}
