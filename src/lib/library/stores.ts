import type { Store } from '@prisma/client';

export const STORES: Store[] = ['STEAM', 'GOG', 'EPIC', 'AMAZON'];

export const STORE_LABEL: Record<Store, string> = {
  STEAM: 'Steam',
  GOG: 'GOG',
  EPIC: 'Epic',
  AMAZON: 'Amazon',
};

export function parseStore(value: string | undefined): Store | undefined {
  const upper = value?.toUpperCase();
  return STORES.find((s) => s === upper);
}
