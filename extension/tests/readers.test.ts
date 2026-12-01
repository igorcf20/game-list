import { readGog } from '../src/readers/gog';
import { readEpic } from '../src/readers/epic';
import { amazonResult, parseAmazonTiles } from '../src/readers/amazon';

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
const html = () => new Response('<html>login</html>', { headers: { 'content-type': 'text/html' } });

describe('GOG', () => {
  const page = (n: number, total: number, products: { id: number; title: string; image?: string; url?: string }[]) =>
    json({ page: n, totalPages: total, products });

  test('lê todas as páginas, com capa', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(page(1, 2, [{ id: 1, title: 'Disco Elysium', image: '//images-1.gog-statics.com/abc' }]))
      .mockResolvedValueOnce(page(2, 2, [{ id: 2, title: 'Hades', url: '/en/game/hades' }]));
    expect(await readGog(fetchFn)).toEqual({
      status: 'OK',
      games: [
        { id: '1', title: 'Disco Elysium', coverUrl: 'https://images-1.gog-statics.com/abc_392.jpg' },
        { id: '2', title: 'Hades', coverUrl: null, storeUrl: 'https://www.gog.com/en/game/hades' },
      ],
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    const [url, init] = fetchFn.mock.calls[1];
    expect(url).toBe('https://embed.gog.com/account/getFilteredProducts?mediaType=1&page=2');
    expect(init.credentials).toBe('include');
  });

  test('deslogado (HTML ou 401) vira LOGGED_OUT', async () => {
    expect(await readGog(vi.fn().mockResolvedValue(html()))).toEqual({ status: 'LOGGED_OUT' });
    expect(await readGog(vi.fn().mockResolvedValue(new Response('', { status: 401 })))).toEqual({ status: 'LOGGED_OUT' });
  });

  test('biblioteca vazia vira OK vazio', async () => {
    expect(await readGog(vi.fn().mockResolvedValue(page(1, 0, [])))).toEqual({ status: 'OK', games: [] });
  });

  test('erro de servidor vira ERROR', async () => {
    expect(await readGog(vi.fn().mockResolvedValue(new Response('', { status: 503 })))).toEqual({ status: 'ERROR', error: 'HTTP 503' });
  });

  test('totalPages absurdo não vira laço sem fim e não finge que leu tudo', async () => {
    const fetchFn = vi.fn().mockImplementation(async () => page(1, 1_000_000, []));
    expect((await readGog(fetchFn)).status).toBe('ERROR');
    expect(fetchFn.mock.calls.length).toBeLessThanOrEqual(200);
  });
});

describe('Epic', () => {
  const orders = (items: object[], nextPageToken: string | null, orderStatus = 'COMPLETED') =>
    json({ orders: [{ orderType: 'PURCHASE', orderStatus, items }], nextPageToken });
  const item = (description: string, offerId: string, status = 'FULFILLED') => ({ description, offerId, namespace: 'ns', status });

  test('segue nextPageToken e junta os itens', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(orders([item('Celeste', 'a')], 'p2'))
      .mockResolvedValueOnce(orders([item('Control', 'b')], null));
    expect(await readEpic(fetchFn)).toEqual({
      status: 'OK',
      games: [
        { id: 'ns:a', title: 'Celeste', coverUrl: null },
        { id: 'ns:b', title: 'Control', coverUrl: null },
      ],
    });
    expect(String(fetchFn.mock.calls[1][0])).toContain('nextPageToken=p2');
    expect(fetchFn.mock.calls[0][1].credentials).toBe('include');
  });

  test('ignora pedidos e itens reembolsados', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(orders([item('Refund Me', 'r')], 'p2', 'REFUNDED'))
      .mockResolvedValueOnce(orders([item('Keep', 'k'), item('Item Refund', 'x', 'REFUNDED')], null));
    const r = await readEpic(fetchFn);
    expect(r).toEqual({ status: 'OK', games: [{ id: 'ns:k', title: 'Keep', coverUrl: null }] });
  });

  test('o mesmo jogo em dois pedidos aparece uma vez', async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce(
      json({ orders: [{ orderStatus: 'COMPLETED', items: [item('Celeste', 'a')] }, { orderStatus: 'COMPLETED', items: [item('Celeste', 'a')] }], nextPageToken: null }),
    );
    expect(await readEpic(fetchFn)).toMatchObject({ games: [{ id: 'ns:a' }] });
  });

  test('parar no teto de páginas com mais por vir vira ERROR, não lista parcial', async () => {
    let n = 0;
    const fetchFn = vi.fn().mockImplementation(async () => orders([item(`G${n}`, `o${n}`)], `t${n++}`));
    expect((await readEpic(fetchFn)).status).toBe('ERROR');
  });

  test('ignora estorno (chargeback) e moeda de jogo', async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce(
      json({
        orders: [
          { orderStatus: 'CHARGEBACK', items: [item('Estornado', 'c')] },
          { orderStatus: 'COMPLETED', items: [item('1,000 V-Bucks', 'v'), item('Celeste', 'a')] },
        ],
        nextPageToken: null,
      }),
    );
    expect(await readEpic(fetchFn)).toEqual({ status: 'OK', games: [{ id: 'ns:a', title: 'Celeste', coverUrl: null }] });
  });

  test('token repetido encerra a leitura', async () => {
    const fetchFn = vi.fn().mockImplementation(async () => orders([item('Celeste', 'a')], 'same'));
    await readEpic(fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  test('deslogado vira LOGGED_OUT', async () => {
    expect(await readEpic(vi.fn().mockResolvedValue(new Response('', { status: 403 })))).toEqual({ status: 'LOGGED_OUT' });
    expect(await readEpic(vi.fn().mockResolvedValue(html()))).toEqual({ status: 'LOGGED_OUT' });
  });

  test('erro de rede vira ERROR', async () => {
    expect(await readEpic(vi.fn().mockRejectedValue(new Error('offline')))).toEqual({ status: 'ERROR', error: 'offline' });
  });
});

describe('Amazon', () => {
  test('nenhum card encontrado vira ERROR (não apaga a lista)', () => {
    expect(amazonResult([])).toEqual({ status: 'ERROR', error: 'nenhum jogo encontrado na página da Amazon' });
    expect(amazonResult('LOGGED_OUT')).toEqual({ status: 'LOGGED_OUT' });
    expect(amazonResult([{ id: '/details/x', title: 'Control', image: null }])).toEqual({
      status: 'OK',
      games: [{ id: '/details/x', title: 'Control', coverUrl: null, storeUrl: 'https://gaming.amazon.com/details/x' }],
    });
  });

  test('limpa, valida e remove repetidos', () => {
    expect(
      parseAmazonTiles([
        { id: 'amzn1.a', title: '  Fallout 76 ', image: 'https://m.media-amazon.com/x.jpg' },
        { id: 'amzn1.a', title: 'Fallout 76', image: null },
        { id: '', title: 'Sem id', image: null },
        { id: 'amzn1.b', title: '', image: null },
        { id: 'amzn1.c', title: 'Control', image: 'http://inseguro/x.jpg' },
      ]),
    ).toEqual([
      { id: 'amzn1.a', title: 'Fallout 76', coverUrl: 'https://m.media-amazon.com/x.jpg' },
      { id: 'amzn1.c', title: 'Control', coverUrl: null },
    ]);
  });
});

test('link da GOG só aceita caminho de página de jogo', async () => {
  const { gogStoreUrl } = await import('../src/readers/gog');
  expect(gogStoreUrl('/game/disco_elysium')).toBe('https://www.gog.com/game/disco_elysium');
  expect(gogStoreUrl('//evil.example/game/x')).toBeUndefined();
  expect(gogStoreUrl('https://evil.example/game/x')).toBeUndefined();
  expect(gogStoreUrl('/account')).toBeUndefined();
  expect(gogStoreUrl(42)).toBeUndefined();
});
