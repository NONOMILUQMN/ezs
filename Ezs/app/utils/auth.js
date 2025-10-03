// app/utils/auth.js
// Works on web (localStorage) and native (AsyncStorage).
// Exports: setUserSession, getUserSession, clearUserSession

const isWeb = typeof window !== "undefined" && typeof window.localStorage !== "undefined";

let AsyncStorage = null;
if (!isWeb) {
  try {
    // require here so web bundlers won't try to resolve native-only package
    // On native you must have @react-native-async-storage/async-storage installed.
    // Install with: expo install @react-native-async-storage/async-storage
    AsyncStorage = require("@react-native-async-storage/async-storage").default;
  } catch (err) {
    // If AsyncStorage isn't installed, we'll warn but keep app from crashing.
    console.warn("AsyncStorage not available. Install @react-native-async-storage/async-storage for native platforms.");
  }
}

const STORAGE_KEY = "ezsession";

export async function setUserSession(session) {
  // session: any JSON-serializable object, e.g. { userId, username, role }
  try {
    const raw = JSON.stringify(session || null);
    if (isWeb) {
      window.localStorage.setItem(STORAGE_KEY, raw);
      return true;
    } else {
      if (!AsyncStorage) throw new Error("AsyncStorage not available");
      await AsyncStorage.setItem(STORAGE_KEY, raw);
      return true;
    }
  } catch (err) {
    console.warn("setUserSession error:", err);
    return false;
  }
}

export async function getUserSession() {
  try {
    if (isWeb) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } else {
      if (!AsyncStorage) {
        console.warn("getUserSession: AsyncStorage not available");
        return null;
      }
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    }
  } catch (err) {
    console.warn("getUserSession error:", err);
    return null;
  }
}

export async function clearUserSession() {
  try {
    if (isWeb) {
      window.localStorage.removeItem(STORAGE_KEY);
      return true;
    } else {
      if (!AsyncStorage) {
        console.warn("clearUserSession: AsyncStorage not available");
        return false;
      }
      await AsyncStorage.removeItem(STORAGE_KEY);
      return true;
    }
  } catch (err) {
    console.warn("clearUserSession error:", err);
    return false;
  }
}
