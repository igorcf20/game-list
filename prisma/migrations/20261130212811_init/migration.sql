-- CreateEnum
CREATE TYPE "Store" AS ENUM ('STEAM', 'GOG', 'EPIC', 'AMAZON');

-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('OK', 'PRIVATE', 'ERROR');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "steamId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LibraryEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "store" "Store" NOT NULL,
    "storeGameId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "normalizedTitle" TEXT NOT NULL,
    "coverUrl" TEXT,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LibraryEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreSync" (
    "userId" TEXT NOT NULL,
    "store" "Store" NOT NULL,
    "status" "SyncStatus" NOT NULL,
    "lastSyncedAt" TIMESTAMP(3) NOT NULL,
    "lastError" TEXT,
    "gameCount" INTEGER NOT NULL,

    CONSTRAINT "StoreSync_pkey" PRIMARY KEY ("userId","store")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_steamId_key" ON "User"("steamId");

-- CreateIndex
CREATE INDEX "LibraryEntry_userId_normalizedTitle_idx" ON "LibraryEntry"("userId", "normalizedTitle");

-- CreateIndex
CREATE UNIQUE INDEX "LibraryEntry_userId_store_storeGameId_key" ON "LibraryEntry"("userId", "store", "storeGameId");

-- AddForeignKey
ALTER TABLE "LibraryEntry" ADD CONSTRAINT "LibraryEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreSync" ADD CONSTRAINT "StoreSync_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
