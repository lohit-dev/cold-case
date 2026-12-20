import { config } from "./config.js";
import { buildApp } from "./server/app.js";

const app = buildApp();
await app.listen({ port: config.port, host: "0.0.0.0" });
console.log("Cold Case is listening on port " + config.port + ", Twilio connects to wss://" + config.publicHost + "/ws");
