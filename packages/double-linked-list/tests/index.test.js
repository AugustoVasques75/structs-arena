function somar(a, b) {
  return a + b;
}

describe('Validação do ambiente Jest', () => {
  test('Deve somar dois números corretamente', () => {
    expect(somar(2, 3)).toBe(5);
  });

  test('Deve verificar se o ambiente de testes está ativo', () => {
    expect(true).toBe(true);
  });
});