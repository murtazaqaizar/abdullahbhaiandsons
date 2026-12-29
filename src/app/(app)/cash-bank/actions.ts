"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { safeAction } from "@/lib/action-errors";
import { requirePermApi } from "@/lib/guards";
import { formatPKR, rupeesToPaisa } from "@/lib/money";
import { audit } from "@/lib/audit";

export type ActionResult = { ok: boolean; error?: string };

const drawingSchema = z.object({
  accountId: z.string().min(1),
  amountRs: z.coerce.number().positive("Enter an amount"),
  note: z.string().optional(),
});

// Owner withdrawal (spec feature 25): reduces money, excluded from expenses/profit.
export async function recordDrawing(formData: FormData): Promise<ActionResult> {
  return safeAction(async () => {
    const user = await requirePermApi("cashMove");
    const parsed = drawingSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message };
    const account = await prisma.moneyAccount.findUnique({ where: { id: parsed.data.accountId }, select: { name: true } });
    if (!account) return { ok: false, error: "That account no longer exists. Refresh the page." };
    await prisma.moneyMovement.create({
      data: {
        accountId: parsed.data.accountId,
        type: "DRAWING",
        amountPaisa: -rupeesToPaisa(parsed.data.amountRs),
        note: parsed.data.note || "Owner withdrawal",
      },
    });
    await audit(
      user,
      "CASH_DRAWING",
      "MoneyAccount",
      parsed.data.accountId,
      `Owner withdrawal of ${formatPKR(rupeesToPaisa(parsed.data.amountRs))} from ${account.name}${parsed.data.note ? ` — ${parsed.data.note}` : ""}`
    );
    revalidatePath("/cash-bank");
    return { ok: true };
}, (error) => ({ ok: false, error }));
}

const transferSchema = z.object({
  fromAccountId: z.string().min(1),
  toAccountId: z.string().min(1),
  amountRs: z.coerce.number().positive("Enter an amount"),
});

export async function recordTransfer(formData: FormData): Promise<ActionResult> {
  return safeAction(async () => {
    const user = await requirePermApi("cashMove");
    const parsed = transferSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message };
    const { fromAccountId, toAccountId, amountRs } = parsed.data;
    if (fromAccountId === toAccountId) return { ok: false, error: "Pick two different accounts" };
    const accounts = await prisma.moneyAccount.findMany({ where: { id: { in: [fromAccountId, toAccountId] } }, select: { id: true, name: true } });
    const from = accounts.find((a) => a.id === fromAccountId);
    const to = accounts.find((a) => a.id === toAccountId);
    if (!from || !to) return { ok: false, error: "That account no longer exists. Refresh the page." };
    const amountPaisa = rupeesToPaisa(amountRs);
    await prisma.$transaction([
      prisma.moneyMovement.create({
        data: { accountId: fromAccountId, type: "TRANSFER", amountPaisa: -amountPaisa, note: "Transfer out" },
      }),
      prisma.moneyMovement.create({
        data: { accountId: toAccountId, type: "TRANSFER", amountPaisa: amountPaisa, note: "Transfer in" },
      }),
    ]);
    await audit(user, "CASH_TRANSFER", "MoneyAccount", fromAccountId, `Transferred ${formatPKR(amountPaisa)} from ${from.name} to ${to.name}`);
    revalidatePath("/cash-bank");
    return { ok: true };
}, (error) => ({ ok: false, error }));
}

const adjustSchema = z.object({
  accountId: z.string().min(1),
  amountRs: z.coerce.number(),
  note: z.string().optional(),
});

// Opening balance / manual correction for an account (signed).
export async function adjustAccount(formData: FormData): Promise<ActionResult> {
  return safeAction(async () => {
    const user = await requirePermApi("cashAdjust");
    const parsed = adjustSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { ok: false, error: "Invalid input" };
    if (parsed.data.amountRs === 0) return { ok: false, error: "Enter a non-zero amount" };
    const account = await prisma.moneyAccount.findUnique({ where: { id: parsed.data.accountId }, select: { name: true } });
    if (!account) return { ok: false, error: "That account no longer exists. Refresh the page." };
    const amountPaisa = rupeesToPaisa(parsed.data.amountRs);
    await prisma.moneyMovement.create({
      data: {
        accountId: parsed.data.accountId,
        type: "ADJUST",
        amountPaisa,
        note: parsed.data.note || "Opening / adjustment",
      },
    });
    await audit(
      user,
      "CASH_ADJUST",
      "MoneyAccount",
      parsed.data.accountId,
      `Adjusted ${account.name} by ${amountPaisa > 0 ? "+" : "−"}${formatPKR(Math.abs(amountPaisa))}${parsed.data.note ? ` — ${parsed.data.note}` : ""}`
    );
    revalidatePath("/cash-bank");
    return { ok: true };
}, (error) => ({ ok: false, error }));
}
