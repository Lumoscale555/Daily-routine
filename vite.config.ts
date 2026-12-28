import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** Runs api/index.ts inside `npm run dev`, so one command starts everything. */
const localApi = (): Plugin => ({
  name: "local-api",
  configureServer(server) {
    // Settings come from .env. The Gemini key is never taken from the computer's own variables.
    delete process.env.GEMINI_API_KEY;
    const file = existsSync(".env") ? parseEnv(readFileSync(".env", "utf8")) : {};
    for (const [k, v] of Object.entries(file)) if (v) process.env[k] = v;
    process.env.LOCAL_DEV = "1";
    server.middlewares.use("/api", async (req, res) => {
      try {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const api = await server.ssrLoadModule("/api/index.ts");
        const handler = api[req.method!];
        if (!handler) return void res.writeHead(405).end();
        const out: Response = await handler(
          new Request("http://localhost" + req.originalUrl, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          }),
        );
        res.writeHead(out.status, Object.fromEntries(out.headers));
        res.end(Buffer.from(await out.arrayBuffer()));
      } catch (e) {
        console.error(e);
        if (!res.headersSent) res.writeHead(500);
        res.end('{"error":"Something went wrong on the server."}');
      }
    });
  },
});

export default defineConfig({
  plugins: [react(), localApi()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src/focus", import.meta.url)) } },
  build: { target: "es2022" },
  // strictPort: two copies must never open the local database at once.
  server: { port: 3000, strictPort: true, watch: { ignored: ["**/.data/**"] } },
});
