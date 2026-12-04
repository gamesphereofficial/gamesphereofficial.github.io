import assert from "node:assert/strict";
import test from "node:test";
import { createFirebaseAuthProvider } from "./firebase-auth-providers.js";

test("creates Firebase OAuth providers for the supported web sign-in methods", () => {
  const providers = {
    google: "google.com",
    github: "github.com",
    yahoo: "yahoo.com"
  };

  for (const [name, providerId] of Object.entries(providers)) {
    assert.equal(createFirebaseAuthProvider(name).providerId, providerId);
  }
});

test("does not expose providers outside the requested sign-in set", () => {
  for (const name of ["facebook", "twitter", "apple", "microsoft", "gamecenter", "playgames"]) {
    assert.equal(createFirebaseAuthProvider(name), null);
  }
});
