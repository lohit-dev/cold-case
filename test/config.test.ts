import { test, expect } from "bun:test";
import { config, normalizeHost } from "../src/config.ts";

test("PUBLIC_HOST works however it was pasted", function () {
  expect(normalizeHost("abc.ngrok-free.app")).toBe("abc.ngrok-free.app");
  expect(normalizeHost("https://abc.ngrok-free.app/")).toBe(
    "abc.ngrok-free.app",
  );
  expect(normalizeHost(" HTTP://abc.example.com// ")).toBe("abc.example.com");
  expect(normalizeHost("wss://abc.example.com")).toBe("abc.example.com");
});

test("the host is cleaned when read from the environment", function () {
  process.env.PUBLIC_HOST = "https://abc.example.com/";
  expect(config.publicHost).toBe("abc.example.com");
});
