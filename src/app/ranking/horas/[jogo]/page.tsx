import type { Metadata } from 'next';
import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/session';
import { getMessages } from '@/i18n/server';
import { Cover } from '@/app/biblioteca/game-card';
import { DiscordMark } from '@/components/discord-mark';
import { discordProfileUrl } from '@/lib/discord';
import { HOURS_USER_SELECT, HOURS_WHERE, hoursBoard } from '@/lib/ranking/hours';
import { normalizeTitle } from '@/lib/titles';
import { RankingHeader, RankingTabs } from '../../ranking-shell';

export const dynamic = 'force-dynamic';
const TOP = 100;
type Params = { params: Promise<{ jogo: string }> };

/**
 * Carrega só as entradas que podem ser deste jogo, com a mesma regra da lista de jogos
 * (keyResolver): as casadas com ele e as sem casamento cujo nome bate com o jogo ou com
 * o nome de loja de alguma entrada casada.
 */
async function loadBoard(rawKey: string) {
  let key: string;
  try {
    key = decodeURIComponent(rawKey);
  } catch {
    return null;
  }
  if (key.length > 302) return null;

  // Um nome que alguém tem casado com a IGDB fica no ranking do jogo da IGDB (o link do painel usa o nome).
  if (key.startsWith('t:')) {
    const matched = await db.libraryEntry.findFirst({
      where: { AND: [HOURS_WHERE, { normalizedTitle: key.slice(2), igdbId: { not: null } }] },
      select: { igdbId: true },
    });
    if (matched?.igdbId) key = `igdb:${matched.igdbId}`;
  }

  let match: Prisma.LibraryEntryWhereInput;
  const igdb = /^igdb:(\d{1,10})$/.exec(key);
  if (igdb) {
    const id = Number(igdb[1]);
    const game = await db.game.findUnique({ where: { id }, select: { name: true } });
    if (!game) return null;
    const storeTitles = await db.libraryEntry.findMany({ where: { AND: [HOURS_WHERE, { igdbId: id }] }, select: { normalizedTitle: true }, distinct: ['normalizedTitle'] });
    const titles = [...new Set([normalizeTitle(game.name), ...storeTitles.map((e) => e.normalizedTitle)])];
    match = { OR: [{ igdbId: id }, { igdbId: null, normalizedTitle: { in: titles } }] };
  } else if (key.startsWith('t:')) {
    match = { normalizedTitle: key.slice(2) };
  } else return null;
  const entries = await db.libraryEntry.findMany({ where: { AND: [HOURS_WHERE, match] }, include: { game: true, user: { select: HOURS_USER_SELECT } } });
  return hoursBoard(entries, key);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { t } = await getMessages();
  const board = await loadBoard((await params).jogo);
  return { title: board ? `${t.hoursGameTitle.replace('{title}', board.game.title)} · ${t.appName}` : t.appName };
}

export default async function HoursBoardPage({ params }: Params) {
  const [user, { t, locale }, { jogo }] = await Promise.all([currentUser(), getMessages(), params]);
  const board = await loadBoard(jogo);
  if (!board)
    return (
      <div className="mx-auto max-w-5xl px-5 pb-20 sm:px-8">
        <RankingHeader user={user} t={t} locale={locale} />
        <RankingTabs current="hours" t={t} />
        <p className="mt-12 rounded-2xl border border-dashed border-seam px-6 py-14 text-center text-dust">{t.hoursNotFound}</p>
        <Link href="/ranking/horas" className="mt-6 inline-block text-sm text-dust underline decoration-seam underline-offset-4 hover:text-chalk">
          {t.hoursBack}
        </Link>
        {user && !user.showHours && <p className="mt-8 text-sm text-dust">{t.hoursHowToJoin}</p>}
      </div>
    );
  const nf = new Intl.NumberFormat(locale === 'pt' ? 'pt-BR' : 'en-US');
  const hours = (m: number) => (m < 60 ? t.hoursUnderHour : t.hoursValue.replace('{n}', nf.format(Math.round(m / 60))));
  const rows = board.rows.slice(0, TOP);
  const top = rows[0]?.minutes ?? 1;

  return (
    <div className="mx-auto max-w-5xl px-5 pb-20 sm:px-8">
      <RankingHeader user={user} t={t} locale={locale} />
      <RankingTabs current="hours" t={t} />

      <Link href="/ranking/horas" className="mt-6 inline-block text-sm text-dust underline decoration-seam underline-offset-4 hover:text-chalk">
        {t.hoursBack}
      </Link>
      <section className="mt-4 flex items-center gap-5">
        <div className="aspect-[2/3] w-20 shrink-0 overflow-hidden rounded-lg ring-1 ring-seam sm:w-24">
          <Cover title={board.game.title} coverUrl={board.game.coverUrl} />
        </div>
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight [font-stretch:85%] sm:text-4xl">{t.hoursGameTitle.replace('{title}', board.game.title)}</h1>
          <p className="mt-2 text-dust">{t.hoursGameIntro}</p>
        </div>
      </section>

      <ol className="mt-8 divide-y divide-seam border-y border-seam">
        {rows.map((r, i) => {
          const me = user?.id === r.player.id;
          return (
            <li key={r.player.id} className={`relative flex items-center gap-4 py-3 sm:gap-5 ${me ? 'bg-glow/5' : ''}`}>
              <span className={`w-8 shrink-0 text-right font-bold tabular-nums [font-stretch:80%] sm:w-10 ${i < 3 ? 'text-3xl text-chalk' : 'text-xl text-dust'}`}>
                {i + 1}
              </span>
              {r.player.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.player.avatarUrl} alt="" className="size-11 shrink-0 rounded-xl ring-1 ring-seam" />
              ) : (
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-plank-hi font-bold text-dust">
                  {r.player.displayName.charAt(0).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <Link href={`/u/${r.player.publicSlug}`} className="block truncate font-semibold hover:underline sm:text-lg">
                  {r.player.displayName}
                  {me && <span className="ml-2 rounded-md bg-glow/15 px-1.5 py-0.5 text-xs font-medium text-glow">{t.hoursYou}</span>}
                </Link>
                {r.player.discordId && r.player.discordUsername && (
                  <a
                    href={discordProfileUrl(r.player.discordId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-dust hover:text-chalk"
                  >
                    <DiscordMark size={13} />
                    {r.player.discordUsername}
                  </a>
                )}
                {/* Barra proporcional ao recorde: mostra a distância entre os jogadores. */}
                <div aria-hidden className="mt-1.5 h-1 max-w-sm overflow-hidden rounded-full bg-plank-hi">
                  <div className="h-full rounded-full bg-glow/70" style={{ width: `${Math.max(2, (r.minutes / top) * 100)}%` }} />
                </div>
              </div>
              <span className="shrink-0 text-2xl font-bold tabular-nums [font-stretch:85%]">{hours(r.minutes)}</span>
            </li>
          );
        })}
      </ol>
      {user && !user.showHours && <p className="mt-8 text-sm text-dust">{t.hoursHowToJoin}</p>}
    </div>
  );
}
