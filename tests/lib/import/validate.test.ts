import { parseImportBody } from '@/lib/import/validate';

const game = (i: number) => ({ id: String(i), title: `Game ${i}`, coverUrl: null });

test('aceita corpo válido da GOG', () => {
  expect(parseImportBody('gog', { status: 'OK', games: [game(1), { id: '2', title: 'Hades', coverUrl: 'https://x/y.jpg' }] })).toEqual({
    ok: true,
    store: 'GOG',
    result: { status: 'OK', games: [game(1), { id: '2', title: 'Hades', coverUrl: 'https://x/y.jpg' }] },
  });
});

test('aceita LOGGED_OUT e ERROR', () => {
  expect(parseImportBody('epic', { status: 'LOGGED_OUT' })).toEqual({ ok: true, store: 'EPIC', result: { status: 'LOGGED_OUT' } });
  expect(parseImportBody('amazon', { status: 'ERROR', error: 'HTTP 500' })).toEqual({
    ok: true,
    store: 'AMAZON',
    result: { status: 'ERROR', error: 'HTTP 500' },
  });
});

test.each([
  ['steam', { status: 'OK', games: [] }],
  ['xbox', { status: 'OK', games: [] }],
  ['gog', null],
  ['gog', { status: 'OK' }],
  ['gog', { status: 'PRIVATE' }],
  ['gog', { status: 'OK', games: 'nope' }],
  ['gog', { status: 'OK', games: Array.from({ length: 20_001 }, (_, i) => game(i)) }],
])('recusa loja %s com corpo inválido', (store, body) => {
  expect(parseImportBody(store, body).ok).toBe(false);
});

test('mensagem de erro longa é cortada', () => {
  const r = parseImportBody('gog', { status: 'ERROR', error: 'e'.repeat(2000) });
  expect(r.ok && r.result.status === 'ERROR' && r.result.error.length).toBe(500);
});

test('jogos inválidos são descartados e o resto é aceito', () => {
  const r = parseImportBody('gog', {
    status: 'OK',
    games: [
      game(1),
      { id: 1, title: 'x', coverUrl: null },
      { id: '2', title: '', coverUrl: null },
      { id: '3', title: 'x'.repeat(301), coverUrl: null },
      { id: '4', title: 'Ok', coverUrl: 'javascript:alert(1)' },
    ],
  });
  expect(r).toEqual({ ok: true, store: 'GOG', result: { status: 'OK', games: [game(1), { id: '4', title: 'Ok', coverUrl: null }] } });
});

test('se todos os jogos forem inválidos, recusa', () => {
  expect(parseImportBody('gog', { status: 'OK', games: [{ id: 1, title: 'x' }] }).ok).toBe(false);
});

test('link da loja só vale para a página de jogo da própria loja', () => {
  const r = parseImportBody('gog', {
    status: 'OK',
    games: [
      { id: '1', title: 'A', coverUrl: null, storeUrl: 'https://www.gog.com/en/game/hades' },
      { id: '2', title: 'B', coverUrl: null, storeUrl: 'https://evil.example/game/x' },
      { id: '3', title: 'C', coverUrl: null, storeUrl: 'https://gaming.amazon.com/details/x' },
      { id: '4', title: 'D', coverUrl: null, storeUrl: 'javascript:alert(1)' },
    ],
  });
  expect(r.ok && r.result.status === 'OK' && r.result.games.map((g) => g.storeUrl ?? null)).toEqual([
    'https://www.gog.com/en/game/hades',
    null,
    null,
    null,
  ]);
});
