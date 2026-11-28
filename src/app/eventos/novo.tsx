import { router, useLocalSearchParams } from 'expo-router';
import { FormularioEvento } from '../../agenda/FormularioEvento';
import { api } from '../../api/cliente';
import { avisar, Tela } from '../../componentes';
import { mensagemDaApi } from '../../pets/erros';

/** Novo evento no calendário do pet (UC-10, RN14, RN37). */
export default function NovoEvento() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  return (
    <Tela titulo="Novo evento" subtitulo="Você recebe um lembrete uma hora antes.">
      <FormularioEvento
        inicial={{ titulo: '', tipo: 'CONSULTA', data: '', inicio: '', fim: '', local: '', descricao: '' }}
        tituloBotao="Salvar evento"
        tituloErro="Evento não criado"
        aoCancelar={() => router.back()}
        aoSalvar={async (corpo) => {
          const { error } = await api.POST('/pets/{petId}/eventos', { params: { path: { petId } }, body: corpo });
          if (error) return mensagemDaApi(error);
          avisar('Evento salvo. O lembrete chega uma hora antes.');
          router.back();
          return null;
        }}
      />
    </Tela>
  );
}
