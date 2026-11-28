import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { Alerta, Botao, Cartao, Gaveta, Texto } from '../componentes';
import { mensagemDaApi } from '../pets/erros';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco } from '../tema/tokens';
import { reais } from './contas';

type Plano = components['schemas']['PlanoCliente'];
type Pet = { id: string; nome: string };

/**
 * Planos mensais da empresa (UC-64): o tutor escolhe o pet e assina. Com a empresa recebendo pelo
 * Mercado Pago, a cobrança é automática no cartão (autorizada uma vez); sem ela, a mensalidade
 * aparece em Pagamentos > A pagar.
 */
export function PlanosDaEmpresa({ planos }: { planos: Plano[] }) {
  const [pets, setPets] = useState<Pet[]>([]);
  const [escolhido, setEscolhido] = useState<Plano | null>(null);
  const [petId, setPetId] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);

  useEffect(() => {
    void api.GET('/pets').then(({ data }) => {
      const ativos = (data?.itens ?? []).filter((p) => p.status === 'ATIVO').map((p) => ({ id: p.id!, nome: p.nome }));
      setPets(ativos);
      if (ativos.length === 1) setPetId(ativos[0].id);
    });
  }, []);

  async function assinar(automatica: boolean) {
    if (!escolhido || !petId) return;
    setEnviando(true);
    const { data, error } = await api.POST('/planos-assinados', {
      body: { planoId: escolhido.id, petId, automatica },
    });
    setEnviando(false);
    if (error || !data) {
      setAviso({ tipo: 'erro', titulo: 'Plano não assinado', mensagem: mensagemDaApi(error) });
      return;
    }
    setEscolhido(null);
    if (data.urlAutorizacao) await WebBrowser.openBrowserAsync(data.urlAutorizacao);
    setAviso({
      tipo: 'sucesso',
      titulo: `Plano ${data.plano} assinado para ${data.pet}`,
      mensagem: automatica
        ? 'A cobrança é feita sozinha todo mês no cartão. Acompanhe em Pagamentos > Planos.'
        : 'Pague a primeira mensalidade em Pagamentos > A pagar (pelo app ou no local).',
    });
  }

  return (
    <View style={estilos.lista}>
      {aviso && (
        <Alerta
          tipo={aviso.tipo}
          titulo={aviso.titulo}
          mensagem={aviso.mensagem}
        />
      )}
      {aviso?.tipo === 'sucesso' && (
        <Botao titulo="Ver em Pagamentos" variante="texto" onPress={() => router.push({ pathname: '/pagamentos', params: { parte: 'planos' } })} />
      )}
      {planos.map((p) => (
        <Cartao key={p.id} titulo={p.nome} subtitulo={`${reais(p.valorMensal)} por mês`}>
          {p.descricao && <Texto>{p.descricao}</Texto>}
          {p.itens.map((i) => (
            <Texto key={i.servicoId} variante="legenda">
              • {i.quantidadeMes}× {i.servico} por mês
            </Texto>
          ))}
          <Botao titulo="Assinar" variante="secundaria" accessibilityLabel={`Assinar o plano ${p.nome}`} onPress={() => setEscolhido(p)} />
        </Cartao>
      ))}

      <Gaveta aberta={escolhido !== null} titulo={`Assinar ${escolhido?.nome ?? ''}`} aoFechar={() => setEscolhido(null)}>
        {pets.length === 0 ? (
          <>
            <Alerta tipo="info" titulo="Cadastre seu pet primeiro" mensagem="O plano é assinado para um pet. Depois de cadastrar, volte aqui para assinar." />
            <Botao
              titulo="Cadastrar pet"
              larguraTotal
              onPress={() => {
                setEscolhido(null);
                router.push('/pets/novo');
              }}
            />
          </>
        ) : (
          <>
            <Texto variante="titulo2">Para qual pet?</Texto>
            <View style={estilos.grupo} accessibilityRole="radiogroup" accessibilityLabel="Pet">
              {pets.map((p) => (
                <Botao
                  key={p.id}
                  titulo={p.nome}
                  variante={p.id === petId ? 'primaria' : 'secundaria'}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: p.id === petId }}
                  onPress={() => setPetId(p.id)}
                />
              ))}
            </View>
            {escolhido?.cobrancaAutomatica ? (
              <>
                <Botao titulo="Cobrança automática no cartão" larguraTotal carregando={enviando} disabled={!petId} onPress={() => void assinar(true)} />
                <Texto variante="legenda" cor={cores.textoSecundario}>
                  Você autoriza uma vez no Mercado Pago; o dinheiro cai na conta da empresa. Cancele quando quiser.
                </Texto>
                <Botao titulo="Pagar mês a mês" variante="texto" disabled={!petId} onPress={() => void assinar(false)} />
              </>
            ) : (
              <>
                <Botao titulo="Assinar e pagar mês a mês" larguraTotal carregando={enviando} disabled={!petId} onPress={() => void assinar(false)} />
                <Texto variante="legenda" cor={cores.textoSecundario}>
                  A mensalidade aparece em Pagamentos e é paga no local (esta empresa ainda não recebe pelo app).
                </Texto>
              </>
            )}
          </>
        )}
      </Gaveta>
    </View>
  );
}

const estilos = criarEstilos(() => ({
  lista: { gap: espaco.md },
  grupo: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
}));
