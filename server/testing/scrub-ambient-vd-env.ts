// Side-effect import that scrubs ambient VietDuo env before a module snapshots it (scripts/mcp-server.ts reads
// VIETDUO_URL / VIETDUO_PORT at evaluation). Import order is the contract: keep it above the module under test.
import { isAmbientOmbKey } from "./vd-env.ts";

for (const key of Object.keys(process.env)) {
  if (isAmbientOmbKey(key)) delete process.env[key];
}
