import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import { api } from '../../../api/cliente';
import { Alerta, Botao, Cartao, Esqueleto, Tela, Texto } from '../../../componentes';
import { kg } from '../../../pets/CurvaDePeso';
import { dataBr } from '../../../pets/formulario';
import { variacao } from '../../../pets/peso';
import { frequencia, textoDoResumo } from '../../../pets/resumoConsulta';
import type { ResumoConsulta } from '../../../pets/resumoConsulta';
import { criarEstilos } from '../../../tema/estilos';
import { cores, espaco } from '../../../tema/tokens';

const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

/** Uma parte do resumo: título e itens; some quando não tem nada. */
function Parte({ titulo, itens }: { titulo: string; itens: { texto: string; destaque?: boolean }[] }) {
  if (!itens.length) return null;
  return (
    <Cartao titulo={titulo}>
      {itens.map((i, n) => (
        <View key={n} style={estilos.item}>
          <Texto cor={i.destaque ? cores.erro : cores.texto} negrito={i.destaque}>
            {i.texto}
          </Texto>
        </View>
      ))}
    </Cartao>
  );
}

/**
 * Resumo para a consulta: peso, alergias, remédios, vacinas, exames, sintomas, alimentação e cio
 * numa tela só, para mostrar ao veterinário ou mandar pelo WhatsApp. Só o que a família registrou.
 */
export default function Consulta() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const [resumo, setResumo] = useState<ResumoConsulta | null | undefined>(undefined);

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/pets/{petId}/resumo-consulta', { params: { path: { petId } } })
      .then(({ data }) => {
        if (ativo) setResumo(data ?? null);
      })
      .catch(() => {
        if (ativo) setResumo(null);
      });
    return () => {
      ativo = false;
    };
  }, [petId]);

  if (resumo === undefined) {
    return (
      <Tela titulo="Resumo para a consulta">
        <Esqueleto rotulo="Montando o resumo" />
      </Tela>
    );
  }
  if (resumo === null) {
    return (
      <Tela titulo="Resumo para a consulta">
        <Alerta tipo="erro" titulo="Não foi possível montar o resumo" mensagem="Confira a conexão e tente de novo." />
      </Tela>
    );
  }

  const r = resumo;
  return (
    <Tela titulo="Resumo para a consulta" subtitulo={`${r.pet.nome} · mostre ao veterinário ou mande pelo WhatsApp.`}>
      <Botao
        titulo="Compartilhar o resumo"
        icone="share-variant-outline"
        larguraTotal
        onPress={() => void Share.share({ message: textoDoResumo(r) })}
      />
      <Parte
        titulo="Peso"
        itens={
          r.peso
            ? [
                {
                  texto: `${kg(r.peso.atualKg)} em ${dataBr(r.peso.data)}${r.peso.naClinica ? ', na clínica' : ''}${
                    r.peso.antesKg !== undefined && r.peso.antesData ? ` (${variacao(r.peso.atualKg, r.peso.antesKg)} desde ${dataBr(r.peso.antesData)})` : ''
                  }`,
                },
              ]
            : []
        }
      />
      <Parte
        titulo="Alergias e restrições"
        itens={r.alergias.map((a) => ({ texto: `${a.descricao} (${a.gravidade.toLowerCase()})`, destaque: a.gravidade === 'GRAVE' }))}
      />
      <Parte
        titulo="Remédios em uso"
        itens={r.remedios.map((m) => ({ texto: `${m.medicamento}, ${m.dosagem}, ${frequencia(m.intervaloHoras)}${m.ate ? ` até ${dataBr(m.ate)}` : ''}` }))}
      />
      <Parte
        titulo="Vacinas"
        itens={r.vacinas.map((v) => ({
          texto: `${v.nome}: última em ${dataBr(v.ultima)}${v.proxima ? `, próxima ${dataBr(v.proxima)}${v.atrasada ? ' (atrasada)' : ''}` : ''}`,
          destaque: v.atrasada,
        }))}
      />
      <Parte titulo="Exames dos últimos 6 meses" itens={r.exames.map((e) => ({ texto: `${e.tipo} em ${dataBr(e.data)}${e.resultado ? `: ${e.resultado}` : ''}` }))} />
      <Parte
        titulo="Sintomas dos últimos 30 dias"
        itens={r.sintomas.map((s) => ({ texto: `${s.titulo} em ${quando(s.dataHora)}${s.descricao ? ` · ${s.descricao}` : ''}`, destaque: s.titulo.endsWith('(forte)') }))}
      />
      <Parte
        titulo="Alimentação"
        itens={
          r.alimentacao
            ? [
                {
                  texto: [
                    r.alimentacao.alimento,
                    r.alimentacao.metaDiariaGramas ? `meta de ${r.alimentacao.metaDiariaGramas} g por dia` : null,
                    r.alimentacao.mediaDiariaGramas ? `média de ${r.alimentacao.mediaDiariaGramas} g por dia na semana` : null,
                  ]
                    .filter(Boolean)
                    .join(', '),
                },
              ]
            : []
        }
      />
      <Parte
        titulo="Cio"
        itens={
          r.cio
            ? [
                {
                  texto: `${r.cio.emAndamento ? 'No cio agora, desde' : 'Último começou em'} ${dataBr(r.cio.ultimoInicio)}${
                    r.cio.mediaIntervaloDias ? `; um ciclo a cada ${r.cio.mediaIntervaloDias} dias, em média` : ''
                  }`,
                },
              ]
            : []
        }
      />
      <Texto variante="legenda" cor={cores.textoSecundario}>
        Registrado pela família no app. Não é diagnóstico.
      </Texto>
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  item: { paddingVertical: espaco.xs, alignSelf: 'stretch' },
}));
