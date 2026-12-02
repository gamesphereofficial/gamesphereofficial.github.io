import {
  FacebookAuthProvider,
  GithubAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  TwitterAuthProvider
} from "firebase/auth";

const providerFactories = Object.freeze({
  google: () => new GoogleAuthProvider(),
  facebook: () => {
    const provider = new FacebookAuthProvider();
    provider.addScope("email");
    return provider;
  },
  twitter: () => new TwitterAuthProvider(),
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
  },
  apple: () => {
    const provider = new OAuthProvider("apple.com");
    provider.addScope("email");
    provider.addScope("name");
    return provider;
  },
  microsoft: () => {
    const provider = new OAuthProvider("microsoft.com");
    provider.addScope("email");
    return provider;
  }
});

export function createFirebaseAuthProvider(name) {
  return providerFactories[name]?.() || null;
}
