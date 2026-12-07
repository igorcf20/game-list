"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import type { Messages } from "@/i18n/messages";
import type { Locale } from "@/i18n/locale";
import { genreLabel } from "@/i18n/genres";
import { SORT_KEYS, type SortKey } from "@/lib/library/query";
import {
  PLAY_STATUSES,
  statusFilterSlug,
  type StatusFilter,
} from "@/lib/library/play-status";

const selectClass =
  "min-w-0 max-w-full appearance-none rounded-xl border border-seam bg-plank py-2 pr-9 pl-3 text-sm text-chalk transition hover:border-dust focus:border-glow focus:outline-none";

function Chevron() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      aria-hidden
      className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-dust"
    >
      <path
        d="M2 4l4 4 4-4"
        stroke="currentColor"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LibraryControls({
  t,
  locale,
  sort,
  genre,
  multiStore,
  genres,
  multiStoreCount,
  shown,
  status,
  statusCounts,
  showExport = true,
  hideHoursSort = false,
}: {
  t: Messages;
  locale: Locale;
  sort: SortKey;
  genre: string | null;
  multiStore: boolean;
  genres: { genre: string; count: number }[];
  multiStoreCount: number;
  shown: number;
  status: StatusFilter | null;
  statusCounts: Record<StatusFilter, number>;
  showExport?: boolean;
  /** Perfil público sem horas: ordenar por horas não faria nada. */
  hideHoursSort?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();

  const set = (changes: Record<string, string | null>) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    const qs = p.toString();
    start(() =>
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }),
    );
  };
  const filtered = genre !== null || multiStore || status !== null;
  const anyStatus = PLAY_STATUSES.some((s) => statusCounts[s] > 0);

  return (
    <div
      className={`mb-6 flex flex-wrap items-center gap-2 transition-opacity ${pending ? "opacity-60" : ""}`}
    >
      <label className="sr-only" htmlFor="sort">
        {t.sortLabel}
      </label>
      <span className="relative min-w-0">
        <select
          id="sort"
          value={sort}
          onChange={(e) =>
            set({ ordem: e.target.value === "nome" ? null : e.target.value })
          }
          className={selectClass}
        >
          {SORT_KEYS.filter((k) => !(hideHoursSort && k === "horas")).map((k) => (
            <option key={k} value={k}>
              {t.sortLabel}: {t[`sort_${k}`]}
            </option>
          ))}
        </select>
        <Chevron />
      </span>

      {genres.length > 0 && (
        <>
          <label className="sr-only" htmlFor="genre">
            {t.genreLabel}
          </label>
          <span className="relative min-w-0">
            <select
              id="genre"
              value={genre ?? ""}
              onChange={(e) => set({ genero: e.target.value || null })}
              className={selectClass}
            >
              <option value="">{t.allGenres}</option>
              {genres.map((g) => (
                <option key={g.genre} value={g.genre}>
                  {genreLabel(g.genre, locale)} ({g.count})
                </option>
              ))}
            </select>
            <Chevron />
          </span>
        </>
      )}

      {anyStatus && (
        <>
          <label className="sr-only" htmlFor="status">
            {t.statusLabel}
          </label>
          <span className="relative min-w-0">
            <select
              id="status"
              value={status ? statusFilterSlug(status) : ""}
              onChange={(e) => set({ status: e.target.value || null })}
              className={selectClass}
            >
              <option value="">{t.allStatuses}</option>
              {([...PLAY_STATUSES, "NONE"] as const).map((s) => (
                <option key={s} value={statusFilterSlug(s)}>
                  {t[`status_${s}`]} ({statusCounts[s]})
                </option>
              ))}
            </select>
            <Chevron />
          </span>
        </>
      )}

      {multiStoreCount > 0 && (
        <button
          type="button"
          aria-pressed={multiStore}
          onClick={() => set({ filtro: multiStore ? null : "varias-lojas" })}
          className={`rounded-xl border px-3 py-2 text-sm transition ${
            multiStore
              ? "border-glow bg-glow/15 text-chalk"
              : "border-seam text-dust hover:border-dust hover:text-chalk"
          }`}
        >
          {t.multiStore}{" "}
          <span className="tabular-nums">({multiStoreCount})</span>
        </button>
      )}

      {filtered && (
        <button
          type="button"
          onClick={() => set({ genero: null, filtro: null, status: null })}
          className="px-2 py-2 text-sm text-dust underline decoration-seam underline-offset-4 hover:text-chalk"
        >
          {t.clearFilters}
        </button>
      )}

      <span className="ml-auto flex items-center gap-4 text-sm text-dust">
        <span className="tabular-nums" aria-live="polite">
          {t.gameCount.replace(
            "{n}",
            shown.toLocaleString(locale === "pt" ? "pt-BR" : "en-US"),
          )}
        </span>
        {showExport && (
          <a
            href="/api/export"
            download
            className="underline decoration-seam underline-offset-4 hover:text-chalk"
          >
            {t.exportCsv}
          </a>
        )}
      </span>
    </div>
  );
}
