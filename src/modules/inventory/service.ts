import { and, eq, lte, sql } from 'drizzle-orm';
import { z } from 'zod';
import { inventoryItems, stockMovements, suppliers } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { DomainError } from '@/lib/errors';
import { recordAuditEvent } from '@/modules/audit/logger';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';

export const createInventoryItemSchema = z.object({
  category: z.string().trim().min(2).max(80),
  name: z.string().trim().min(2).max(160),
  sku: z.string().trim().max(80).optional(),
  minThreshold: z.number().int().min(0).max(10_000).default(5),
  unitCostDzd: z.union([z.number().int().nonnegative(), z.string().regex(/^\d+$/)]).transform((v) => BigInt(v)),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  supplierId: z.string().uuid().optional(),
});

export const recordStockMovementSchema = z.object({
  itemId: z.string().uuid(),
  deltaQuantity: z.number().int().refine((v) => v !== 0, {
    message: 'Stock delta cannot be zero.',
  }),
  reason: z.string().trim().min(2).max(200),
});

export async function createInventoryItem(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const input = createInventoryItemSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    if (input.supplierId) {
      const [sup] = await tx
        .select({ id: suppliers.id })
        .from(suppliers)
        .where(and(eq(suppliers.id, input.supplierId), eq(suppliers.clinicId, principal.clinicId)))
        .limit(1);
      if (!sup) throw new DomainError(404, 'SUPPLIER_NOT_FOUND', 'Supplier not found in this clinic.');
    }

    const [item] = await tx
      .insert(inventoryItems)
      .values({
        clinicId: principal.clinicId,
        category: input.category,
        name: input.name,
        sku: input.sku ?? null,
        quantity: 0,
        minThreshold: input.minThreshold,
        unitCostDzd: input.unitCostDzd,
        expiryDate: input.expiryDate ?? null,
        supplierId: input.supplierId ?? null,
      })
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'inventory.item.created',
      resourceType: 'inventory_item',
      resourceId: item?.id ?? null,
      metadata: { category: input.category, minThreshold: input.minThreshold },
      ipAddress: ipAddress ?? null,
    });

    return item ? { ...item, unitCostDzd: item.unitCostDzd.toString() } : null;
  });
}

/**
 * Atomic transactional stock adjustment preventing race conditions and invalid negative stock.
 */
export async function recordStockMovement(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const input = recordStockMovementSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [updated] = await tx
      .update(inventoryItems)
      .set({
        quantity: sql`${inventoryItems.quantity} + ${input.deltaQuantity}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(inventoryItems.id, input.itemId),
          eq(inventoryItems.clinicId, principal.clinicId),
          sql`${inventoryItems.quantity} + ${input.deltaQuantity} >= 0`,
        ),
      )
      .returning();

    if (!updated) {
      throw new DomainError(
        409,
        'INSUFFICIENT_STOCK_OR_MISSING_ITEM',
        'Stock movement rejected: item not found or resulting stock would be negative.',
      );
    }

    const [movement] = await tx
      .insert(stockMovements)
      .values({
        clinicId: principal.clinicId,
        itemId: input.itemId,
        deltaQuantity: input.deltaQuantity,
        reason: input.reason,
        actorUserId: principal.userId,
      })
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'inventory.stock.moved',
      resourceType: 'inventory_item',
      resourceId: input.itemId,
      metadata: { deltaQuantity: input.deltaQuantity, newQuantity: updated.quantity },
      ipAddress: ipAddress ?? null,
    });

    return {
      movement,
      item: { ...updated, unitCostDzd: updated.unitCostDzd.toString() },
    };
  });
}

export async function listLowStockAlerts(principal: AuthenticatedClinicPrincipal) {
  return withTenant(principal.clinicId, async (tx) => {
    const items = await tx
      .select()
      .from(inventoryItems)
      .where(
        and(
          eq(inventoryItems.clinicId, principal.clinicId),
          lte(inventoryItems.quantity, inventoryItems.minThreshold),
        ),
      );
    return items.map((i) => ({ ...i, unitCostDzd: i.unitCostDzd.toString() }));
  });
}
