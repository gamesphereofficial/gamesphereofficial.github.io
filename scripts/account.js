import { onAuthStateChanged } from "firebase/auth";
import { getGameSphereAuth } from "./firebase-app.js";

function updateAccountLink(user) {
  const accountLink = document.getElementById("account-link");
  if (!accountLink) return;
  if (!user) {
    accountLink.textContent = "Sign in";
    accountLink.title = "";
    accountLink.setAttribute("aria-label", "Sign in to GameSphere");
    return;
  }
  const displayName = user.displayName || user.email || "GameSphere player";
  accountLink.textContent = "Account";
  accountLink.title = `Signed in as ${displayName}`;
  accountLink.setAttribute("aria-label", `GameSphere account for ${displayName}`);
}

try {
  const auth = getGameSphereAuth(window.GAMESPHERE_CONFIG?.firebase);
  onAuthStateChanged(auth, updateAccountLink, error => {
    console.error("Could not observe the Firebase account session:", error);
  });
} catch (error) {
  console.error("Could not initialize Firebase account state:", error);
}
