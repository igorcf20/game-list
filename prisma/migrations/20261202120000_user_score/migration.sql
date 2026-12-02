-- AlterTable
ALTER TABLE "LibraryEntry" ADD COLUMN     "scoredAt" TIMESTAMP(3),
ADD COLUMN     "userScore" INTEGER;

-- CreateIndex
CREATE INDEX "LibraryEntry_userScore_idx" ON "LibraryEntry"("userScore");


-- Nota sempre entre 1 e 10, mesmo fora do app.
ALTER TABLE "LibraryEntry" ADD CONSTRAINT "LibraryEntry_userScore_range" CHECK ("userScore" BETWEEN 1 AND 10);
