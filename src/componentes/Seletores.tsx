import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { criarEstilos } from '../tema/estilos';
import { cores, espaco, raio } from '../tema/tokens';
import { Icone } from './Icone';
import { Texto } from './Texto';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const NOMES_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** Hoje no horário de Brasília (AAAA-MM-DD). */
export const hojeNoBrasil = (agora: Date = new Date()) => new Date(agora.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

/** "05/03/2021" para "2021-03-05"; null se não for uma data que existe. */
export function isoDaDataBr(texto: string | undefined): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((texto ?? '').trim());
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  return new Date(`${iso}T12:00:00Z`).toISOString().slice(0, 10) === iso ? iso : null;
}

const dataBrDoIso = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const somarDias = (iso: string, dias: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
const somarMes = (mes: string, n: number) => {
  const d = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

interface PropsCalendario {
  /** A data escrita no campo (DD/MM/AAAA), se houver. */
  valor?: string;
  /** Primeiro e último dia que dá para escolher (AAAA-MM-DD). */
  desde?: string;
  ate?: string;
  aoEscolher: (dataBr: string) => void;
}

/**
 * Calendário do mês para escolher um dia tocando, com atalhos para hoje e ontem. Abre embaixo
 * do campo (sem outra gaveta por cima) e o dia escolhido vai para o campo em DD/MM/AAAA.
 */
export function Calendario({ valor, desde, ate, aoEscolher }: PropsCalendario) {
  const hoje = hojeNoBrasil();
  const escolhido = isoDaDataBr(valor);
  const [mes, setMes] = useState((escolhido ?? (ate && ate < hoje ? ate : hoje)).slice(0, 7));
  const pode = (iso: string) => (!desde || iso >= desde) && (!ate || iso <= ate);

  const primeiro = `${mes}-01`;
  const vazios = new Date(`${primeiro}T12:00:00Z`).getUTCDay();
  const totalDias = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate();
  const dias = Array.from({ length: totalDias }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`);
  const anterior = somarMes(mes, -1);
  const proximo = somarMes(mes, 1);
  const atalhos = [
    { rotulo: 'Hoje', iso: hoje },
    { rotulo: 'Ontem', iso: somarDias(hoje, -1) },
    { rotulo: 'Amanhã', iso: somarDias(hoje, 1) },
  ].filter((a) => pode(a.iso));

  return (
    <View style={estilos.painel}>
      <View style={estilos.cabecalho}>
        <BotaoMes
          icone="chevron-left"
          rotulo="Mês anterior"
          ativo={!desde || `${anterior}-31` >= desde}
          aoTocar={() => setMes(anterior)}
        />
        <Texto negrito accessibilityRole="header" accessibilityLiveRegion="polite">
          {`${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`}
        </Texto>
        <BotaoMes icone="chevron-right" rotulo="Próximo mês" ativo={!ate || `${proximo}-01` <= ate} aoTocar={() => setMes(proximo)} />
      </View>
      <View style={estilos.grade}>
        {SEMANA.map((d, i) => (
          <View key={`s${i}`} style={estilos.celula} accessibilityElementsHidden importantForAccessibility="no">
            <Texto variante="legenda" cor={cores.textoSecundario}>
              {d}
            </Texto>
          </View>
        ))}
        {Array.from({ length: vazios }, (_, i) => (
          <View key={`v${i}`} style={estilos.celula} />
        ))}
        {dias.map((iso) => {
          const ativo = pode(iso);
          const marcado = iso === escolhido;
          const dia = Number(iso.slice(8, 10));
          return (
            <Pressable
              key={iso}
              disabled={!ativo}
              accessibilityRole="button"
              accessibilityLabel={`${NOMES_SEMANA[new Date(`${iso}T12:00:00Z`).getUTCDay()]}, ${dia} de ${MESES[Number(iso.slice(5, 7)) - 1]}`}
              accessibilityState={{ selected: marcado, disabled: !ativo }}
              onPress={() => aoEscolher(dataBrDoIso(iso))}
              style={estilos.celula}
            >
              {({ pressed }) => (
                <View style={[estilos.dia, iso === hoje && estilos.hoje, marcado && estilos.marcado, pressed && estilos.pressionado]}>
                  <Texto negrito={marcado || iso === hoje} cor={marcado ? cores.sobrePrimaria : ativo ? cores.texto : cores.borda}>
                    {String(dia)}
                  </Texto>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      {atalhos.length > 0 && (
        <View style={estilos.atalhos}>
          {atalhos.map((a) => (
            <Pressable
              key={a.rotulo}
              accessibilityRole="button"
              accessibilityLabel={`${a.rotulo}, ${dataBrDoIso(a.iso)}`}
              onPress={() => aoEscolher(dataBrDoIso(a.iso))}
              style={({ pressed }) => [estilos.atalho, pressed && estilos.pressionado]}
            >
              <Texto variante="legenda" negrito cor={cores.secundaria}>
                {a.rotulo}
              </Texto>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function BotaoMes({ icone, rotulo, ativo, aoTocar }: { icone: 'chevron-left' | 'chevron-right'; rotulo: string; ativo: boolean; aoTocar: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: !ativo }}
      disabled={!ativo}
      onPress={aoTocar}
      hitSlop={6}
      style={({ pressed }) => [estilos.botaoMes, pressed && estilos.pressionado]}
    >
      <Icone nome={icone} tamanho={22} cor={ativo ? cores.texto : cores.borda} />
    </Pressable>
  );
}

const HORAS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTOS = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

/**
 * Grade para escolher a hora e depois os minutos (de 5 em 5) tocando. O campo continua
 * aceitando um minuto quebrado digitado (ex.: 07:42).
 */
export function GradeHora({ valor, aoEscolher, aoTerminar }: { valor?: string; aoEscolher: (hora: string) => void; aoTerminar: () => void }) {
  const m = /^(\d{2}):(\d{2})$/.exec(valor ?? '');
  const hora = m?.[1];
  const minuto = m?.[2];
  return (
    <View style={estilos.painel}>
      <Texto variante="legenda" negrito>
        Hora
      </Texto>
      <View style={estilos.grade}>
        {HORAS.map((h) => (
          <Ficha key={h} texto={h} rotulo={`${Number(h)} horas`} marcada={h === hora} aoTocar={() => aoEscolher(`${h}:${minuto ?? '00'}`)} />
        ))}
      </View>
      <Texto variante="legenda" negrito>
        Minutos
      </Texto>
      <View style={estilos.grade}>
        {MINUTOS.map((mm) => (
          <Ficha
            key={mm}
            texto={`:${mm}`}
            rotulo={`${Number(mm)} minutos`}
            marcada={mm === minuto}
            aoTocar={() => {
              aoEscolher(`${hora ?? '08'}:${mm}`);
              aoTerminar();
            }}
          />
        ))}
      </View>
    </View>
  );
}

function Ficha({ texto, rotulo, marcada, aoTocar }: { texto: string; rotulo: string; marcada: boolean; aoTocar: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ selected: marcada }}
      onPress={aoTocar}
      style={({ pressed }) => [estilos.ficha, marcada && estilos.marcado, pressed && estilos.pressionado]}
    >
      <Texto negrito={marcada} cor={marcada ? cores.sobrePrimaria : cores.texto}>
        {texto}
      </Texto>
    </Pressable>
  );
}

const estilos = criarEstilos(() => ({
  painel: {
    gap: espaco.sm,
    padding: espaco.md,
    borderRadius: raio.cartao,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.elevado,
  },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  botaoMes: { width: 40, height: 40, borderRadius: raio.pilula, alignItems: 'center', justifyContent: 'center' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', rowGap: espaco.xs },
  celula: { width: `${100 / 7}%` as const, height: 42, alignItems: 'center', justifyContent: 'center' },
  dia: { width: 38, height: 38, borderRadius: raio.pilula, alignItems: 'center', justifyContent: 'center' },
  hoje: { borderWidth: 1, borderColor: cores.secundaria },
  marcado: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  pressionado: { opacity: 0.7 },
  atalhos: { flexDirection: 'row', gap: espaco.sm, flexWrap: 'wrap' },
  atalho: {
    minHeight: 36,
    paddingHorizontal: espaco.md,
    borderRadius: raio.pilula,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    justifyContent: 'center',
  },
  ficha: {
    width: `${100 / 6 - 1.5}%` as const,
    marginRight: '1.5%',
    height: 40,
    borderRadius: raio.padrao,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
