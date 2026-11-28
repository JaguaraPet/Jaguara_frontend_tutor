import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../../../api/cliente';
import type { components } from '../../../api/esquema';
import { Abas, Alerta, Botao, Cartao, Esqueleto, Icone, PainelDaAba, Tela, Texto } from '../../../componentes';
import type { Aba, NomeIcone } from '../../../componentes';
import { DesarquivarPet } from '../../../pets/ArquivarPet';
import { FotoPet } from '../../../pets/FotoPet';
import { GRAVIDADE, SEXO, TIPO_ALERGIA, dataCurta, proximaDose, textoIdade, vacinasAtrasadas } from '../../../pets/perfil';
import { cores, coresSuaves, espaco, raio } from '../../../tema/tokens';
import { criarEstilos } from '../../../tema/estilos';

type Pet = components['schemas']['Pet'];
type Alergia = components['schemas']['Alergia'];
type Vacina = components['schemas']['Vacinacao'];

const hojeIso = () => new Date().toISOString().slice(0, 10);

/** Perfil do pet (UC-04): dados, alergias graves em destaque (UC-37) e vacinas (UC-12). */
/** Seções do pet numa grade de atalhos, separadas em abas para a tela não ficar comprida. */
const SECOES = [
  { titulo: 'Rotinas', caminho: 'rotinas', grupo: 'dia', icone: 'repeat' },
  { titulo: 'Passeios', caminho: 'passeio', grupo: 'dia', icone: 'map-marker-path' },
  { titulo: 'Resumo para a consulta', caminho: 'consulta', grupo: 'saude', icone: 'clipboard-text-outline' },
  { titulo: 'Vacinas', caminho: 'vacinas', grupo: 'saude', icone: 'needle' },
  { titulo: 'Medicamentos', caminho: 'medicamentos', grupo: 'saude', icone: 'pill' },
  { titulo: 'Exames', caminho: 'exames', grupo: 'saude', icone: 'flask-outline' },
  { titulo: 'Alergias e restrições', caminho: 'alergias', grupo: 'saude', icone: 'alert-outline' },
  { titulo: 'Sintomas', caminho: 'sintomas', grupo: 'saude', icone: 'clipboard-pulse-outline' },
  { titulo: 'Cio', caminho: 'cio', grupo: 'saude', icone: 'calendar-heart' },
  { titulo: 'Alimentação', caminho: 'alimentacao', grupo: 'dia', icone: 'bowl-mix-outline' },
  { titulo: 'Peso', caminho: 'peso', grupo: 'dia', icone: 'scale-bathroom' },
  { titulo: 'Linha do tempo', caminho: 'linha-do-tempo', grupo: 'saude', icone: 'timeline-clock-outline' },
  { titulo: 'Álbum', caminho: 'album', grupo: 'dia', icone: 'image-multiple-outline' },
  { titulo: 'Documentos', caminho: 'documentos', grupo: 'saude', icone: 'file-document-outline' },
  { titulo: 'Despesas', caminho: 'despesas', grupo: 'dia', icone: 'receipt-text-outline' },
  { titulo: 'Responsáveis', caminho: 'responsaveis', grupo: 'familia', icone: 'account-group-outline' },
  { titulo: 'Compartilhar perfil', caminho: 'compartilhar', grupo: 'familia', icone: 'share-variant-outline' },
  { titulo: 'Meu pet se perdeu', caminho: 'perdido', grupo: 'familia', icone: 'map-search-outline' },
] as const satisfies readonly { titulo: string; caminho: string; grupo: AbaDoPet; icone: NomeIcone }[];

type AbaDoPet = 'resumo' | 'saude' | 'dia' | 'familia';

/** O que o pet sitter abre: rotinas e remédios sempre; o resto conforme o que a família liberou. */
function podeOSitter(caminho: string, escopos: string[]): boolean {
  if (caminho === 'rotinas' || caminho === 'medicamentos' || caminho === 'passeio') return true;
  if (caminho === 'alimentacao') return escopos.includes('ALIMENTACAO');
  if (caminho === 'peso') return escopos.includes('PESO');
  if (caminho === 'vacinas' || caminho === 'exames' || caminho === 'alergias') return escopos.includes('SAUDE');
  if (caminho === 'documentos') return escopos.includes('DOCUMENTOS');
  return false;
}
const ABAS: Aba<AbaDoPet>[] = [
  { chave: 'resumo', rotulo: 'Resumo' },
  { chave: 'saude', rotulo: 'Saúde' },
  { chave: 'dia', rotulo: 'Dia a dia' },
  { chave: 'familia', rotulo: 'Família' },
];

export default function PerfilPet() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const [pet, setPet] = useState<Pet | null>(null);
  const [alergias, setAlergias] = useState<Alergia[]>([]);
  const [vacinas, setVacinas] = useState<Vacina[]>([]);
  const [erro, setErro] = useState(false);
  const [hoje] = useState(hojeIso);
  const [versao, setVersao] = useState(0);
  const [erroFoto, setErroFoto] = useState<string | null>(null);
  const [aba, setAba] = useState<AbaDoPet>('resumo');

  useEffect(() => {
    let ativo = true;
    const caminho = { params: { path: { petId } } };
    void Promise.all([
      api.GET('/pets/{petId}', caminho),
      api.GET('/pets/{petId}/alergias', caminho),
      api.GET('/pets/{petId}/vacinacoes', caminho),
    ]).then(([p, a, v]) => {
      if (!ativo) return;
      if (!p.data) {
        setErro(true);
        return;
      }
      setPet(p.data);
      setAlergias(a.data ?? []);
      setVacinas(v.data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [petId, versao]);

  if (erro) {
    return (
      <Tela aoAtualizar={() => setVersao((n) => n + 1)} titulo="Pet">
        <Alerta tipo="erro" titulo="Pet indisponível" mensagem="Não encontramos este pet ou você não tem acesso a ele." />
        <Botao titulo="Voltar" variante="secundaria" onPress={() => router.back()} />
      </Tela>
    );
  }
  if (!pet) {
    return (
      <Tela aoAtualizar={() => setVersao((n) => n + 1)} titulo="Pet">
        <Esqueleto rotulo="Carregando o pet" />
      </Tela>
    );
  }

  const graves = alergias.filter((a) => a.destaque);
  const proxima = proximaDose(vacinas, hoje);
  const atrasadas = new Set(vacinasAtrasadas(vacinas, hoje).map((v) => v.id));
  const dados: [string, string | undefined][] = [
    ['Espécie', pet.especie],
    ['Raça', pet.raca],
    ['Sexo', SEXO[pet.sexo]],
    ['Idade', textoIdade(pet.idade)],
    ['Nascimento', dataCurta(pet.dataNascimento)],
    ['Peso', pet.pesoKg ? `${String(pet.pesoKg).replace('.', ',')} kg` : undefined],
    ['Cor', pet.cor],
    ['Castrado', pet.castrado ? 'Sim' : 'Não'],
    ['Microchip', pet.microchip],
  ];

  return (
    <Tela aoAtualizar={() => setVersao((n) => n + 1)} titulo={pet.nome} subtitulo={[pet.especie, pet.raca].filter(Boolean).join(' · ')}>
      <FotoPet
        petId={pet.id!}
        nome={pet.nome}
        especie={pet.especie}
        fotoUrl={pet.fotoUrl}
        tamanho={112}
        aoTrocar={(e) => {
          setErroFoto(e);
          if (!e) setVersao((n) => n + 1);
        }}
      />
      {erroFoto && <Alerta tipo="erro" titulo="Foto não enviada" mensagem={erroFoto} />}
      {pet.status === 'ARQUIVADO' && (
        <Alerta
          tipo="info"
          titulo="Pet arquivado"
          mensagem="O histórico continua disponível para consulta."
        />
      )}
      {pet.status === 'ARQUIVADO' && (
        <DesarquivarPet petId={petId} nome={pet.nome} aoDesarquivar={() => setPet({ ...pet, status: 'ATIVO' })} />
      )}

      {graves.map((a) => (
        <View key={a.id} style={estilos.destaque} accessible accessibilityRole="alert">
          <Texto negrito cor={cores.erro}>
            Atenção: {TIPO_ALERGIA[a.tipo].toLowerCase()} grave
          </Texto>
          <Texto>{a.descricao}</Texto>
        </View>
      ))}

      {/* Pet sitter no período: um aviso no lugar das abas e só as seções que ele pode usar. */}
      {pet.cuidado ? (
        <Alerta
          tipo="info"
          titulo={`Você cuida de ${pet.nome} até ${pet.cuidado.fim.slice(8, 10)}/${pet.cuidado.fim.slice(5, 7)}`}
          mensagem="Marque as rotinas e os remédios; a família vê o que você fizer."
        />
      ) : (
        <Abas abas={ABAS} ativa={aba} aoMudar={setAba} rotulo="Partes do perfil" />
      )}

      <PainelDaAba chave={aba}>
        {aba === 'resumo' && !pet.cuidado ? (
          <>
            <Cartao titulo="Dados">
              {dados
                .filter(([, valor]) => valor)
                .map(([rotulo, valor]) => (
                  <View key={rotulo} style={estilos.linha}>
                    <Texto variante="legenda" cor={cores.textoSecundario}>
                      {rotulo}
                    </Texto>
                    <Texto>{valor}</Texto>
                  </View>
                ))}
            </Cartao>

            <Cartao titulo="Alergias e restrições">
              {alergias.length === 0 ? (
                <Texto cor={cores.textoSecundario}>Nenhuma registrada.</Texto>
              ) : (
                alergias.map((a) => (
                  <Texto key={a.id}>
                    {TIPO_ALERGIA[a.tipo]}: {a.descricao} ({GRAVIDADE[a.gravidade]})
                  </Texto>
                ))
              )}
            </Cartao>

            <Cartao titulo="Vacinas">
              {proxima && (
                <Texto negrito>
                  Próxima dose: {proxima.nomeVacina} em {dataCurta(proxima.data)}
                </Texto>
              )}
              {vacinas.length === 0 ? (
                <Texto cor={cores.textoSecundario}>Nenhuma vacina registrada.</Texto>
              ) : (
                vacinas
                  .slice(-3)
                  .reverse()
                  .map((v) => (
                    <Texto key={v.id}>
                      {v.nomeVacina} · {dataCurta(v.dataAplicacao)}
                      {atrasadas.has(v.id) && v.dataProximaDose ? (
                        <Texto cor={cores.erro} negrito>
                          {' '}· atrasada desde {dataCurta(v.dataProximaDose)}
                        </Texto>
                      ) : null}
                    </Texto>
                  ))
              )}
            </Cartao>

            {pet.status === 'ATIVO' && !pet.cuidado && (
              <Botao titulo="Editar dados" larguraTotal onPress={() => router.push(`/pets/${pet.id}/editar`)} />
            )}
          </>
        ) : (
          <View style={estilos.grade}>
            {/* O cio só aparece para fêmeas não castradas. */}
            {SECOES.filter(
              (s) =>
                (pet.cuidado ? podeOSitter(s.caminho, pet.cuidado.escopos) : s.grupo === aba) &&
                (s.caminho !== 'cio' || (pet.sexo === 'FEMEA' && !pet.castrado)),
            ).map((secao) => (
              <Pressable
                key={secao.caminho}
                accessibilityRole="button"
                accessibilityLabel={secao.titulo}
                onPress={() => router.push(`/pets/${pet.id}/${secao.caminho}`)}
                style={({ pressed }) => [estilos.secao, pressed && { backgroundColor: cores.superficie }]}
              >
                <Icone nome={secao.icone} tamanho={24} cor={cores.secundaria} />
                <Texto style={estilos.secaoTitulo}>{secao.titulo}</Texto>
              </Pressable>
            ))}
          </View>
        )}
      </PainelDaAba>
    </Tela>
  );
}

const estilos = criarEstilos(() => ({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm, alignSelf: 'stretch' },
  secao: {
    width: '47%',
    minWidth: 140,
    flexGrow: 1,
    minHeight: 84,
    padding: espaco.md,
    gap: espaco.xs,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.fundo,
    justifyContent: 'center',
  },
  secaoTitulo: { fontWeight: '600', fontSize: 14, lineHeight: 18 },
  destaque: {
    backgroundColor: coresSuaves.erro,
    borderWidth: 1,
    borderColor: cores.erro + '4D',
    borderRadius: raio.cartao - 4,
    padding: espaco.md,
    gap: espaco.xs,
    alignSelf: 'stretch',
  },
  linha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: espaco.md,
  },
}));
