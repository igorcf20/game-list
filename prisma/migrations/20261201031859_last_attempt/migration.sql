-- AlterTable
ALTER TABLE "StoreSync" ADD COLUMN     "lastAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "lastSyncedAt" DROP NOT NULL;

-- Até aqui as duas datas eram a mesma.
UPDATE "StoreSync" SET "lastAttemptAt" = "lastSyncedAt" WHERE "lastSyncedAt" IS NOT NULL;
