# Stage 3D — Frontend Architecture
- Next.js 15 App Router with Server Components by default; Client Components isolated to interactive UI (`AppShell`, `ThemeProvider`, `LanguageSwitcher`, `overlays.tsx`).
- Clean separation: `src/lib/routes.ts`, `src/lib/navigation.ts`, `src/lib/theme.ts`, `src/components/ui/*`, `src/components/shell/*`, `src/app/[locale]/*`.
- Modular monolith preserved with zero extra frontend dependencies added.
