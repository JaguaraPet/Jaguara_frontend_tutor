import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Campo } from './Campo';
import { OpcoesMultiplas } from './Opcoes';
import { hojeNoBrasil } from './Seletores';

/** Campo controlado, como nas telas: o valor escolhido volta para ele. */
function ComValor({ inicial = '', ...props }: { inicial?: string } & Omit<Parameters<typeof Campo>[0], 'value' | 'onChangeText'>) {
  const [valor, setValor] = useState(inicial);
  return <Campo {...props} value={valor} onChangeText={setValor} />;
}

const dataBr = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

describe('Escolher data, hora e número tocando (além de digitar)', () => {
  afterEach(async () => {
    await cleanup();
  });

  it('deve abrir o calendário e escolher o dia, inclusive pelo atalho Hoje', async () => {
    await render(<ComValor rotulo="Dia" seletor="data" />);
    await fireEvent.press(screen.getByLabelText('Escolher o dia: Dia'));
    await fireEvent.press(screen.getByLabelText(`Hoje, ${dataBr(hojeNoBrasil())}`));
    expect(screen.getByLabelText('Dia').props.value).toBe(dataBr(hojeNoBrasil()));
    // Escolhido, o calendário fecha; o campo continua aceitando digitação.
    expect(screen.queryByLabelText(`Hoje, ${dataBr(hojeNoBrasil())}`)).toBeNull();
  });

  it('não deve deixar escolher depois do último dia permitido', async () => {
    const hoje = hojeNoBrasil();
    await render(<ComValor rotulo="Pesado em" seletor="data" ate={hoje} />);
    await fireEvent.press(screen.getByLabelText('Escolher o dia: Pesado em'));
    expect(screen.queryByLabelText(/^Amanhã/)).toBeNull();
    expect(screen.getByLabelText('Próximo mês').props.accessibilityState).toEqual({ disabled: true });
  });

  it('deve escolher a hora e depois os minutos', async () => {
    await render(<ComValor rotulo="Hora" seletor="hora" />);
    await fireEvent.press(screen.getByLabelText('Escolher a hora: Hora'));
    await fireEvent.press(screen.getByLabelText('9 horas'));
    expect(screen.getByLabelText('Hora').props.value).toBe('09:00');
    await fireEvent.press(screen.getByLabelText('30 minutos'));
    expect(screen.getByLabelText('Hora').props.value).toBe('09:30');
    expect(screen.queryByLabelText('9 horas')).toBeNull();
  });

  it('deve somar e tirar pelo passo, com vírgula e sem passar do mínimo', async () => {
    await render(<ComValor rotulo="Peso (kg)" seletor="numero" passo={0.05} inicial="4,3" />);
    await fireEvent.press(screen.getByLabelText('Aumentar Peso (kg)'));
    expect(screen.getByLabelText('Peso (kg)').props.value).toBe('4,35');
    await cleanup();
    await render(<ComValor rotulo="Refeições" seletor="numero" minimo={1} />);
    await fireEvent.press(screen.getByLabelText('Diminuir Refeições'));
    expect(screen.getByLabelText('Refeições').props.value).toBe('1');
    await fireEvent.press(screen.getByLabelText('Aumentar Refeições'));
    expect(screen.getByLabelText('Refeições').props.value).toBe('2');
  });

  it('deve marcar e desmarcar todas as opções de uma vez', async () => {
    const aoMudar = jest.fn();
    const opcoes = [
      { valor: 'PESO', rotulo: 'Peso' },
      { valor: 'CIO', rotulo: 'Cio' },
    ];
    await render(<OpcoesMultiplas rotulo="O que compartilhar" opcoes={opcoes} valores={['PESO']} aoMudar={aoMudar} colunas={2} todos />);
    await fireEvent.press(screen.getByLabelText('Marcar todos: O que compartilhar'));
    expect(aoMudar).toHaveBeenLastCalledWith(['PESO', 'CIO']);
    await cleanup();
    await render(<OpcoesMultiplas rotulo="O que compartilhar" opcoes={opcoes} valores={['PESO', 'CIO']} aoMudar={aoMudar} todos />);
    await fireEvent.press(screen.getByLabelText('Desmarcar todos: O que compartilhar'));
    expect(aoMudar).toHaveBeenLastCalledWith([]);
  });
});

describe('Senha', () => {
  afterEach(cleanup);

  it('deve mostrar e esconder a senha pelo olho', async () => {
    await render(<ComValor rotulo="Senha" secureTextEntry inicial="segredo1" />);
    expect(screen.getByLabelText('Senha').props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar senha' }));
    expect(screen.getByLabelText('Senha').props.secureTextEntry).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Esconder senha' }));
    expect(screen.getByLabelText('Senha').props.secureTextEntry).toBe(true);
  });
});
