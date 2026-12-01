import { metacriticSearch, parseStoreLinks, storePageLink } from '@/lib/library/links';

const e = (store: 'STEAM' | 'GOG' | 'EPIC' | 'AMAZON', storeGameId: string, storeUrl: string | null = null, title = 'Hades') => ({
  store,
  storeGameId,
  storeUrl,
  title,
});

test('Steam vai direto pela id do app', () => {
  expect(storePageLink(e('STEAM', '1145360'), null)).toEqual({ url: 'https://store.steampowered.com/app/1145360/', direct: true });
});

test('GOG usa o link da extensão, depois o da IGDB, depois a busca', () => {
  expect(storePageLink(e('GOG', '1', 'https://www.gog.com/game/hades'), { GOG: 'https://www.gog.com/en/game/outro' }).url).toBe(
    'https://www.gog.com/game/hades',
  );
  expect(storePageLink(e('GOG', '1'), { GOG: 'https://www.gog.com/en/game/hades' })).toEqual({
    url: 'https://www.gog.com/en/game/hades',
    direct: true,
  });
  expect(storePageLink(e('GOG', '1', null, 'Disco Elysium'), null)).toEqual({
    url: 'https://www.gog.com/en/games?query=Disco%20Elysium',
    direct: false,
  });
});

test('Epic pela IGDB ou pela busca', () => {
  expect(storePageLink(e('EPIC', 'ns:o'), { EPIC: 'https://store.epicgames.com/p/hades' }).direct).toBe(true);
  expect(storePageLink(e('EPIC', 'ns:o', null, 'A & B'), null).url).toBe('https://store.epicgames.com/browse?q=A%20%26%20B&sortBy=relevancy');
});

test('Amazon pela extensão ou cai na coleção', () => {
  expect(storePageLink(e('AMAZON', '/details/x', 'https://gaming.amazon.com/details/x'), null).direct).toBe(true);
  expect(storePageLink(e('AMAZON', 'x'), null)).toEqual({ url: 'https://gaming.amazon.com/my-collection', direct: false });
});

test('links da IGDB no banco: só lojas conhecidas e https', () => {
  expect(parseStoreLinks({ GOG: 'https://www.gog.com/game/x', EPIC: 'javascript:x', XBOX: 'https://x', STEAM: 3 })).toEqual({
    GOG: 'https://www.gog.com/game/x',
  });
  expect(parseStoreLinks(null)).toBeNull();
  expect(parseStoreLinks([1])).toBeNull();
});

test('busca no Metacritic', () => {
  expect(metacriticSearch('The Witcher 3')).toBe('https://www.metacritic.com/search/The%20Witcher%203/?category=13');
});
