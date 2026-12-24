# Stage 3D — Authentication Integration Boundary
- Public auth forms post to Stage 3C API routes (`/api/auth/*`).
- No fake login accepting arbitrary credentials exists.
- Clinic layout defaults to empty permissions (deny-by-default) and Platform layout fails closed (`unauthorized`) until Stage 3E wires live DB session lookup.
