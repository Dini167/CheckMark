-- תוספת של Claude: ארגונים מעל הצוותים.
-- צוותים קיימים: כל צוות הופך לארגון משלו, כדי שאף נתון לא יאבד.
-- CreateEnum
CREATE TYPE "WorkWeek" AS ENUM ('PRIVATE_5', 'PUBLIC_5');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'ORG_ADMIN';


-- AlterTable
ALTER TABLE "User" ADD COLUMN     "organizationId" INTEGER;

-- CreateTable
CREATE TABLE "Organization" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "workWeek" "WorkWeek" NOT NULL DEFAULT 'PRIVATE_5',
    "shortDay" INTEGER NOT NULL DEFAULT 4,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- AlterTable: the column starts nullable, is filled for existing teams, then becomes required
ALTER TABLE "Team" ADD COLUMN "organizationId" INTEGER;

DO $$
DECLARE
  t RECORD;
  org_id INTEGER;
BEGIN
  FOR t IN SELECT "id", "name", "createdAt" FROM "Team" LOOP
    INSERT INTO "Organization" ("name", "createdAt") VALUES (t."name", t."createdAt") RETURNING "id" INTO org_id;
    UPDATE "Team" SET "organizationId" = org_id WHERE "id" = t."id";
    UPDATE "User" SET "organizationId" = org_id WHERE "teamId" = t."id";
  END LOOP;
END $$;

ALTER TABLE "Team" ALTER COLUMN "organizationId" SET NOT NULL;

-- CreateTable
CREATE TABLE "Invitation" (
    "id" SERIAL NOT NULL,
    "organizationId" INTEGER NOT NULL,
    "email" VARCHAR(120) NOT NULL,
    "role" "Role" NOT NULL,
    "teamName" VARCHAR(80),
    "hourlyRate" DECIMAL(8,2),
    "tokenHash" CHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "invitedById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_tokenHash_key" ON "Invitation"("tokenHash");

-- CreateIndex
CREATE INDEX "Invitation_organizationId_idx" ON "Invitation"("organizationId");

-- CreateIndex
CREATE INDEX "User_organizationId_idx" ON "User"("organizationId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
