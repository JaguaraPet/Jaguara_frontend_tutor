import { useEffect, useState } from 'react';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { Alerta, Botao, Campo, Cartao, Esqueleto, Tela } from '../componentes';
import { mensagemDaApi } from '../pets/erros';
import { FotoPessoa } from '../sessao/FotoPessoa';
import { View } from 'react-native';

type Conta = components['schemas']['MinhaConta'];

/**
 * Meus dados: o tutor muda a foto de perfil, o nome e o telefone; o e-mail é o login e não muda
 * aqui. A foto aparece para a família no "Quem cuida hoje".
 */
export default function MeusDados() {
  const [conta, setConta] = useState<Conta | null>(null);
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);

  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/conta')
      .then(({ data }) => {
        if (!ativo || !data) return;
        setConta(data);
        setNome(data.nome);
        setTelefone(data.telefone ?? '');
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [versao]);

  async function tirarFoto() {
    const { error } = await api.DELETE('/conta/foto');
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Foto não removida', mensagem: mensagemDaApi(error) });
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: 'Foto removida' });
    setVersao((v) => v + 1);
  }

  async function salvar() {
    setSalvando(true);
    const { data, error } = await api.PATCH('/conta', { body: { nome, telefone } });
    setSalvando(false);
    if (error || !data) {
      setAviso({ tipo: 'erro', titulo: 'Dados não salvos', mensagem: mensagemDaApi(error) });
      return;
    }
    setConta(data);
    setAviso({ tipo: 'sucesso', titulo: 'Dados salvos' });
  }

  return (
    <Tela titulo="Meus dados" subtitulo="Como você aparece para a família e as clínicas.">
      {!conta ? (
        <Esqueleto rotulo="Carregando seus dados" />
      ) : (
        <Cartao>
          {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
          {/* A foto aparece para a família no "Quem cuida hoje" e nas tarefas do dia. */}
          <View style={{ alignItems: 'center' }}>
            <FotoPessoa
              nome={conta.nome}
              fotoUrl={conta.fotoUrl}
              tamanho={96}
              aoTrocar={(erro) => {
                setAviso(erro ? { tipo: 'erro', titulo: 'Foto não enviada', mensagem: erro } : { tipo: 'sucesso', titulo: 'Foto salva' });
                if (!erro) setVersao((v) => v + 1);
              }}
            />
            {conta.fotoUrl && <Botao titulo="Remover a foto" variante="texto" icone="close" onPress={() => void tirarFoto()} />}
          </View>
          <Campo rotulo="Nome" value={nome} onChangeText={setNome} autoComplete="name" />
          <Campo rotulo="Telefone" value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" autoComplete="tel" />
          <Campo rotulo="E-mail de acesso" value={conta.email} desabilitado ajuda="É o seu login; não muda aqui." />
          <Botao titulo="Salvar meus dados" larguraTotal carregando={salvando} onPress={() => void salvar()} />
        </Cartao>
      )}
    </Tela>
  );
}
