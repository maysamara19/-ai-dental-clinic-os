# Stage 3F — Inventory Management

`src/modules/inventory/service.ts` performs atomic stock updates with `quantity + delta >= 0` preventing negative stock races.
