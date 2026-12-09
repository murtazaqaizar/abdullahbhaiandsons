-- Expenses can be voided (never deleted), say which account paid them, and are
-- tied to their cash/bank movement.

-- AlterTable
ALTER TABLE "MoneyMovement" ADD COLUMN     "expenseId" TEXT;

-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "paidFromId" TEXT,
ADD COLUMN     "voidReason" TEXT,
ADD COLUMN     "voidedAt" TIMESTAMP(3),
ADD COLUMN     "voidedById" TEXT;

-- CreateIndex
CREATE INDEX "MoneyMovement_expenseId_idx" ON "MoneyMovement"("expenseId");

-- AddForeignKey
ALTER TABLE "MoneyMovement" ADD CONSTRAINT "MoneyMovement_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_paidFromId_fkey" FOREIGN KEY ("paidFromId") REFERENCES "MoneyAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Columns only: no existing row is changed. Old expenses stay unlinked; voiding
-- one puts the money back into Cash in Hand, where all old expenses came from,
-- and the Expenses page shows them as paid from Cash.
