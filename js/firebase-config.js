// Firebase configuration for Star Health Insurance Advisor
// Project: star-health-advisor (Firebase Console)
const FIREBASE_APP_CDN = "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

export const firebaseConfig = {
  apiKey: "AIzaSyD9LgVSi8fNj9fMvQ2DvgaqwR8VnI5p-sA",
  authDomain: "star-health-advisor.firebaseapp.com",
  projectId: "star-health-advisor",
  storageBucket: "star-health-advisor.firebasestorage.app",
  messagingSenderId: "285958578372",
  appId: "1:285958578372:web:27a82b28a135d2115b2991",
  measurementId: "G-JW3QMNWZNZ"
};

let app = null;
try {
  const { initializeApp, getApps, getApp } = await import(FIREBASE_APP_CDN);
  app = getApps().length ? getApp() : initializeApp(firebaseConfig);
} catch (error) {
  console.warn("Firebase App initialization deferred:", error);
}

export { app };
