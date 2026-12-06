import "dotenv/config";
import http from "node:http";
import app from "./app.js";
import { createSocketServer } from "./src/realtime/socket.js";
import { connectDatabase } from "./src/config/database.js";

const port = Number(process.env.PORT || 4000);
const server = http.createServer(app);

createSocketServer(server);

connectDatabase()
  .then(() => {
    server.listen(port, () => {
      console.log(`School API operating on http://localhost:${port}`);
    });
  })
  .catch((error: unknown) => {
    console.error("Unable to connect to the school database:", error);
    process.exitCode = 1;
  });
