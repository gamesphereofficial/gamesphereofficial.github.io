import { getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

export function getGameSphereAuth(config) {
  const requiredFields = ["apiKey", "authDomain", "projectId", "appId"];
  if (!config || requiredFields.some(field => typeof config[field] !== "string" || !config[field])) {
    throw new Error("Firebase web app configuration is incomplete.");
  }
  const app = getApps().find(candidate => candidate.name === "[DEFAULT]") || initializeApp(config);
  return getAuth(app);
}
