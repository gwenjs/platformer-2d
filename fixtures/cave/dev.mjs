import { gwen } from "@gwenjs/vite";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  plugins: gwen(),
  server: { host: "127.0.0.1", port: Number(process.argv[2]), strictPort: true },
});
await server.listen();
server.printUrls();
