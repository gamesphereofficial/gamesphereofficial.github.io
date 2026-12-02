import assert from "node:assert/strict";
import test from "node:test";
import { createFirebaseAuthProvider } from "./firebase-auth-providers.js";

test("creates Firebase OAuth providers for the supported web sign-in methods", () => {
  const providers = {
    google: "google.com",
    facebook: "facebook.com",
    twitter: "twitter.com",
    github: "github.com",
    yahoo: "yahoo.com",
    apple: "apple.com",
    microsoft: "microsoft.com"
  };

  for (const [name, providerId] of Object.entries(providers)) {
    assert.equal(createFirebaseAuthProvider(name).providerId, providerId);
  }
});

test("does not pretend native Game Center or Play Games sign-in works on the web", () => {
  assert.equal(createFirebaseAuthProvider("gamecenter"), null);
  assert.equal(createFirebaseAuthProvider("playgames"), null);
});
