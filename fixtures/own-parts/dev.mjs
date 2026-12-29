import { gwen } from "@gwenjs/vite";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  plugins: gwen(),
  // One copy of the cameras: without it a camera does nothing on the dev server. Goes away with gwen#2036.
  optimizeDeps: { include: ["@gwenjs/camera-core"] },
  server: { host: "127.0.0.1", port: Number(process.argv[2]), strictPort: true },
});
await server.listen();
server.printUrls();
