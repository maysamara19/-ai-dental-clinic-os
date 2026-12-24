# Stage 3D — Known Issues
1. Live DB session loading is not yet wired into `(clinic)/layout.tsx` or `(platform)/layout.tsx` — both intentionally fail closed until Stage 3E.
2. Auth HTML forms currently submit plain POST without client-side `x-csrf-token` header injection; interactive client submission wrapper with CSRF header fetch is scheduled for Stage 3E wiring.
3. Full responsive/visual QA on real mobile/tablet viewports and `next build` must be executed in GitHub Codespaces.
