import { config } from "./config.ts";
import { getStories } from "./case/library.ts";
import { buildApp } from "./server/app.ts";

const app = buildApp();
await app.listen({ port: config.port, host: "0.0.0.0" });
console.log(
  "Cold Case is listening on port " +
    config.port +
    ", Twilio connects to wss://" +
    config.publicHost +
    "/ws",
);
console.log(
  "Stories in rotation:",
  getStories()
    .map(function (story) {
      return story.id;
    })
    .join(", "),
);
