import { View } from 'react-native';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';
import { Botao } from './Botao';
import { Gaveta } from './Gaveta';
import { Texto } from './Texto';

interface Props {
  aberta: boolean;
  titulo: string;
  mensagem?: string;
  /** Texto do botão que confirma ("Excluir", "Finalizar"). */
  confirmar: string;
  aoConfirmar: () => void;
  /** Texto do botão que desiste ("Manter", "Cancelar"). */
  cancelar?: string;
  aoCancelar: () => void;
  carregando?: boolean;
  /** Ações que apagam ou encerram algo usam o botão de perigo. */
  perigo?: boolean;
}

/**
 * Confirmação do app numa gaveta que sobe do rodapé (padrão do app: nada de caixa fixa no meio da
 * tela). A ação principal fica em cima, larga, e a de desistir logo abaixo.
 */
export function Confirmacao({
  aberta,
  titulo,
  mensagem,
  confirmar,
  aoConfirmar,
  cancelar = 'Manter',
  aoCancelar,
  carregando,
  perigo = true,
}: Props) {
  return (
    <Gaveta aberta={aberta} titulo={titulo} aoFechar={aoCancelar}>
      {mensagem ? <Texto cor={cores.textoSecundario}>{mensagem}</Texto> : null}
      <View style={estilos.botoes}>
        <Botao titulo={confirmar} variante={perigo ? 'perigo' : 'primaria'} larguraTotal carregando={carregando} onPress={aoConfirmar} />
        <Botao titulo={cancelar} variante="texto" larguraTotal onPress={aoCancelar} />
      </View>
    </Gaveta>
  );
}

const estilos = criarEstilos(() => ({
  botoes: { gap: espaco.xs, marginTop: espaco.sm },
}));
