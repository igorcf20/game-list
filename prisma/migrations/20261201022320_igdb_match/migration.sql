-- AlterTable
ALTER TABLE "LibraryEntry" ADD COLUMN     "groupKey" TEXT,
ADD COLUMN     "igdbId" INTEGER;

-- CreateTable
CREATE TABLE "Game" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT,
    "coverUrl" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Game_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreGameMatch" (
    "store" "Store" NOT NULL,
    "storeGameId" TEXT NOT NULL,
    "igdbId" INTEGER,
    "checkedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreGameMatch_pkey" PRIMARY KEY ("store","storeGameId")
);

-- CreateIndex
CREATE INDEX "LibraryEntry_store_storeGameId_idx" ON "LibraryEntry"("store", "storeGameId");

-- AddForeignKey
ALTER TABLE "LibraryEntry" ADD CONSTRAINT "LibraryEntry_igdbId_fkey" FOREIGN KEY ("igdbId") REFERENCES "Game"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreGameMatch" ADD CONSTRAINT "StoreGameMatch_igdbId_fkey" FOREIGN KEY ("igdbId") REFERENCES "Game"("id") ON DELETE SET NULL ON UPDATE CASCADE;
