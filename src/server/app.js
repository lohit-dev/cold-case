import Fastify from "fastify";
import fastifyFormBody from "@fastify/formbody";
import fastifyWs from "@fastify/websocket";
import { config } from "../config.js";
import { registerOutro } from "./outro.js";
import { relayRoutes } from "./relay.js";
import { registerTwiml } from "./twiml.js";

export function buildApp() {
  const app = Fastify();
  app.register(fastifyFormBody);
  app.register(fastifyWs);

  app.get("/health", async function () {
    return { ok: true };
  });
  registerTwiml(app, config.publicHost);
  registerOutro(app);
  app.register(relayRoutes);
  return app;
}
