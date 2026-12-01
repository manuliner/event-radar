# Deep modules

Packages live under `src/packages/<name>/`.

- **Entry points**: root files (`index.ts`, …). Import these from app code and other packages.
- **`lib/`**: private implementation.
- **`tests/`**: co-located tests and fixtures. Import only through entry points.

Do not deep-import `lib/` or `tests/` from outside a package. Prefer several small entry points over one giant barrel.

```bash
npm run test
npm run lint:boundaries
```
