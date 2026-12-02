import { Prisma, type Store } from '@prisma/client';
import { db } from '@/lib/db';
import { igdbCoverUrl } from './client';

/** Campos de jogo pedidos à IGDB em toda consulta de jogos. */
export const GAME_FIELDS =
  'id,name,slug,cover.image_id,aggregated_rating,aggregated_rating_count,rating,rating_count,first_release_date,genres.name,websites.url,similar_games';

export type IgdbGame = {
  id: number;
  name: string;
  slug?: string;
  cover?: { image_id?: string };
  aggregated_rating?: number;
  aggregated_rating_count?: number;
  rating?: number;
  rating_count?: number;
  first_release_date?: number;
  genres?: { name?: string }[];
  websites?: { url?: string }[];
  similar_games?: number[];
};

/** Reconhece pelo endereço a página do jogo em cada loja que mostramos. */
export function storeFromUrl(url: string): Store | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname.replace(/^www\./, '');
  if (host === 'store.steampowered.com' && u.pathname.startsWith('/app/')) return 'STEAM';
  if (host === 'gog.com' && /\/game\//.test(u.pathname)) return 'GOG';
  if (host === 'store.epicgames.com' || (host === 'epicgames.com' && u.pathname.includes('/store/'))) return 'EPIC';
  if (host === 'gaming.amazon.com') return 'AMAZON';
  return null;
}

export function storeLinksOf(g: IgdbGame): Partial<Record<Store, string>> {
  const links: Partial<Record<Store, string>> = {};
  for (const w of g.websites ?? []) {
    const store = w.url && w.url.length <= 500 ? storeFromUrl(w.url) : null;
    if (store && !links[store]) links[store] = w.url!;
  }
  return links;
}

const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : null);

/** Grava (ou atualiza) jogos da IGDB no cache. */
export async function upsertGames(games: IgdbGame[], now: Date, tx: Prisma.TransactionClient = db) {
  if (games.length === 0) return;
  const rows = games.map((g) => {
    const release = num(g.first_release_date, 4_102_444_800);
    const genres = (g.genres ?? []).flatMap((x) => (typeof x.name === 'string' ? [x.name.slice(0, 60)] : [])).slice(0, 6);
    const similar = (g.similar_games ?? []).filter((id) => Number.isInteger(id) && id > 0).slice(0, 20);
    return Prisma.sql`(${g.id}, ${g.name.slice(0, 300)}, ${g.slug ?? null}, ${igdbCoverUrl(g.cover?.image_id)},
      ${num(g.aggregated_rating, 100)}::float8, ${num(g.aggregated_rating_count, 1e7)}::int,
      ${num(g.rating, 100)}::float8, ${num(g.rating_count, 1e9)}::int,
      ${release === null ? null : new Date(release * 1000)}::timestamp, ${genres}::text[],
      ${JSON.stringify(storeLinksOf(g))}::jsonb, ${similar}::int[], ${now})`;
  });
  await tx.$executeRaw`
    INSERT INTO "Game" ("id", "name", "slug", "coverUrl", "criticRating", "criticRatingCount", "userRating",
      "userRatingCount", "releaseDate", "genres", "storeLinks", "similarIds", "updatedAt")
    VALUES ${Prisma.join(rows)}
    ON CONFLICT ("id") DO UPDATE SET "name" = EXCLUDED."name", "slug" = EXCLUDED."slug", "coverUrl" = EXCLUDED."coverUrl",
      "criticRating" = EXCLUDED."criticRating", "criticRatingCount" = EXCLUDED."criticRatingCount",
      "userRating" = EXCLUDED."userRating", "userRatingCount" = EXCLUDED."userRatingCount",
      "releaseDate" = EXCLUDED."releaseDate", "genres" = EXCLUDED."genres", "storeLinks" = EXCLUDED."storeLinks",
      "similarIds" = EXCLUDED."similarIds",
      "updatedAt" = EXCLUDED."updatedAt"`;
}
