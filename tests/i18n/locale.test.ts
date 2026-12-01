import { messages } from '@/i18n/messages';
import { pickLocale } from '@/i18n/locale';

test('cookie vence o navegador', () => {
  expect(pickLocale('en', 'pt-BR,pt;q=0.9')).toBe('en');
  expect(pickLocale('pt', 'en-US')).toBe('pt');
});
test('navegador em português vira pt', () => {
  expect(pickLocale(undefined, 'pt-BR,pt;q=0.9')).toBe('pt');
});
test('outros idiomas e ausência viram en', () => {
  expect(pickLocale(undefined, 'fr-FR')).toBe('en');
  expect(pickLocale(undefined, null)).toBe('en');
  expect(pickLocale('xx', null)).toBe('en');
});
test('pt e en têm as mesmas chaves', () => {
  expect(Object.keys(messages.en).sort()).toEqual(Object.keys(messages.pt).sort());
});
