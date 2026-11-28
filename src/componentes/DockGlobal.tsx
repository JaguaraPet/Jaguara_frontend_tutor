import { router, usePathname } from 'expo-router';
import { ABAS, abaDaTela, mostraDockGlobal } from '../navegacao/abas';
import { useUsuario } from '../sessao/useUsuario';
import { DockVisual } from './Dock';

/**
 * A dock também nas telas fora das abas (pet, evento, configurações...), para os atalhos ficarem
 * sempre à mão. Destaca a aba da seção e, ao tocar, volta para a aba escolhida.
 */
export function DockGlobal() {
  const caminho = usePathname();
  const usuario = useUsuario();
  if (!usuario || !mostraDockGlobal(caminho)) return null;
  return (
    <DockVisual
      abas={ABAS.map((a) => ({ chave: a.nome, titulo: a.titulo, icone: a.icone }))}
      ativa={abaDaTela(caminho)}
      aoTocar={(i) => router.navigate(ABAS[i].caminho as never)}
    />
  );
}
