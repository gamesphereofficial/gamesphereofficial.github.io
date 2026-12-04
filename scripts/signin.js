import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut
} from "firebase/auth";
import { createFirebaseAuthProvider } from "./firebase-auth-providers.js";
import { getGameSphereAuth } from "./firebase-app.js";

const status = document.getElementById("signin-status");
const setupNote = document.getElementById("setup-note");
const signinContent = document.getElementById("signin-content");
const accountPanel = document.getElementById("account-panel");
const accountStatus = document.getElementById("account-status");
const emailForm = document.getElementById("email-form");
const emailInput = document.getElementById("email-input");
const passwordInput = document.getElementById("password-input");
const emailSignInButton = document.getElementById("email-signin-button");
const emailCreateButton = document.getElementById("email-create-button");
const passwordResetButton = document.getElementById("password-reset-button");
const phoneForm = document.getElementById("phone-form");
const phoneInput = document.getElementById("phone-input");
const phoneSendButton = document.getElementById("phone-send-button");
const phoneCodeForm = document.getElementById("phone-code-form");
const phoneCodeInput = document.getElementById("phone-code-input");
const phoneVerifyButton = document.getElementById("phone-verify-button");
const phoneResendButton = document.getElementById("phone-resend-button");
const requestedReturn = new URLSearchParams(window.location.search).get("returnTo");
const returnTo = requestedReturn && requestedReturn.startsWith("/") &&
  !requestedReturn.startsWith("//") && !requestedReturn.includes("\\")
  ? requestedReturn
  : "/";
const providerNames = {
  google: "Google",
  github: "GitHub",
  yahoo: "Yahoo"
};

function showStatus(message, isError = false) {
  const target = accountPanel.hidden ? status : accountStatus;
  target.textContent = message;
  target.style.color = isError ? "#ffaaa8" : "";
}

function showSignedIn(user) {
  signinContent.hidden = true;
  accountPanel.hidden = false;
  document.getElementById("account-name").textContent =
    user.displayName || user.email || user.phoneNumber || "GameSphere player";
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
    case "auth/email-already-in-use":
      return "An account already uses this email. Sign in instead.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/weak-password":
      return "Choose a password with at least 6 characters.";
    case "auth/invalid-credential":
      return "That email or password is incorrect.";
    case "auth/invalid-phone-number":
    case "auth/missing-phone-number":
      return "Enter a valid phone number in international format, including its country code.";
    case "auth/invalid-verification-code":
      return "That SMS code is incorrect. Check it and try again.";
    case "auth/code-expired":
    case "auth/session-expired":
      return "That SMS code has expired. Request a new one.";
    case "auth/captcha-check-failed":
    case "auth/invalid-app-credential":
      return "Phone verification could not be completed. Try sending a new code.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a while before trying again.";
    case "auth/quota-exceeded":
      return "SMS sign-in has reached its limit. Try again later.";
    default:
      return "Firebase sign-in could not be completed. Check the provider settings and try again.";
  }
}

async function initialize() {
  const providerButtons = [...document.querySelectorAll("[data-provider]")];
  const authControls = [
    ...providerButtons,
    emailSignInButton,
    emailCreateButton,
    passwordResetButton,
    phoneSendButton,
    phoneVerifyButton,
    phoneResendButton
  ];
  let auth;
  try {
    auth = getGameSphereAuth(window.GAMESPHERE_CONFIG?.firebase);
    await setPersistence(auth, browserLocalPersistence);
  } catch (error) {
    console.error("Could not initialize Firebase Authentication:", error);
    authControls.forEach(button => { button.disabled = true; });
    setupNote.hidden = false;
    showStatus("Firebase Authentication could not be initialized.", true);
    return;
  }

  let recaptchaVerifier;
  let phoneConfirmation;

  function getRecaptchaVerifier() {
    if (!recaptchaVerifier) {
      recaptchaVerifier = new RecaptchaVerifier(auth, "phone-recaptcha", {
        size: "invisible"
      });
    }
    return recaptchaVerifier;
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

  emailForm.addEventListener("submit", async event => {
    event.preventDefault();
    emailSignInButton.disabled = true;
    showStatus("Signing in with email…");
    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        emailInput.value.trim(),
        passwordInput.value
      );
      showSignedIn(credential.user);
    } catch (error) {
      console.error("Firebase email sign-in failed:", error);
      showStatus(firebaseErrorMessage(error), true);
    } finally {
      emailSignInButton.disabled = false;
    }
  });

  emailCreateButton.addEventListener("click", async () => {
    if (!emailForm.reportValidity()) {
      return;
    }
    emailCreateButton.disabled = true;
    showStatus("Creating your account…");
    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        emailInput.value.trim(),
        passwordInput.value
      );
      showSignedIn(credential.user);
    } catch (error) {
      console.error("Firebase email account creation failed:", error);
      showStatus(firebaseErrorMessage(error), true);
    } finally {
      emailCreateButton.disabled = false;
    }
  });

  passwordResetButton.addEventListener("click", async () => {
    if (!emailInput.reportValidity()) {
      return;
    }
    passwordResetButton.disabled = true;
    showStatus("Sending password reset email…");
    try {
      await sendPasswordResetEmail(auth, emailInput.value.trim());
      showStatus("Password reset email sent. Check your inbox.");
    } catch (error) {
      console.error("Firebase password reset failed:", error);
      showStatus(firebaseErrorMessage(error), true);
    } finally {
      passwordResetButton.disabled = false;
    }
  });

  phoneForm.addEventListener("submit", async event => {
    event.preventDefault();
    const phoneNumber = phoneInput.value.replace(/[\s()-]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(phoneNumber)) {
      showStatus("Enter a phone number with country code, such as +15551234567.", true);
      phoneInput.focus();
      return;
    }

    phoneSendButton.disabled = true;
    showStatus("Sending SMS verification code…");
    try {
      phoneConfirmation = await signInWithPhoneNumber(
        auth,
        phoneNumber,
        getRecaptchaVerifier()
      );
      phoneForm.hidden = true;
      phoneCodeForm.hidden = false;
      phoneCodeInput.focus();
      showStatus("Verification code sent. Enter the code from your SMS.");
    } catch (error) {
      console.error("Firebase phone verification request failed:", error);
      recaptchaVerifier?.clear();
      recaptchaVerifier = undefined;
      showStatus(firebaseErrorMessage(error), true);
    } finally {
      phoneSendButton.disabled = false;
    }
  });

  phoneCodeForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!phoneConfirmation) {
      showStatus("Request a new SMS verification code to continue.", true);
      return;
    }
    phoneVerifyButton.disabled = true;
    showStatus("Verifying SMS code…");
    try {
      const credential = await phoneConfirmation.confirm(phoneCodeInput.value.trim());
      showSignedIn(credential.user);
    } catch (error) {
      console.error("Firebase phone sign-in failed:", error);
      showStatus(firebaseErrorMessage(error), true);
    } finally {
      phoneVerifyButton.disabled = false;
    }
  });

  phoneResendButton.addEventListener("click", () => {
    phoneConfirmation = undefined;
    recaptchaVerifier?.clear();
    recaptchaVerifier = undefined;
    phoneCodeForm.hidden = true;
    phoneForm.hidden = false;
    phoneCodeInput.value = "";
    showStatus("Enter your phone number to request another code.");
  });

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
