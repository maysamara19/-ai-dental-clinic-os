# Stage 3D — RTL / LTR Implementation
- `[locale]/layout.tsx` sets `dir="rtl"` for `ar` and `dir="ltr"` for `fr`/`en`.
- Layout uses CSS logical properties (`border-e`, `text-start`, `end-4`, `end-0`, `justify-start`, `rtl:-translate-x-5`).
- Sidebar automatically flips to the right in Arabic and left in French/English.
