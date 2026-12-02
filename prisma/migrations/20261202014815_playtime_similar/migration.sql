-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "similarIds" INTEGER[];

-- AlterTable
ALTER TABLE "LibraryEntry" ADD COLUMN     "playtimeMinutes" INTEGER,
ADD COLUMN     "playtimeRecent" INTEGER;
