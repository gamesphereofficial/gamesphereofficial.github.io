import { browserLocalPersistence, onAuthStateChanged, setPersistence, signInWithPopup, signOut } from "firebase/auth";
import { createFirebaseAuthProvider } from "./firebase-auth-providers.js";
import { getGameSphereAuth } from "./firebase-app.js";

const status = document.getElementById("signin-status");
const setupNote = document.getElementById("setup-note");
const signinContent = document.getElementById("signin-content");
const accountPanel = document.getElementById("account-panel");
const requestedReturn = new URLSearchParams(window.location.search).get("returnTo");
const returnTo = requestedReturn && requestedReturn.startsWith("/") &&
  !requestedReturn.startsWith("//") && !requestedReturn.includes("\\")
  ? requestedReturn
  : "/";
const providerNames = {
  google: "Google",
  facebook: "Facebook",
  twitter: "X / Twitter",
  github: "GitHub",
  yahoo: "Yahoo",
  apple: "Apple",
  microsoft: "Microsoft"
};

function showStatus(message, isError = false) {
  status.textContent = message;
  status.style.color = isError ? "#ffaaa8" : "";
}

function showSignedIn(user) {
  signinContent.hidden = true;
  accountPanel.hidden = false;
  document.getElementById("account-name").textContent =
    user.displayName || user.email || "GameSphere player";
  document.getElementById("continue-link").href = returnTo;
}

function firebaseErrorMessage(error) {
  switch (error?.code) {
    case "auth/operation-not-allowed":
      return "Enable this sign-in provider in Firebase Console under Authentication → Sign-in method.";
    case "auth/unauthorized-domain":
      return "Add this website's hostname to Firebase Console → Authentication → Settings → Authorized domains.";
    case "auth/popup-blocked":
      return "The sign-in popup was blocked. Allow popups for this site and try again.";
    case "auth/popup-closed-by-user":
      return "The sign-in popup was closed before authentication finished.";
    case "auth/account-exists-with-different-credential":
      return "This email already uses another sign-in provider. Sign in with that provider first.";
    default:
      return "Firebase sign-in could not be completed. Check the provider settings and try again.";
  }
}

async function initialize() {
  const providerButtons = [...document.querySelectorAll("[data-provider]")];
  let auth;
  try {
    auth = getGameSphereAuth(window.GAMESPHERE_CONFIG?.firebase);
    await setPersistence(auth, browserLocalPersistence);
  } catch (error) {
    console.error("Could not initialize Firebase Authentication:", error);
    providerButtons.forEach(button => { button.disabled = true; });
    setupNote.hidden = false;
    showStatus("Firebase Authentication could not be initialized.", true);
    return;
  }

  onAuthStateChanged(auth, user => {
    if (user) {
      showSignedIn(user);
    } else {
      signinContent.hidden = false;
      accountPanel.hidden = true;
    }
  }, error => {
    console.error("Could not observe Firebase Authentication state:", error);
    showStatus("Could not check your Firebase sign-in session.", true);
  });

  for (const button of providerButtons) {
    const providerName = button.dataset.provider;
    button.disabled = false;
    button.addEventListener("click", async () => {
      const provider = createFirebaseAuthProvider(providerName);
      if (!provider) {
        button.disabled = true;
        return;
      }
      button.disabled = true;
      showStatus(`Connecting to ${providerNames[providerName]}…`);
      try {
        const credential = await signInWithPopup(auth, provider);
        showSignedIn(credential.user);
      } catch (error) {
        console.error(`Firebase ${providerNames[providerName]} sign-in failed:`, error);
        showStatus(firebaseErrorMessage(error), true);
      } finally {
        button.disabled = false;
      }
    });
  }

  document.getElementById("signout-button").addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await signOut(auth);
      showStatus("You have signed out.");
    } catch (error) {
      console.error("Firebase sign-out failed:", error);
      showStatus("Could not sign out. Please try again.", true);
    } finally {
      button.disabled = false;
    }
  });
}

initialize().catch(error => {
  console.error("Could not initialize Firebase sign-in:", error);
  setupNote.hidden = false;
  showStatus("Firebase Authentication could not be initialized.", true);
});
