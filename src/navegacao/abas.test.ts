import { describe, expect, it } from '@jest/globals';
import { abaDaTela, ABAS, mostraDockGlobal } from './abas';

const indice = (nome: string) => ABAS.findIndex((a) => a.nome === nome);

describe('dock em todas as telas', () => {
  it('deve aparecer nas telas de dentro e sumir no login, nas abas e nas conversas', () => {
    expect(mostraDockGlobal('/pets/abc')).toBe(true);
    expect(mostraDockGlobal('/configuracoes')).toBe(true);
    expect(mostraDockGlobal('/pets')).toBe(false);
    expect(mostraDockGlobal('/entrar')).toBe(false);
    expect(mostraDockGlobal('/assistente')).toBe(false);
    expect(mostraDockGlobal('/chat/empresa-1')).toBe(false);
  });

  it('deve destacar a aba da seção em que a pessoa está', () => {
    expect(abaDaTela('/pets/abc/vacinas')).toBe(indice('pets'));
    expect(abaDaTela('/eventos/novo')).toBe(indice('agenda'));
    expect(abaDaTela('/empresa/e1')).toBe(indice('servicos'));
    expect(abaDaTela('/meus-dados')).toBe(indice('perfil'));
    expect(abaDaTela('/qualquer')).toBe(-1);
  });
});
