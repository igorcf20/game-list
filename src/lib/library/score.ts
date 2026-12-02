/** Cor da nota: verde a partir de 75, amarelo de 50 a 74, vermelho abaixo de 50. */
export function scoreTone(n: number) {
  return n >= 75 ? 'text-good' : n >= 50 ? 'text-mid' : 'text-bad';
}
