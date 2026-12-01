import { syncAll } from '../src/sync';

test('roda cada loja, envia cada resultado e isola falhas', async () => {
  const sent: [string, unknown][] = [];
  const results = await syncAll({
    readers: {
      gog: async () => ({ status: 'OK', games: [{ id: '1', title: 'Hades', coverUrl: null }] }),
      epic: async () => {
        throw new Error('quebrou');
      },
      amazon: async () => ({ status: 'LOGGED_OUT' }),
    },
    post: async (store, body) => {
      sent.push([store, body]);
      return { ok: true, gameCount: store === 'gog' ? 1 : 0 };
    },
  });
  expect(sent.map(([s]) => s).sort()).toEqual(['amazon', 'epic', 'gog']);
  expect(sent.find(([s]) => s === 'epic')?.[1]).toEqual({ status: 'ERROR', error: 'quebrou' });
  expect(results).toEqual({
    gog: { status: 'OK', gameCount: 1 },
    epic: { status: 'ERROR', gameCount: 0 },
    amazon: { status: 'LOGGED_OUT', gameCount: 0 },
  });
});

test('site recusando o envio (token inválido) vira NOT_CONNECTED', async () => {
  const results = await syncAll({
    readers: { gog: async () => ({ status: 'OK', games: [] }) },
    post: async () => ({ ok: false, status: 401 }),
  });
  expect(results).toEqual({ gog: { status: 'NOT_CONNECTED', gameCount: 0 } });
});
