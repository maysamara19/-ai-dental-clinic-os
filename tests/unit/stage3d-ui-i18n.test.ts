import { describe, expect, it } from 'vitest';
import { getDirection, LOCALES } from '@/i18n/config';
import { getMessages, isAppLocale, resolveLocale, t } from '@/i18n/request';
import { CLINIC_NAV_GROUPS, filterNavByPermissions, filterPlatformNav, PLATFORM_NAV_GROUPS } from '@/lib/navigation';
import { CLINIC_ROUTES, PLATFORM_ROUTES, PUBLIC_ROUTES } from '@/lib/routes';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

describe('Stage 3D — Internationalization & RTL/LTR', () => {
  it('supports ar (RTL), fr (LTR), and en (LTR) locales accurately', () => {
    expect(LOCALES).toEqual(['ar', 'fr', 'en']);
    expect(getDirection('ar')).toBe('rtl');
    expect(getDirection('fr')).toBe('ltr');
    expect(getDirection('en')).toBe('ltr');
    expect(isAppLocale('ar')).toBe(true);
    expect(isAppLocale('de')).toBe(false);
    expect(resolveLocale('invalid')).toBe('fr');
  });

  it('maintains 100% translation key parity across ar, fr, and en', () => {
    const arKeys = flattenKeys(getMessages('ar') as unknown as Record<string, unknown>);
    const frKeys = flattenKeys(getMessages('fr') as unknown as Record<string, unknown>);
    const enKeys = flattenKeys(getMessages('en') as unknown as Record<string, unknown>);
    expect(arKeys).toEqual(enKeys);
    expect(frKeys).toEqual(enKeys);
    expect(arKeys.length).toBeGreaterThan(50);
  });

  it('resolves dotted keys and falls back to key name when missing', () => {
    const ar = getMessages('ar');
    expect(t(ar, 'dashboard.title')).toBe('لوحة التحكم');
    expect(t(ar, 'missing.key')).toBe('missing.key');
  });
});

describe('Stage 3D — Routes & Permission-Aware Navigation', () => {
  it('defines normalized absolute route paths across public, clinic, and platform groups', () => {
    const all = [...Object.values(PUBLIC_ROUTES), ...Object.values(CLINIC_ROUTES), ...Object.values(PLATFORM_ROUTES)];
    for (const path of all) {
      expect(path.startsWith('/')).toBe(true);
    }
    expect(new Set(all).size).toBe(all.length);
  });

  it('hides restricted clinic navigation items when permissions are missing (deny by default)', () => {
    const empty = filterNavByPermissions(CLINIC_NAV_GROUPS, new Set());
    const ids = empty.flatMap((g) => g.items.map((i) => i.id));
    expect(ids).toContain('dashboard');
    expect(ids).not.toContain('clinical-records');
    expect(ids).not.toContain('invoices');
    expect(ids).not.toContain('team');
  });

  it('strictly blocks platform navigation for clinic_user and anonymous principals', () => {
    expect(filterPlatformNav('anonymous')).toEqual([]);
    expect(filterPlatformNav('clinic_user')).toEqual([]);
    expect(filterPlatformNav('platform_admin').length).toBe(PLATFORM_NAV_GROUPS.length);
  });
});
