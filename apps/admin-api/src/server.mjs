import { pathToFileURL } from "node:url";
import { buildAdminApp } from "./app.mjs";

export async function createAdminServer(options = {}) {
  return buildAdminApp(options);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const { app, registry } = await buildAdminApp();
  const host = process.env.MFTL_ADMIN_HOST || "127.0.0.1";
  const port = Number(process.env.MFTL_ADMIN_PORT || 8787);

  await app.listen({ port, host });
  console.log(`MFTL admin API (Fastify) listening on ${host}:${port} (addons: ${registry.order.join(", ")})`);

  async function shutdown() {
    await app.close();
    process.exit(0);
  }
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
