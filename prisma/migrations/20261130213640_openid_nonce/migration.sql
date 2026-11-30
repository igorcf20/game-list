-- CreateTable
CREATE TABLE "OpenIdNonce" (
    "nonce" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpenIdNonce_pkey" PRIMARY KEY ("nonce")
);
