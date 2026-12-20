import Fastify from "fastify";
import fastifyFormBody from "@fastify/formbody";
import fastifyWs from "@fastify/websocket";
import { config } from "../config.ts";
import { registerOutro } from "./outro.ts";
import { relayRoutes } from "./relay.ts";
import { registerTwiml } from "./twiml.ts";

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
