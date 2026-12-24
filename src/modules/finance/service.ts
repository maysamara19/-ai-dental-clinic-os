import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  cashRegisterSessions,
  clinicInvoiceSequences,
  creditNotes,
  expenses,
  invoiceLines,
  invoices,
  patients,
  payments,
} from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { DomainError } from '@/lib/errors';
import { recordAuditEvent } from '@/modules/audit/logger';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';

/**
 * Integer-only DZD validation. Floating-point amounts are strictly forbidden.
 */
export const dzdAmountSchema = z
  .union([z.number().int().nonnegative(), z.string().regex(/^\d+$/)])
  .transform((v) => BigInt(v));

export const dzdPositiveAmountSchema = dzdAmountSchema.refine((v) => v > 0n, {
  message: 'Amount must be a positive integer in DZD.',
});

export const createInvoiceSchema = z.object({
  patientId: z.string().uuid(),
  lines: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(200),
        quantity: z.number().int().min(1).max(1000),
        unitPriceDzd: dzdAmountSchema,
      }),
    )
    .min(1)
    .max(50),
});

export const recordPaymentSchema = z.object({
  invoiceId: z.string().uuid(),
  amountDzd: dzdPositiveAmountSchema,
  method: z.enum(['cash', 'baridimob_manual', 'future_provider']),
  referenceCode: z.string().trim().max(120).optional(),
});

export const createCreditNoteSchema = z.object({
  invoiceId: z.string().uuid(),
  amountDzd: dzdPositiveAmountSchema,
  reason: z.string().trim().min(3).max(300),
});

export const createExpenseSchema = z.object({
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(2).max(300),
  amountDzd: dzdPositiveAmountSchema,
  incurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export function computeInvoiceTotalDzd(
  lines: readonly { quantity: number; unitPriceDzd: bigint }[],
): bigint {
  let total = 0n;
  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new DomainError(400, 'INVALID_QUANTITY', 'Line quantity must be a positive integer.');
    }
    if (line.unitPriceDzd < 0n) {
      throw new DomainError(400, 'INVALID_PRICE', 'Unit price must be a non-negative integer in DZD.');
    }
    total += BigInt(line.quantity) * line.unitPriceDzd;
  }
  return total;
}

export function formatInvoiceNumber(fiscalYear: number, seq: bigint): string {
  return `FAC-${fiscalYear}-${String(seq).padStart(6, '0')}`;
}

export async function createInvoice(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const input = createInvoiceSchema.parse(rawInput);
  const totalDzd = computeInvoiceTotalDzd(input.lines);
  const fiscalYear = new Date().getUTCFullYear();

  return withTenant(principal.clinicId, async (tx) => {
    const [patient] = await tx
      .select({ id: patients.id })
      .from(patients)
      .where(and(eq(patients.id, input.patientId), eq(patients.clinicId, principal.clinicId)))
      .limit(1);
    if (!patient) throw new DomainError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');

    // Atomic concurrency-safe fiscal year invoice numbering
    const [seqRow] = await tx
      .insert(clinicInvoiceSequences)
      .values({
        clinicId: principal.clinicId,
        fiscalYear,
        lastNumber: 1n,
      })
      .onConflictDoUpdate({
        target: [clinicInvoiceSequences.clinicId, clinicInvoiceSequences.fiscalYear],
        set: { lastNumber: sql`${clinicInvoiceSequences.lastNumber} + 1` },
      })
      .returning({ lastNumber: clinicInvoiceSequences.lastNumber });

    const seqNum = seqRow?.lastNumber ?? 1n;
    const invoiceNumber = formatInvoiceNumber(fiscalYear, seqNum);

    const [inv] = await tx
      .insert(invoices)
      .values({
        clinicId: principal.clinicId,
        patientId: input.patientId,
        invoiceNumber,
        totalDzd,
        status: 'issued',
      })
      .returning();

    if (!inv) throw new DomainError(500, 'INVOICE_CREATE_FAILED', 'Failed to create invoice.');

    await tx.insert(invoiceLines).values(
      input.lines.map((l) => ({
        clinicId: principal.clinicId,
        invoiceId: inv.id,
        label: l.label,
        quantity: l.quantity,
        unitPriceDzd: l.unitPriceDzd,
      })),
    );

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'finance.invoice.issued',
      resourceType: 'invoice',
      resourceId: inv.id,
      metadata: { invoiceNumber, totalDzd: totalDzd.toString(), lineCount: input.lines.length },
      ipAddress: ipAddress ?? null,
    });

    return { ...inv, totalDzd: inv.totalDzd.toString() };
  });
}

export async function recordPayment(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const input = recordPaymentSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [inv] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, input.invoiceId), eq(invoices.clinicId, principal.clinicId)))
      .limit(1);
    if (!inv) throw new DomainError(404, 'INVOICE_NOT_FOUND', 'Invoice not found.');

    // BaridiMob manual evidence is NEVER auto-verified.
    const initialStatus = input.method === 'baridimob_manual' ? 'pending_verification' : 'recorded';

    const [pmt] = await tx
      .insert(payments)
      .values({
        clinicId: principal.clinicId,
        invoiceId: inv.id,
        amountDzd: input.amountDzd,
        method: input.method,
        verificationStatus: initialStatus,
        referenceCode: input.referenceCode ?? null,
      })
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'finance.payment.recorded',
      resourceType: 'payment',
      resourceId: pmt?.id ?? null,
      metadata: {
        invoiceId: inv.id,
        amountDzd: input.amountDzd.toString(),
        method: input.method,
        verificationStatus: initialStatus,
      },
      ipAddress: ipAddress ?? null,
    });

    return pmt ? { ...pmt, amountDzd: pmt.amountDzd.toString() } : null;
  });
}

export async function verifyClinicPayment(
  principal: AuthenticatedClinicPrincipal,
  paymentId: string,
  ipAddress?: string | null,
) {
  const id = z.string().uuid().parse(paymentId);

  return withTenant(principal.clinicId, async (tx) => {
    const [pmt] = await tx
      .select()
      .from(payments)
      .where(and(eq(payments.id, id), eq(payments.clinicId, principal.clinicId)))
      .limit(1);
    if (!pmt) throw new DomainError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
    if (pmt.verificationStatus === 'verified') {
      throw new DomainError(409, 'PAYMENT_ALREADY_VERIFIED', 'Payment is already verified.');
    }

    const [updated] = await tx
      .update(payments)
      .set({ verificationStatus: 'verified', verifiedBy: principal.userId })
      .where(and(eq(payments.id, id), eq(payments.clinicId, principal.clinicId)))
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'finance.payment.verified',
      resourceType: 'payment',
      resourceId: id,
      metadata: { amountDzd: pmt.amountDzd.toString() },
      ipAddress: ipAddress ?? null,
    });

    return updated ? { ...updated, amountDzd: updated.amountDzd.toString() } : null;
  });
}

export async function issueCreditNote(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const input = createCreditNoteSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [inv] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, input.invoiceId), eq(invoices.clinicId, principal.clinicId)))
      .limit(1);
    if (!inv) throw new DomainError(404, 'INVOICE_NOT_FOUND', 'Invoice not found.');
    if (input.amountDzd > inv.totalDzd) {
      throw new DomainError(400, 'CREDIT_EXCEEDS_INVOICE', 'Credit note cannot exceed invoice total.');
    }

    const [note] = await tx
      .insert(creditNotes)
      .values({
        clinicId: principal.clinicId,
        invoiceId: inv.id,
        amountDzd: input.amountDzd,
        reason: input.reason,
        approvedBy: principal.userId,
      })
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'finance.credit_note.issued',
      resourceType: 'credit_note',
      resourceId: note?.id ?? null,
      metadata: { invoiceId: inv.id, amountDzd: input.amountDzd.toString() },
      ipAddress: ipAddress ?? null,
    });

    return note ? { ...note, amountDzd: note.amountDzd.toString() } : null;
  });
}

export async function recordExpense(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const input = createExpenseSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [exp] = await tx
      .insert(expenses)
      .values({
        clinicId: principal.clinicId,
        category: input.category,
        description: input.description,
        amountDzd: input.amountDzd,
        incurredOn: input.incurredOn,
        recordedBy: principal.userId,
      })
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'finance.expense.recorded',
      resourceType: 'expense',
      resourceId: exp?.id ?? null,
      metadata: { category: input.category, amountDzd: input.amountDzd.toString() },
      ipAddress: ipAddress ?? null,
    });

    return exp ? { ...exp, amountDzd: exp.amountDzd.toString() } : null;
  });
}

export async function getClinicFinanceSummary(principal: AuthenticatedClinicPrincipal) {
  return withTenant(principal.clinicId, async (tx) => {
    const [invoicedRow] = await tx
      .select({ total: sql<string>`COALESCE(SUM(${invoices.totalDzd}), 0)::text` })
      .from(invoices)
      .where(eq(invoices.clinicId, principal.clinicId));

    const [paidRow] = await tx
      .select({ total: sql<string>`COALESCE(SUM(${payments.amountDzd}), 0)::text` })
      .from(payments)
      .where(
        and(
          eq(payments.clinicId, principal.clinicId),
          sql`${payments.verificationStatus} IN ('recorded', 'verified')`,
        ),
      );

    const [expenseRow] = await tx
      .select({ total: sql<string>`COALESCE(SUM(${expenses.amountDzd}), 0)::text` })
      .from(expenses)
      .where(eq(expenses.clinicId, principal.clinicId));

    const invoiced = BigInt(invoicedRow?.total ?? '0');
    const paid = BigInt(paidRow?.total ?? '0');
    const totalExpenses = BigInt(expenseRow?.total ?? '0');

    const recentRegisters = await tx
      .select()
      .from(cashRegisterSessions)
      .where(eq(cashRegisterSessions.clinicId, principal.clinicId))
      .orderBy(desc(cashRegisterSessions.openedAt))
      .limit(5);

    return {
      currency: 'DZD' as const,
      invoicedDzd: invoiced.toString(),
      collectedDzd: paid.toString(),
      outstandingDzd: (invoiced > paid ? invoiced - paid : 0n).toString(),
      expensesDzd: totalExpenses.toString(),
      netProfitDzd: (paid - totalExpenses).toString(),
      recentCashRegisters: recentRegisters.map((r) => ({
        ...r,
        openingBalanceDzd: r.openingBalanceDzd.toString(),
        closingBalanceDzd: r.closingBalanceDzd?.toString() ?? null,
        expectedBalanceDzd: r.expectedBalanceDzd?.toString() ?? null,
      })),
    };
  });
}
