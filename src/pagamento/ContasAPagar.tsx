import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { api } from '../api/cliente';
import { Botao, Cartao } from '../componentes';
import { reais } from './contas';
import type { Conta } from './contas';

/**
 * Pagamentos pendentes no Início: quanto falta pagar e em quantas contas, com o atalho direto
 * para "A pagar". Some quando não há nada em aberto. Antes isso só aparecia em
 * Perfil > Pagamentos > A pagar.
 */
export function ContasAPagar({ versao }: { versao: number }) {
  const [contas, setContas] = useState<Conta[]>([]);

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/contas')
      .then(({ data }) => {
        if (ativo) setContas((data ?? []).filter((c) => c.saldo > 0));
      })
      .catch(() => null);
    return () => {
      ativo = false;
    };
  }, [versao]);

  if (contas.length === 0) return null;
  const total = contas.reduce((soma, c) => soma + c.saldo, 0);
  const noApp = contas.filter((c) => c.pagavelNoApp).length;
  const quantas = `${contas.length} ${contas.length === 1 ? 'conta' : 'contas'}`;
  return (
    <Cartao
      icone="cash-clock"
      titulo="Pagamentos pendentes"
      subtitulo={`${reais(total)} em ${quantas}${noApp < contas.length ? (noApp === 0 ? ' · pagar no local' : ` · ${noApp} pelo app`) : ''}`}
    >
      <Botao
        titulo={noApp > 0 ? 'Ver e pagar' : 'Ver o que falta'}
        larguraTotal
        icone="arrow-right"
        onPress={() => router.push({ pathname: '/pagamentos', params: { parte: 'apagar' } })}
      />
    </Cartao>
  );
}
