import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { clinicSettings, clinics } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { DomainError } from '@/lib/errors';
import { recordAuditEvent } from '@/modules/audit/logger';
import { requireClinicAdminRole } from '@/modules/auth/clinic-access';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';

const dayHoursSchema = z.object({
  open: z.string().regex(/^\d{2}:\d{2}$/),
  close: z.string().regex(/^\d{2}:\d{2}$/),
  closed: z.boolean().optional(),
});

export const updateClinicProfileSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  defaultLocale: z.enum(['ar', 'fr', 'en']).optional(),
  logoStorageKey: z.string().trim().max(255).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  wilaya: z.string().trim().max(120).nullable().optional(),
  commune: z.string().trim().max(120).nullable().optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  email: z.string().trim().email().max(255).nullable().optional(),
  timezone: z.string().trim().min(3).max(64).optional(),
  businessInfo: z.record(z.string(), z.unknown()).optional(),
  openingHours: z.record(z.string(), dayHoursSchema).optional(),
});

export type UpdateClinicProfileInput = z.infer<typeof updateClinicProfileSchema>;

export async function getClinicProfile(principal: AuthenticatedClinicPrincipal) {
  return withTenant(principal.clinicId, async (tx) => {
    const [clinic] = await tx
      .select({
        id: clinics.id,
        name: clinics.name,
        slug: clinics.slug,
        defaultLocale: clinics.defaultLocale,
        planTier: clinics.planTier,
        isActive: clinics.isActive,
        createdAt: clinics.createdAt,
        updatedAt: clinics.updatedAt,
      })
      .from(clinics)
      .where(eq(clinics.id, principal.clinicId))
      .limit(1);

    if (!clinic) {
      throw new DomainError(404, 'CLINIC_NOT_FOUND', 'Clinic profile not found.');
    }

    const [settings] = await tx
      .select()
      .from(clinicSettings)
      .where(eq(clinicSettings.clinicId, principal.clinicId))
      .limit(1);

    return {
      id: clinic.id,
      name: clinic.name,
      slug: clinic.slug,
      defaultLocale: clinic.defaultLocale,
      planTier: clinic.planTier,
      isActive: clinic.isActive,
      logoStorageKey: settings?.logoStorageKey ?? null,
      address: settings?.address ?? null,
      city: settings?.city ?? null,
      wilaya: settings?.wilaya ?? null,
      commune: settings?.commune ?? null,
      phone: settings?.phone ?? null,
      email: settings?.email ?? null,
      timezone: settings?.timezone ?? 'Africa/Algiers',
      /** Fixed to DZD for Algeria; clinics cannot change currency. */
      currency: 'DZD' as const,
      openingHours: settings?.openingHours ?? {},
      businessInfo: settings?.businessInfo ?? {},
      createdAt: clinic.createdAt,
      updatedAt: settings?.updatedAt ?? clinic.updatedAt,
    };
  });
}

export async function updateClinicProfile(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  requireClinicAdminRole(principal);
  const input = updateClinicProfileSchema.parse(rawInput);
  const now = new Date();

  return withTenant(principal.clinicId, async (tx) => {
    if (input.name !== undefined || input.defaultLocale !== undefined) {
      await tx
        .update(clinics)
        .set({
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.defaultLocale !== undefined ? { defaultLocale: input.defaultLocale } : {}),
          updatedAt: now,
        })
        .where(eq(clinics.id, principal.clinicId));
    }

    const settingsPatch: Record<string, unknown> = {
      currency: 'DZD',
      updatedAt: now,
    };
    if (input.logoStorageKey !== undefined) settingsPatch.logoStorageKey = input.logoStorageKey;
    if (input.address !== undefined) settingsPatch.address = input.address;
    if (input.city !== undefined) settingsPatch.city = input.city;
    if (input.wilaya !== undefined) settingsPatch.wilaya = input.wilaya;
    if (input.commune !== undefined) settingsPatch.commune = input.commune;
    if (input.phone !== undefined) settingsPatch.phone = input.phone;
    if (input.email !== undefined) settingsPatch.email = input.email;
    if (input.timezone !== undefined) settingsPatch.timezone = input.timezone;
    if (input.openingHours !== undefined) settingsPatch.openingHours = input.openingHours;
    if (input.businessInfo !== undefined) settingsPatch.businessInfo = input.businessInfo;

    const [existing] = await tx
      .select({ clinicId: clinicSettings.clinicId })
      .from(clinicSettings)
      .where(eq(clinicSettings.clinicId, principal.clinicId))
      .limit(1);

    if (existing) {
      await tx
        .update(clinicSettings)
        .set(settingsPatch)
        .where(eq(clinicSettings.clinicId, principal.clinicId));
    } else {
      await tx.insert(clinicSettings).values({
        clinicId: principal.clinicId,
        logoStorageKey: input.logoStorageKey ?? null,
        address: input.address ?? null,
        city: input.city ?? null,
        wilaya: input.wilaya ?? null,
        commune: input.commune ?? null,
        phone: input.phone ?? null,
        email: input.email ?? null,
        timezone: input.timezone ?? 'Africa/Algiers',
        currency: 'DZD',
        openingHours: input.openingHours ?? {},
        businessInfo: input.businessInfo ?? {},
        updatedAt: now,
      });
    }

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'clinic.profile.updated',
      resourceType: 'clinic',
      resourceId: principal.clinicId,
      metadata: { updatedFields: Object.keys(input) },
      ipAddress: ipAddress ?? null,
    });

    return getClinicProfile(principal);
  });
}
