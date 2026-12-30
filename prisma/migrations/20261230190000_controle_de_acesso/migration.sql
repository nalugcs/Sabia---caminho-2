CREATE TABLE "AttemptWindow" (
  "key" TEXT NOT NULL PRIMARY KEY,
  "attempts" INTEGER NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "AttemptWindow_expiresAt_idx" ON "AttemptWindow" ("expiresAt");

CREATE TABLE "AccessInvitation" (
  "participantId" TEXT NOT NULL PRIMARY KEY REFERENCES "Participant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "digest" TEXT NOT NULL,
  "receipt" TEXT NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "AccessInvitation_digest_key" ON "AccessInvitation" ("digest");
CREATE INDEX "AccessInvitation_expiresAt_idx" ON "AccessInvitation" ("expiresAt");
