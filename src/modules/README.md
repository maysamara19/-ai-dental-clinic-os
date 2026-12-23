# Domain Modules (`src/modules`)

Modular monolith boundary rules:
1. Every future feature lives in its own domain folder (`auth`, `tenants`, `patients`, `appointments`, `billing`, `clinical`, `inventory`, `knowledge-base`, `ai-safety`, `messaging`, `automation`, `reporting`, `audit`, `storage`).
2. Modules never bypass RLS or query another module's internal tables directly — always use exported service functions and `withTenant()`.
3. `ai-safety/` strips all PII and health information before any future LLM call.
4. `messaging/` exposes a `MessageChannelAdapter` interface so simulated channels, official Meta APIs, and future Voice AI share the same clinic brain.

Business modules are intentionally deferred until Phase 1 foundation is verified.
