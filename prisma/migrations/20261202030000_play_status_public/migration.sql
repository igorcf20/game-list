-- CreateEnum
CREATE TYPE "PlayStatus" AS ENUM ('WANT', 'PLAYING', 'FINISHED', 'ABANDONED');

-- AlterTable
ALTER TABLE "LibraryEntry" ADD COLUMN     "playStatus" "PlayStatus";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "publicSlug" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_publicSlug_key" ON "User"("publicSlug");

