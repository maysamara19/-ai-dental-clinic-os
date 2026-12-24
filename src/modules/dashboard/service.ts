import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { appointments, auditLogs, patients, users } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';

/**
 * Server-side Clinic Dashboard Aggregations.
 * Strictly tenant-scoped; zero invented/mock revenue metrics.
 */
export async function getClinicDashboard(principal: AuthenticatedClinicPrincipal) {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  return withTenant(principal.clinicId, async (tx) => {
    const [totalActivePatientsRow] = await tx
      .select({ totalActivePatients: sql<number>`count(*)::int` })
      .from(patients)
      .where(and(eq(patients.clinicId, principal.clinicId), eq(patients.archived, false)));

    const [newPatientsLast30DaysRow] = await tx
      .select({ newPatientsLast30Days: sql<number>`count(*)::int` })
      .from(patients)
      .where(
        and(
          eq(patients.clinicId, principal.clinicId),
          eq(patients.archived, false),
          gte(patients.createdAt, thirtyDaysAgo),
        ),
      );

    const [todayAppointmentsRow] = await tx
      .select({ todayAppointments: sql<number>`count(*)::int` })
      .from(appointments)
      .where(
        and(
          eq(appointments.clinicId, principal.clinicId),
          sql`lower(${appointments.slotRange}) >= (date_trunc('day', now() AT TIME ZONE 'Africa/Algiers') AT TIME ZONE 'Africa/Algiers')`,
          sql`lower(${appointments.slotRange}) < ((date_trunc('day', now() AT TIME ZONE 'Africa/Algiers') + interval '1 day') AT TIME ZONE 'Africa/Algiers')`,
        ),
      );

    const [upcomingAppointmentsRow] = await tx
      .select({ upcomingAppointments: sql<number>`count(*)::int` })
      .from(appointments)
      .where(
        and(
          eq(appointments.clinicId, principal.clinicId),
          sql`lower(${appointments.slotRange}) >= now()`,
          sql`${appointments.status} IN ('pending_approval', 'scheduled', 'confirmed')`,
        ),
      );

    const [canceledAppointmentsRow] = await tx
      .select({ canceledAppointments: sql<number>`count(*)::int` })
      .from(appointments)
      .where(and(eq(appointments.clinicId, principal.clinicId), eq(appointments.status, 'canceled')));

    const [completedAppointmentsRow] = await tx
      .select({ completedAppointments: sql<number>`count(*)::int` })
      .from(appointments)
      .where(and(eq(appointments.clinicId, principal.clinicId), eq(appointments.status, 'completed')));

    const [activeTeamMembersRow] = await tx
      .select({ activeTeamMembers: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.clinicId, principal.clinicId), eq(users.isActive, true)));

    const recentActivity = await tx
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        resourceType: auditLogs.resourceType,
        resourceId: auditLogs.resourceId,
        occurredAt: auditLogs.occurredAt,
      })
      .from(auditLogs)
      .where(eq(auditLogs.clinicId, principal.clinicId))
      .orderBy(desc(auditLogs.occurredAt))
      .limit(10);

    return {
      generatedAt: now.toISOString(),
      timezone: 'Africa/Algiers',
      metrics: {
        totalActivePatients: totalActivePatientsRow?.totalActivePatients ?? 0,
        newPatientsLast30Days: newPatientsLast30DaysRow?.newPatientsLast30Days ?? 0,
        todayAppointments: todayAppointmentsRow?.todayAppointments ?? 0,
        upcomingAppointments: upcomingAppointmentsRow?.upcomingAppointments ?? 0,
        canceledAppointments: canceledAppointmentsRow?.canceledAppointments ?? 0,
        completedAppointments: completedAppointmentsRow?.completedAppointments ?? 0,
        activeTeamMembers: activeTeamMembersRow?.activeTeamMembers ?? 0,
      },
      recentActivity,
    };
  });
}
