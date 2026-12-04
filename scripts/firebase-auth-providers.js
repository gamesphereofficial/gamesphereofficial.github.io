import {
  GithubAuthProvider,
  GoogleAuthProvider,
  OAuthProvider
} from "firebase/auth";

const providerFactories = Object.freeze({
  google: () => new GoogleAuthProvider(),
  github: () => {
    const provider = new GithubAuthProvider();
    provider.addScope("user:email");
    return provider;
  },
  yahoo: () => {
    const provider = new OAuthProvider("yahoo.com");
    provider.addScope("profile");
    provider.addScope("email");
    return provider;
  }
});

export function createFirebaseAuthProvider(name) {
  return providerFactories[name]?.() || null;
}
