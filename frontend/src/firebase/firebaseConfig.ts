import { getApp, getApps, initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyAG1BrYczSjpp32s74tPb2Ux6RfxubrBWA",
  authDomain: "p-omsv1.firebaseapp.com",
  databaseURL: "https://p-omsv1-default-rtdb.firebaseio.com",
  projectId: "p-omsv1",
  storageBucket: "p-omsv1.firebasestorage.app",
  messagingSenderId: "143090601727",
  appId: "1:143090601727:web:7a0a69770b8c7296a706ca",
  measurementId: "G-C63YZHFC1L",
};

// const app = initializeApp(firebaseConfig);
// export const database = getDatabase(app);

let app;
if (!getApps().length) {
  console.log("🔌 Initializing Firebase app...");
  app = initializeApp(firebaseConfig);
} else {
  console.log("✅ Firebase app already initialized, using existing instance.");
  app = getApp();
}

export const database = getDatabase(app);
