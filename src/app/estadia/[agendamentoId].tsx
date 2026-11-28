import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Cartao, Esqueleto, Tela, Texto, Vazio } from '../../componentes';
import { criarEstilos } from '../../tema/estilos';
import { cores, espaco, raio } from '../../tema/tokens';

type Registro = components['schemas']['RegistroDiario'];

const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

/**
 * Diário da estadia (hospedagem, creche, cuidado diurno): o que a equipe conta do pet, com fotos,
 * do mais novo para o mais antigo. Cada registro novo também chega como aviso no celular.
 */
export default function DiarioDaEstadia() {
  const { agendamentoId, titulo, pet, entradaEm } = useLocalSearchParams<{
    agendamentoId: string;
    titulo?: string;
    pet?: string;
    entradaEm?: string;
  }>();
  const [registros, setRegistros] = useState<Registro[] | null>(null);
  const [erro, setErro] = useState(false);

  const [versao, setVersao] = useState(0);
  const carregar = () => setVersao((v) => v + 1);

  useEffect(() => {
    let ativo = true;
    void api.GET('/agendamentos/{agendamentoId}/diario', { params: { path: { agendamentoId } } }).then(({ data, error }) => {
      if (!ativo) return;
      setErro(!!error);
      setRegistros(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [agendamentoId, versao]);

  return (
    <Tela
      titulo={pet ? `Diário de ${pet}` : 'Diário da estadia'}
      subtitulo={[titulo, entradaEm ? `entrada em ${quando(entradaEm)}` : 'a entrada ainda não foi registrada'].filter(Boolean).join(' · ')}
      aoAtualizar={carregar}
    >
      {erro && <Alerta tipo="erro" titulo="Não deu para abrir o diário agora." />}
      {registros === null ? (
        <Esqueleto rotulo="Carregando o diário" />
      ) : registros.length === 0 ? (
        <Vazio
          icone="notebook-outline"
          titulo="Nada no diário ainda."
          texto="Quando a equipe contar como o pet está, aparece aqui e chega um aviso no seu celular."
        />
      ) : (
        <View style={estilos.lista}>
          {registros.map((r) => (
            <Cartao key={r.id} titulo={quando(r.criadoEm)} subtitulo={r.autor}>
              <Texto>{r.texto}</Texto>
              {r.fotoUrl ? (
                <Image
                  source={{ uri: r.fotoUrl }}
                  style={estilos.foto}
                  accessibilityLabel={`Foto de ${pet ?? 'pet'} no diário`}
                  accessibilityIgnoresInvertColors
                />
              ) : null}
            </Cartao>
          ))}
        </View>
      )}
      <Texto variante="legenda" cor={cores.textoSecundario}>
        Puxe a tela para baixo para ver o que chegou de novo.
      </Texto>
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  lista: { gap: espaco.md },
  foto: { width: '100%', aspectRatio: 4 / 3, borderRadius: raio.padrao, marginTop: espaco.xs },
}));
