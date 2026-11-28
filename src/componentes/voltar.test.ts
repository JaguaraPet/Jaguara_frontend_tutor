import { describe, expect, it } from '@jest/globals';
import { destinoDoVoltar } from './voltar';

describe('Voltar sem histórico (página recarregada na web)', () => {
  it('deve subir um nível quando o nível de cima é uma tela', () => {
    expect(destinoDoVoltar('/pets/abc/album')).toBe('/pets/abc');
    expect(destinoDoVoltar('/pets/abc')).toBe('/pets');
    expect(destinoDoVoltar('/pets/novo')).toBe('/pets');
    expect(destinoDoVoltar('/solicitacoes/xyz')).toBe('/solicitacoes');
  });

  it('deve voltar ao Perfil nas telas que abrem dele e ao Início nas demais', () => {
    expect(destinoDoVoltar('/meus-dados')).toBe('/perfil');
    expect(destinoDoVoltar('/pantera/')).toBe('/perfil');
    expect(destinoDoVoltar('/assistente')).toBe('/');
    expect(destinoDoVoltar('/chat/empresa1')).toBe('/');
  });

  it('não deve mostrar voltar no começo da navegação', () => {
    expect(destinoDoVoltar('/')).toBeNull();
    expect(destinoDoVoltar('/entrar')).toBeNull();
    expect(destinoDoVoltar('/boas-vindas')).toBeNull();
  });
});
