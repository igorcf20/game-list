-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "criticRating" DOUBLE PRECISION,
ADD COLUMN     "criticRatingCount" INTEGER,
ADD COLUMN     "genres" TEXT[],
ADD COLUMN     "releaseDate" TIMESTAMP(3),
ADD COLUMN     "storeLinks" JSONB,
ADD COLUMN     "userRating" DOUBLE PRECISION,
ADD COLUMN     "userRatingCount" INTEGER;

-- AlterTable
ALTER TABLE "LibraryEntry" ADD COLUMN     "storeUrl" TEXT;

-- CreateTable
CREATE TABLE "SteamReview" (
    "appId" TEXT NOT NULL,
    "positive" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SteamReview_pkey" PRIMARY KEY ("appId")
);
