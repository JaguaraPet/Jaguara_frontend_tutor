import { Pressable, View } from 'react-native';
import { Icone, Texto } from '../componentes';
import type { NomeIcone } from '../componentes';
import { criarEstilos } from '../tema/estilos';
import { alvoToqueMinimo, cores, espaco, raio } from '../tema/tokens';

/** Ícone pelo assunto do aviso, para bater o olho e saber do que se trata. */
export function iconeDoAviso(titulo: string): NomeIcone {
  const t = titulo.toLowerCase();
  if (/remédio|medicamento|dose/.test(t)) return 'pill';
  if (/vacina/.test(t)) return 'needle';
  if (/ração|refeição|alimenta/.test(t)) return 'bowl-mix-outline';
  if (/passeio/.test(t)) return 'walk';
  if (/reembolso|pagamento|pago/.test(t)) return 'cash';
  if (/pedido|agendamento|horário|remarca|cancelad|consulta|banho|estadia|creche|hospedagem/.test(t)) return 'calendar-clock';
  return 'bell-outline';
}

const FUSO = 'America/Sao_Paulo';

/** "agora", "há 5 min", "há 3 h", "ontem 14:20" ou "25/11 09:00". */
export function quandoCurto(iso: string | undefined, agora = new Date()): string {
  if (!iso) return '';
  const d = new Date(iso);
  const minutos = Math.round((agora.getTime() - d.getTime()) / 60000);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: FUSO });
  if (minutos >= 0 && minutos < 1) return 'agora';
  if (minutos >= 0 && minutos < 60) return `há ${minutos} min`;
  const dia = (x: Date) => x.toLocaleDateString('sv-SE', { timeZone: FUSO });
  if (minutos >= 0 && dia(d) === dia(agora)) return `há ${Math.floor(minutos / 60)} h`;
  const ontem = new Date(agora.getTime() - 24 * 60 * 60 * 1000);
  if (dia(d) === dia(ontem)) return `ontem ${hora}`;
  const data = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO });
  return `${data} ${hora}`;
}

interface Props {
  titulo: string;
  mensagem: string;
  /** Texto curto do horário ("há 5 min", "25/11 09:00"). */
  quando: string;
  /** Aviso recebido e ainda não aberto: fundo de destaque e o ponto ao lado. */
  nova?: boolean;
  /** Tocar no aviso novo marca como lido. */
  aoAbrir?: () => void;
  /** "Lembrar de novo" em 15 min ou 1 h (só nos avisos recebidos). */
  aoAdiar?: (minutos: number) => void;
  /** Apagar o aviso da lista (só nos avisos recebidos). */
  aoApagar?: () => void;
}

/**
 * Um aviso na lista de notificações (UC-31), no jeito das notificações do celular: ícone do
 * assunto, título, horário curto e a mensagem. O novo fica destacado; tocar nele marca como lido.
 */
export function ItemAviso({ titulo, mensagem, quando, nova, aoAbrir, aoAdiar, aoApagar }: Props) {
  return (
    <View style={[estilos.item, nova && estilos.itemNovo]}>
      <Pressable
        accessibilityRole={nova && aoAbrir ? 'button' : undefined}
        accessibilityLabel={`${titulo}. ${mensagem}. ${quando}${nova ? '. Não lida' : ''}`}
        accessibilityHint={nova && aoAbrir ? 'Marca como lida' : undefined}
        disabled={!nova || !aoAbrir}
        onPress={aoAbrir}
        style={({ pressed }) => [estilos.principal, pressed && estilos.pressionado]}
      >
        <View style={[estilos.icone, nova && estilos.iconeNovo]}>
          <Icone nome={iconeDoAviso(titulo)} tamanho={20} cor={nova ? cores.sobrePrimaria : cores.secundaria} />
        </View>
        <View style={estilos.textos}>
          <View style={estilos.linhaTitulo}>
            <Texto negrito numberOfLines={2} style={estilos.titulo}>
              {titulo}
            </Texto>
            <Texto variante="legenda" cor={nova ? cores.destaque : cores.textoSecundario} negrito={nova}>
              {quando}
            </Texto>
            {nova && <View style={estilos.ponto} accessibilityElementsHidden importantForAccessibility="no" />}
          </View>
          <Texto variante="legenda" cor={cores.textoSecundario} numberOfLines={3}>
            {mensagem}
          </Texto>
        </View>
      </Pressable>
      {(aoAdiar || aoApagar) && (
        <View style={estilos.acoes}>
          {aoAdiar && (
            <>
              {/* Só o ícone: com o texto, a linha quebrava no celular; os botões dizem "Lembrar de novo" ao leitor de tela. */}
              <Icone nome="alarm-snooze" tamanho={16} cor={cores.textoSecundario} />
              {[
                { minutos: 15, rotulo: 'em 15 min' },
                { minutos: 60, rotulo: 'em 1 h' },
              ].map((o) => (
                <Pressable
                  key={o.minutos}
                  accessibilityRole="button"
                  accessibilityLabel={`Lembrar de novo ${o.rotulo}: ${titulo}`}
                  hitSlop={{ top: 6, bottom: 6 }}
                  onPress={() => aoAdiar(o.minutos)}
                  style={({ pressed }) => [estilos.chip, pressed && estilos.pressionado]}
                >
                  <Texto variante="legenda" negrito cor={cores.destaque}>
                    {o.rotulo}
                  </Texto>
                </Pressable>
              ))}
            </>
          )}
          {aoApagar && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Apagar o aviso: ${titulo}`}
              hitSlop={8}
              onPress={aoApagar}
              style={({ pressed }) => [estilos.apagar, pressed && estilos.pressionado]}
            >
              <Icone nome="trash-can-outline" tamanho={18} cor={cores.textoSecundario} />
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const estilos = criarEstilos(() => ({
  item: {
    backgroundColor: cores.cartao,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    borderRadius: raio.cartao,
    paddingHorizontal: espaco.md,
    paddingVertical: espaco.sm,
  },
  itemNovo: { backgroundColor: cores.destaqueFundo, borderColor: cores.destaqueBorda },
  principal: { flexDirection: 'row', gap: espaco.md, paddingVertical: espaco.xs, minHeight: alvoToqueMinimo },
  pressionado: { opacity: 0.7 },
  icone: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: cores.elevado,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconeNovo: { backgroundColor: cores.primaria },
  textos: { flex: 1, gap: 2 },
  linhaTitulo: { flexDirection: 'row', alignItems: 'flex-start', gap: espaco.sm },
  titulo: { flex: 1 },
  ponto: { width: 10, height: 10, borderRadius: 5, backgroundColor: cores.destaque, marginTop: 6 },
  acoes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: espaco.sm,
    marginLeft: 40 + espaco.md,
    paddingBottom: espaco.xs,
  },
  apagar: { marginLeft: 'auto', padding: espaco.xs, borderRadius: raio.pilula },
  chip: {
    paddingHorizontal: espaco.md,
    paddingVertical: 6,
    borderRadius: raio.pilula,
    borderWidth: 1,
    borderColor: cores.cartaoBorda,
    backgroundColor: cores.elevado,
  },
}));
