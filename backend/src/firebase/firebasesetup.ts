import admin from "firebase-admin";

// Initialize Firebase Admin SDK
// The service account credentials can be provided via:
// 1. FIREBASE_SERVICE_ACCOUNT (complete JSON as string)
// 2. Individual env vars: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
// 3. GOOGLE_APPLICATION_CREDENTIALS (path to JSON file)
let firebaseApp: admin.app.App;

try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    // Option 1: Service account JSON as environment variable
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount as admin.ServiceAccount),
    });
    console.log("Firebase Admin initialized with service account from env variable");
  } else if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    // Option 2: Individual environment variables (your current setup)
    const serviceAccount = {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'), // Handle escaped newlines
    };
    
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount as admin.ServiceAccount),
    });
    console.log("Firebase Admin initialized with individual env variables");
    console.log("Project ID:", serviceAccount.projectId);
  } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    // Option 3: Path to service account JSON file
    firebaseApp = admin.initializeApp({
      credential: admin.credential.applicationDefault(),
    });
    console.log("Firebase Admin initialized with application default credentials");
  } else {
    // No credentials found - throw error
    throw new Error(
      "No Firebase credentials found. Please set either:\n" +
      "1. FIREBASE_SERVICE_ACCOUNT (complete JSON), or\n" +
      "2. FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, or\n" +
      "3. GOOGLE_APPLICATION_CREDENTIALS (path to JSON file)"
    );
  }
} catch (error) {
  console.error("Failed to initialize Firebase Admin:", error);
  throw new Error("Firebase Admin initialization failed. Check your credentials.");
}

export const firestore = admin.firestore();
export { admin };
