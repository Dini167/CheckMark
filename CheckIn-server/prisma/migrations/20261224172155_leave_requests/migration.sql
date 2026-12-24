-- CreateEnum
CREATE TYPE "LeaveType" AS ENUM ('VACATION', 'RESERVE_DUTY', 'UNPAID');

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "vacationDaysPerYear" INTEGER NOT NULL DEFAULT 12;

-- AlterTable
ALTER TABLE "PayrollSnapshot" ADD COLUMN     "reserveDutyDays" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "sickDays" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "unpaidLeaveDays" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "vacationDays" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "vacationDaysPerYear" INTEGER;

-- CreateTable
CREATE TABLE "LeaveRequest" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "type" "LeaveType" NOT NULL,
    "fromDate" DATE NOT NULL,
    "toDate" DATE NOT NULL,
    "workDays" INTEGER NOT NULL,
    "note" VARCHAR(300),
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeaveRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LeaveRequest_userId_fromDate_idx" ON "LeaveRequest"("userId", "fromDate");

-- AddForeignKey
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
