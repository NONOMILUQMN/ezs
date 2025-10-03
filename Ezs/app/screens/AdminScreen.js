// app/screens/AdminScreen.js
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Button,
  Alert,
  FlatList,
  Platform,
  TouchableOpacity,
  TextInput,
  StyleSheet,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { getUserSession } from "../utils/auth";

const BASE = "https://api.projectpal.online/api";

function gbToBytes(gb) {
  return Math.floor(Number(gb) * 1024 * 1024 * 1024);
}
function mbToBytes(mb) {
  return Math.floor(Number(mb) * 1024 * 1024);
}

export default function AdminScreen() {
  // Upload state (your working upload UI)
  const [selected, setSelected] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState([]);

  // Pending users & approve UI
  const [pending, setPending] = useState([]);
  const [loadingPending, setLoadingPending] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [storageInput, setStorageInput] = useState("1"); // default value (GB)
  const [storageUnit, setStorageUnit] = useState("GB"); // GB or MB
  const [processingAll, setProcessingAll] = useState(false);

  const [session, setSession] = useState(null);

  useEffect(() => {
    (async () => {
      const s = await getUserSession();
      setSession(s);
      await fetchPending();
    })();
  }, []);

  // -------------------------
  // Pending users management
  // -------------------------
  const fetchPending = async () => {
    try {
      setLoadingPending(true);
      console.log("[Admin] fetching pending users");
      const res = await fetch(`${BASE}/admin/pending-users`);
      const data = await res.json().catch(() => []);
      console.log("[Admin] pending-users:", res.status, data);
      setPending(data || []);
    } catch (err) {
      console.error("[Admin] fetchPending error", err);
      Alert.alert("Error", "Could not fetch pending users");
    } finally {
      setLoadingPending(false);
    }
  };

  const approveSingle = async (userId, bytes) => {
    try {
      console.log("[Admin] approving user", userId, "bytes:", bytes);
      const res = await fetch(`${BASE}/admin/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, storageLimit: bytes }),
      });
      const data = await res.json().catch(() => null);
      console.log("[Admin] approve res", res.status, data);
      if (!res.ok) {
        const msg = (data && (data.error || data.message)) || `HTTP ${res.status}`;
        throw new Error(msg);
      }
      return { ok: true, userId };
    } catch (err) {
      console.error("[Admin] approveSingle error", err);
      return { ok: false, userId, error: err.message || String(err) };
    }
  };

  const doApprove = async (userId) => {
    // Convert storageInput + unit to bytes
    const raw = storageInput.trim();
    if (!raw || isNaN(Number(raw))) {
      Alert.alert("Invalid", "Enter a numeric storage amount.");
      return;
    }
    const bytes = storageUnit === "GB" ? gbToBytes(raw) : mbToBytes(raw);

    try {
      setLoadingPending(true);
      const result = await approveSingle(userId, bytes);
      if (!result.ok) {
        Alert.alert("Approve failed", `User ${userId}: ${result.error}`);
      } else {
        Alert.alert("Approved", `User ${userId} approved with ${raw} ${storageUnit}`);
      }
      await fetchPending();
      setEditingId(null);
    } catch (err) {
      console.error("[Admin] doApprove error", err);
      Alert.alert("Error", "Approve failed");
    } finally {
      setLoadingPending(false);
    }
  };

  const doDelete = async (userId) => {
    Alert.alert("Confirm delete", `Delete user ${userId}? This is permanent.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            setLoadingPending(true);
            console.log("[Admin] deleting user", userId);
            const res = await fetch(`${BASE}/admin/user/${userId}`, { method: "DELETE" });
            const data = await res.json().catch(() => null);
            console.log("[Admin] delete res", res.status, data);
            if (!res.ok) {
              const msg = (data && (data.error || data.message)) || `HTTP ${res.status}`;
              Alert.alert("Delete failed", msg);
            } else {
              Alert.alert("Deleted", `User ${userId} removed`);
              await fetchPending();
            }
          } catch (err) {
            console.error("[Admin] delete error", err);
            Alert.alert("Error", "Delete failed");
          } finally {
            setLoadingPending(false);
          }
        },
      },
    ]);
  };

  // Approve ALL pending users with chosen storage (sequentially)
  const approveAll = async () => {
    if (!pending.length) {
      Alert.alert("No pending", "There are no pending users to approve.");
      return;
    }
    const raw = storageInput.trim();
    if (!raw || isNaN(Number(raw))) {
      Alert.alert("Invalid", "Enter a numeric storage amount.");
      return;
    }
    const bytes = storageUnit === "GB" ? gbToBytes(raw) : mbToBytes(raw);

    Alert.alert(
      "Approve all",
      `Approve ${pending.length} users with ${raw} ${storageUnit}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Approve all",
          onPress: async () => {
            setProcessingAll(true);
            const results = [];
            for (const u of pending) {
              /* eslint no-await-in-loop: "off" */
              const r = await approveSingle(u.id, bytes);
              results.push(r);
            }
            setProcessingAll(false);

            const failed = results.filter((r) => !r.ok);
            if (failed.length) {
              Alert.alert("Partial success", `${results.length - failed.length} succeeded, ${failed.length} failed.`);
              console.warn("approveAll failures:", failed);
            } else {
              Alert.alert("All approved", `${results.length} users approved.`);
            }
            await fetchPending();
          },
        },
      ]
    );
  };

  // Quick storage presets (1GB, 5GB, 10GB)
  const setPresetGB = (gb) => {
    setStorageUnit("GB");
    setStorageInput(String(gb));
  };

  // -------------------------
  // Upload UI (keeps your working upload code)
  // -------------------------
  const pickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });
      console.log("[pickFile] raw result:", result);

      if (result.canceled) return;

      const asset = (result.assets && result.assets[0]) || null;
      let webFile = null;
      if (result.output && result.output.length) {
        webFile = result.output[0]; // browser File
      } else if (asset && asset.file) {
        webFile = asset.file;
      }

      const normalized = {
        name: asset?.name || (webFile && webFile.name) || result.name || "file",
        size: asset?.size || (webFile && webFile.size) || result.size || 0,
        mimeType: asset?.mimeType || (webFile && webFile.type) || "application/octet-stream",
        uri: asset?.uri || result.uri || null,
        webFile,
      };

      console.log("[pickFile] normalized:", normalized);
      setSelected(normalized);

      if (Platform.OS === "web") {
        setTimeout(() => uploadFile(normalized), 50);
      }
    } catch (err) {
      console.error("[pickFile] error:", err);
      Alert.alert("Pick error", err.message || "Could not pick file");
    }
  };

  const uploadFile = async (forcedSelected = null) => {
    const sel = forcedSelected || selected;
    if (!sel) {
      Alert.alert("No file", "Please pick a file first");
      return;
    }

    setUploading(true);
    try {
      const sessionLocal = await getUserSession();
      const userId = sessionLocal?.userId || 1;
      console.log("[uploadFile] session:", sessionLocal);

      const formData = new FormData();

      if (sel.webFile && Platform.OS === "web") {
        formData.append("file", sel.webFile, sel.name);
      } else if (sel.uri && Platform.OS !== "web") {
        formData.append("file", { uri: sel.uri, name: sel.name, type: sel.mimeType || "application/octet-stream" });
      } else if (sel.uri && Platform.OS === "web") {
        const r = await fetch(sel.uri);
        const blob = await r.blob();
        const fileFromBlob = blob instanceof File ? blob : new File([blob], sel.name, { type: sel.mimeType });
        formData.append("file", fileFromBlob, sel.name);
      } else {
        Alert.alert("Upload error", "Cannot read selected file on this platform");
        setUploading(false);
        return;
      }

      formData.append("userId", String(userId));

      if (Platform.OS === "web" && formData.entries) {
        console.log("[uploadFile] formData entries:");
        for (const p of formData.entries()) console.log("  ", p[0], p[1]);
      }

      console.log("[uploadFile] POST ->", `${BASE}/files/upload`);
      const resp = await fetch(`${BASE}/files/upload`, { method: "POST", body: formData });

      const text = await resp.text().catch(() => null);
      let data = text;
      try {
        data = text ? JSON.parse(text) : null;
      } catch (e) {}

      console.log("[uploadFile] response:", resp.status, data);

      if (!resp.ok) {
        const msg = (data && (data.error || data.message)) || `HTTP ${resp.status}`;
        Alert.alert("Upload failed", String(msg));
      } else {
        Alert.alert("Uploaded", sel.name);
        setUploaded((prev) => [{ name: sel.name, size: sel.size }, ...prev]);
        setSelected(null);
      }
    } catch (err) {
      console.error("[uploadFile] error:", err);
      Alert.alert("Upload error", err.message || "Network error");
    } finally {
      setUploading(false);
    }
  };

  // -------------------------
  // Render
  // -------------------------
  const renderPending = ({ item }) => {
    const isEditing = editingId === item.id;
    return (
      <View style={styles.pendingRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.pendingText}>
            {item.username} — {item.email}
          </Text>
        </View>

        {isEditing ? (
          <>
            <TextInput
              value={storageInput}
              onChangeText={setStorageInput}
              keyboardType="numeric"
              placeholder="GB"
              style={styles.storageInput}
            />
            <TouchableOpacity style={styles.confirmBtn} onPress={() => doApprove(item.id)}>
              <Text style={styles.confirmText}>Confirm</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => {
                setEditingId(null);
                setStorageInput("1");
              }}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity
              style={styles.approveBtn}
              onPress={() => {
                setEditingId(item.id);
                setStorageInput("1");
                setStorageUnit("GB");
              }}
            >
              <Text style={styles.approveText}>Approve</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.deleteBtn} onPress={() => doDelete(item.id)}>
              <Text style={styles.deleteText}>Delete</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, padding: 18 }}>
      <Text style={{ fontSize: 20, fontWeight: "bold", marginBottom: 8 }}>Admin Panel</Text>

      {/* --- Upload section (keeps your working UI) --- */}
      <View style={{ marginBottom: 18 }}>
        <Text style={{ fontWeight: "600", marginBottom: 8 }}>Upload to /uploads (as admin)</Text>
        <Button title="Pick File" onPress={pickFile} />
        {selected && (
          <View style={{ marginVertical: 10 }}>
            <Text>
              Selected: {selected.name} ({selected.size} bytes)
            </Text>
            <Text>Type: {selected.mimeType}</Text>
          </View>
        )}
        {Platform.OS !== "web" && (
          <Button title={uploading ? "Uploading..." : "Upload File"} onPress={() => uploadFile()} disabled={!selected || uploading} />
        )}
      </View>

      {/* --- Pending users controls --- */}
      <View style={{ marginBottom: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: "600" }}>Pending users: {pending.length}</Text>

        <View style={{ flexDirection: "row", marginTop: 8, alignItems: "center" }}>
          <Text style={{ marginRight: 8 }}>Storage:</Text>
          <TextInput
            value={storageInput}
            onChangeText={setStorageInput}
            keyboardType="numeric"
            style={[styles.storageInput, { marginRight: 8 }]}
          />
          <TouchableOpacity
            style={[styles.unitBtn, storageUnit === "GB" ? styles.unitBtnActive : null]}
            onPress={() => setStorageUnit("GB")}
          >
            <Text style={styles.unitText}>GB</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.unitBtn, storageUnit === "MB" ? styles.unitBtnActive : null, { marginLeft: 6 }]}
            onPress={() => setStorageUnit("MB")}
          >
            <Text style={styles.unitText}>MB</Text>
          </TouchableOpacity>

          {/* quick presets */}
          <TouchableOpacity style={styles.presetBtn} onPress={() => setPresetGB(1)}>
            <Text style={styles.presetText}>1GB</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.presetBtn} onPress={() => setPresetGB(5)}>
            <Text style={styles.presetText}>5GB</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.presetBtn} onPress={() => setPresetGB(10)}>
            <Text style={styles.presetText}>10GB</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.approveAllBtn} onPress={approveAll} disabled={processingAll}>
            <Text style={styles.approveAllText}>{processingAll ? "Processing..." : "Approve all"}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={pending}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderPending}
        ListEmptyComponent={<Text style={{ marginTop: 12 }}>No pending users</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  pendingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: "#eee",
  },
  pendingText: { fontSize: 16 },
  approveBtn: {
    backgroundColor: "#1e90ff",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginLeft: 8,
  },
  approveText: { color: "#fff" },
  deleteBtn: { marginLeft: 8, paddingHorizontal: 10, paddingVertical: 6 },
  deleteText: { color: "red" },
  storageInput: {
    width: 80,
    borderWidth: 1,
    borderColor: "#ddd",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
  },
  cancelBtn: {
    marginLeft: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#ccc",
  },
  cancelText: { color: "#333" },
  confirmBtn: {
    marginLeft: 8,
    backgroundColor: "#2ecc71",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  confirmText: { color: "#fff" },
  unitBtn: {
    borderWidth: 1,
    borderColor: "#ccc",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
  },
  unitBtnActive: { backgroundColor: "#1e90ff", borderColor: "#1e90ff" },
  unitText: { color: "#000" },
  presetBtn: { marginLeft: 8, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: "#ddd" },
  presetText: { color: "#333" },
  approveAllBtn: {
    marginLeft: 12,
    backgroundColor: "#f39c12",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  approveAllText: { color: "#fff" },
});
