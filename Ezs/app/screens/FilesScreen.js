// app/screens/FilesScreen.js
import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  Alert,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Modal,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { getUserSession } from "../utils/auth";

const BASE = "https://api.projectpal.online/api";

export default function FilesScreen({ navigation }) {
  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [session, setSession] = useState(null);

  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [currentFolderName, setCurrentFolderName] = useState(null);

  const [newFolderName, setNewFolderName] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [foldersLoading, setFoldersLoading] = useState(false);

  // search
  const [searchQuery, setSearchQuery] = useState("");

  // UI modals / menu
  const [actionItem, setActionItem] = useState(null); // { type, key, name, ... }
  const [moveModalVisible, setMoveModalVisible] = useState(false);
  const [moveTargetFile, setMoveTargetFile] = useState(null);

  useEffect(() => {
    (async () => {
      const s = await getUserSession();
      setSession(s);
      if (!s) {
        navigation.reset({ index: 0, routes: [{ name: "Login" }] });
        return;
      }
      await loadFolders(s.userId);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- Backend calls ---------- */

  const loadFolders = async (userId) => {
    try {
      setFoldersLoading(true);
      const res = await fetch(`${BASE}/folders/${encodeURIComponent(userId)}`);
      if (!res.ok) {
        console.warn("Failed to load folders:", res.status);
        setFolders([]);
        await fetchFiles(userId, currentFolderName);
        return;
      }
      const data = await res.json().catch(() => []);
      setFolders(Array.isArray(data) ? data : []);
      await fetchFiles(userId, currentFolderName);
    } catch (err) {
      console.error("loadFolders error", err);
      Alert.alert("Error", "Could not load folders");
    } finally {
      setFoldersLoading(false);
    }
  };

  const fetchFiles = async (userObjOrId = null, folderName = null) => {
    try {
      setLoading(true);
      const s = typeof userObjOrId === "object" ? userObjOrId : (await getUserSession()) || session;
      const userId = s?.userId || userObjOrId;
      if (!userId) {
        setFiles([]);
        return;
      }

      const encodedUser = encodeURIComponent(userId);
      let url = `${BASE}/files/list/${encodedUser}`;
      if (folderName) url += `?folder=${encodeURIComponent(folderName)}`;

      console.log("[Files] GET", url);
      const res = await fetch(url);
      const data = await res.json().catch(() => []);
      setFiles(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("[Files] fetchFiles error", err);
      Alert.alert("Error", "Could not fetch files");
    } finally {
      setLoading(false);
    }
  };

  /* ---------- Create / Upload ---------- */

  const createFolder = async () => {
    const name = (newFolderName || "").trim();
    if (!name) return Alert.alert("Validation", "Enter folder name");
    const s = await getUserSession();
    if (!s?.userId) return Alert.alert("Error", "Missing session");

    try {
      setFoldersLoading(true);
      const res = await fetch(`${BASE}/folders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: s.userId, folderName: name }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = (data && (data.error || data.message)) || `HTTP ${res.status}`;
        Alert.alert("Create folder failed", String(msg));
        return;
      }
      setNewFolderName("");
      await loadFolders(s.userId);
    } catch (err) {
      console.error("createFolder error", err);
      Alert.alert("Error", "Could not create folder");
    } finally {
      setFoldersLoading(false);
    }
  };

  const pickAndUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
      if (result.type === "cancel") return;
      const asset = (result.assets && result.assets[0]) || null;
      const normalized = {
        name: asset?.name || result.name || "file",
        size: asset?.size || result.size || 0,
        mimeType: asset?.mimeType || result.mimeType || "application/octet-stream",
        uri: asset?.uri || result.uri || null,
      };
      await uploadFile(normalized);
    } catch (err) {
      console.error("[Files] pickAndUpload error", err);
      Alert.alert("Pick error", err.message || "Could not pick file");
    }
  };

  const uploadFile = async (sel) => {
    if (!sel || !sel.uri) {
      Alert.alert("No file", "Please pick a file first");
      return;
    }
    setUploading(true);
    try {
      const s = await getUserSession();
      const userId = s?.userId || session?.userId;
      if (!userId) {
        Alert.alert("Error", "Missing user session");
        return;
      }

      const formData = new FormData();
      if (Platform.OS === "web") {
        const r = await fetch(sel.uri);
        const blob = await r.blob();
        const fileFromBlob = blob instanceof File ? blob : new File([blob], sel.name, { type: sel.mimeType });
        formData.append("file", fileFromBlob, sel.name);
      } else {
        formData.append("file", { uri: sel.uri, name: sel.name, type: sel.mimeType || "application/octet-stream" });
      }

      formData.append("userId", String(userId));
      if (currentFolderName) formData.append("folderName", currentFolderName);

      console.log("[Files] POST upload ->", `${BASE}/files/upload`, "folder:", currentFolderName);
      const resp = await fetch(`${BASE}/files/upload`, { method: "POST", body: formData });
      const txt = await resp.text().catch(() => null);
      console.log("[Files] upload resp", resp.status, txt);
      if (!resp.ok) {
        Alert.alert("Upload failed", txt || `HTTP ${resp.status}`);
        return;
      }

      await fetchFiles();
      await loadFolders(userId);
    } catch (err) {
      console.error("[Files] uploadFile error", err);
      Alert.alert("Upload error", err.message || "Network error");
    } finally {
      setUploading(false);
    }
  };

  /* ---------- Download ---------- */

  const downloadFile = async (filename) => {
    try {
      const s = await getUserSession();
      const userId = s?.userId || session?.userId;
      if (!userId) {
        Alert.alert("Error", "Missing user session");
        return;
      }

      let url = `${BASE}/files/download/${encodeURIComponent(userId)}/${encodeURIComponent(filename)}`;
      if (currentFolderName) url += `?folder=${encodeURIComponent(currentFolderName)}`;

      console.log("[Files] download url", url);
      if (typeof window !== "undefined") {
        window.open(url, "_blank");
        return;
      }

      const dest = FileSystem.documentDirectory + filename;
      const dl = FileSystem.createDownloadResumable(url, dest);
      const { uri } = await dl.downloadAsync();
      Alert.alert("Downloaded", `Saved to: ${uri}`);
    } catch (err) {
      console.error("[Files] downloadFile error", err);
      Alert.alert("Download failed", err.message || "Server error");
    }
  };

  /* ---------- Aggressive delete logic (hardcoded fallbacks) ---------- */

  // Try multiple endpoints for deleting a file
  const aggressiveDeleteFile = async (filename) => {
    const s = await getUserSession();
    const userId = s?.userId || session?.userId;
    if (!userId) return Alert.alert("Error", "Missing session");

    // candidates
    const candidates = [];

    // 1) with folder param (if inside folder)
    if (currentFolderName) {
      candidates.push(`${BASE}/files/${encodeURIComponent(userId)}/${encodeURIComponent(filename)}?folder=${encodeURIComponent(currentFolderName)}`);
    }
    // 2) root path
    candidates.push(`${BASE}/files/${encodeURIComponent(userId)}/${encodeURIComponent(filename)}`);
    // 3) try folder-delete endpoint as fallback (some setups remove files via folder endpoint)
    candidates.push(`${BASE}/folders/${encodeURIComponent(userId)}/${encodeURIComponent(filename)}`);

    // try each
    for (const url of candidates) {
      try {
        console.log("[Files] DELETE try:", url);
        const res = await fetch(url, { method: "DELETE" });
        const txt = await res.text().catch(() => null);
        console.log("[Files] DELETE resp:", res.status, txt);
        if (res.ok) {
          // success
          await fetchFiles();
          await loadFolders(userId);
          return { ok: true, url, status: res.status, text: txt };
        } else {
          // if 404 continue to next, otherwise surface error
          if (res.status === 404) {
            // continue trying
            continue;
          } else {
            // other error - return with details
            return { ok: false, url, status: res.status, text: txt };
          }
        }
      } catch (err) {
        console.warn("[Files] DELETE attempt error for", url, err);
        // continue to next
      }
    }

    // if we got here, nothing succeeded
    return { ok: false, url: null, status: 404, text: "Not found on any attempted endpoints" };
  };

  // Try multiple endpoints for deleting a folder
  const aggressiveDeleteFolder = async (folderName) => {
    const s = await getUserSession();
    const userId = s?.userId || session?.userId;
    if (!userId) return { ok: false, message: "Missing session" };

    const candidates = [
      `${BASE}/folders/${encodeURIComponent(userId)}/${encodeURIComponent(folderName)}`,
      // fallback to treating as file (rare) - try files endpoint
      `${BASE}/files/${encodeURIComponent(userId)}/${encodeURIComponent(folderName)}`,
    ];

    for (const url of candidates) {
      try {
        console.log("[Folder] DELETE try:", url);
        const res = await fetch(url, { method: "DELETE" });
        const txt = await res.text().catch(() => null);
        console.log("[Folder] DELETE resp:", res.status, txt);
        if (res.ok) {
          await loadFolders(userId);
          await fetchFiles();
          return { ok: true, url, status: res.status, text: txt };
        } else {
          if (res.status === 404) continue;
          return { ok: false, url, status: res.status, text: txt };
        }
      } catch (err) {
        console.warn("[Folder] DELETE attempt error for", url, err);
      }
    }

    return { ok: false, url: null, status: 404, text: "Not found" };
  };

  // confirm + delete wrappers (single confirm)
  const confirmAndDeleteFile = (filename) => {
    Alert.alert(
      "Delete file",
      `Delete "${filename}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const r = await aggressiveDeleteFile(filename);
            console.log("[Files] aggressiveDeleteFile result:", r);
            if (r.ok) {
              Alert.alert("Deleted");
            } else {
              const msg = r.text || `Status ${r.status}`;
              Alert.alert("Delete failed", msg);
            }
          },
        },
      ],
      { cancelable: true }
    );
  };

  const confirmAndDeleteFolder = (folderName) => {
    Alert.alert(
      "Delete folder",
      `Delete folder "${folderName}" and its contents?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const r = await aggressiveDeleteFolder(folderName);
            console.log("[Folder] aggressiveDeleteFolder result:", r);
            if (r.ok) {
              Alert.alert("Folder deleted");
            } else {
              const msg = r.text || r.message || `Status ${r.status}`;
              Alert.alert("Delete failed", msg);
            }
          },
        },
      ],
      { cancelable: true }
    );
  };

  /* ---------- Move ---------- */
  const doMoveFile = async (filename, destFolderName) => {
    try {
      const s = await getUserSession();
      const userId = s?.userId || session?.userId;
      if (!userId) {
        Alert.alert("Error", "Missing user session");
        return;
      }

      const payload = { userId, filename, srcFolder: currentFolderName || null, destFolder: destFolderName || null };
      console.log("[Files] MOVE payload", payload);
      const res = await fetch(`${BASE}/files/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const txt = await res.text().catch(() => null);
      console.log("[Files] move resp", res.status, txt);
      if (!res.ok) {
        Alert.alert("Move failed", txt || `HTTP ${res.status}`);
        return;
      }

      setMoveModalVisible(false);
      setMoveTargetFile(null);
      await fetchFiles();
      await loadFolders(userId);
      Alert.alert("Moved");
    } catch (err) {
      console.error("[Files] moveFile error", err);
      Alert.alert("Move failed", err.message || "Network error");
    }
  };

  /* ---------- Action menu handlers ---------- */

  const onActionDownload = () => {
    if (!actionItem) return;
    downloadFile(actionItem.name);
    setActionItem(null);
  };
  const onActionMove = () => {
    if (!actionItem) return;
    setMoveTargetFile(actionItem.name);
    setMoveModalVisible(true);
    setActionItem(null);
  };
  const onActionDelete = () => {
    if (!actionItem) return;
    const it = actionItem;
    setActionItem(null);
    if (it.type === "file") confirmAndDeleteFile(it.name);
    else confirmAndDeleteFolder(it.name);
  };

  /* ---------- Rendering ---------- */

  // combined grid items with search
  const combinedItems = useMemo(() => {
    const folderItems = folders.map((f) => ({ type: "folder", key: `folder-${f.id}`, name: f.name, folderId: f.id }));
    const fileItems = files.map((f) => ({ type: "file", key: `file-${f.name}`, name: f.name, size: f.size }));
    const all = [...folderItems, ...fileItems];
    if (!searchQuery.trim()) return all;
    const q = searchQuery.toLowerCase();
    return all.filter((it) => it.name.toLowerCase().includes(q));
  }, [folders, files, searchQuery]);

  const renderGridItem = ({ item }) => {
    if (item.type === "folder") {
      return (
        <TouchableOpacity
          style={styles.box}
          onPress={() => openFolder({ id: item.folderId, name: item.name })}
          onLongPress={() => setActionItem(item)}
        >
          <Text style={styles.icon}>📁</Text>
          <Text style={styles.boxText} numberOfLines={1}>{item.name}</Text>
          <TouchableOpacity style={styles.dotBtn} onPress={() => setActionItem(item)}>
            <Text style={styles.dot}>⋯</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        style={styles.box}
        onPress={() => downloadFile(item.name)}
        onLongPress={() => setActionItem(item)}
      >
        <Text style={styles.icon}>📄</Text>
        <Text style={styles.boxText} numberOfLines={1}>{item.name}</Text>
        <TouchableOpacity style={styles.dotBtn} onPress={() => setActionItem(item)}>
          <Text style={styles.dot}>⋯</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  // openFolder helper used in renderGridItem
  const openFolder = async (folder) => {
    if (!folder) {
      setCurrentFolderId(null);
      setCurrentFolderName(null);
      const s = await getUserSession();
      await fetchFiles(s);
      return;
    }
    setCurrentFolderId(folder.id ?? null);
    setCurrentFolderName(folder.name ?? null);
    const s = await getUserSession();
    await fetchFiles(s, folder.name);
  };

  const breadcrumb = useMemo(() => {
    const userId = session?.userId;
    if (!userId) return "/";
    if (!currentFolderName) return `/${userId}/ (root)`;
    return `/${userId}/${currentFolderName}`;
  }, [session, currentFolderName]);

  const folderPickerList = useMemo(() => [{ id: null, name: "Root" }, ...folders], [folders]);

  return (
    <View style={styles.container}>
      <View style={{ marginBottom: 8 }}>
        <View style={styles.searchWrap}>
          <TextInput
            placeholder="Search files & folders"
            placeholderTextColor="#cbd5e1"
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <Text style={styles.breadcrumbText}>{breadcrumb}</Text>
      </View>

      <View style={styles.topControls}>
        <TouchableOpacity style={styles.controlBtn} onPress={() => { if (currentFolderName) openFolder(null); }} disabled={!currentFolderName}>
          <Text style={styles.controlText}>⬅ Back</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.controlBtn} onPress={pickAndUpload} disabled={uploading}>
          <Text style={styles.controlText}>{uploading ? "Uploading..." : "Upload"}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.createRow}>
        <TextInput
          value={newFolderName}
          onChangeText={setNewFolderName}
          placeholder="New folder name"
          placeholderTextColor="#999"
          style={styles.createInput}
        />
        <TouchableOpacity style={styles.createBtn} onPress={createFolder} disabled={foldersLoading}>
          <Text style={styles.createBtnText}>{foldersLoading ? "Creating..." : "Create"}</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flex: 1 }}>
        {loading || foldersLoading ? (
          <ActivityIndicator />
        ) : (
          <FlatList
            data={combinedItems}
            keyExtractor={(it) => it.key}
            renderItem={renderGridItem}
            numColumns={2}
            contentContainerStyle={styles.grid}
            ListEmptyComponent={<Text style={{ color: "#ddd", textAlign: "center", marginTop: 20 }}>No items.</Text>}
          />
        )}
      </View>

      {/* action menu */}
      <Modal transparent visible={!!actionItem} animationType="fade" onRequestClose={() => setActionItem(null)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setActionItem(null)}>
          <View style={styles.menuBox}>
            {actionItem?.type === "file" ? (
              <>
                <TouchableOpacity style={styles.menuRow} onPress={() => { onActionDownload(); }}>
                  <Text style={styles.menuText}>Download</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuRow} onPress={() => { onActionMove(); }}>
                  <Text style={styles.menuText}>Move</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuRow} onPress={() => { onActionDelete(); }}>
                  <Text style={[styles.menuText, { color: "red" }]}>Delete</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <TouchableOpacity style={styles.menuRow} onPress={() => { setActionItem(null); openFolder({ id: actionItem.folderId, name: actionItem.name }); }}>
                  <Text style={styles.menuText}>Open</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuRow} onPress={() => { setActionItem(null); confirmAndDeleteFolder(actionItem.name); }}>
                  <Text style={[styles.menuText, { color: "red" }]}>Delete Folder</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* move modal */}
      <Modal transparent visible={moveModalVisible} animationType="slide" onRequestClose={() => setMoveModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.moveBox}>
            <Text style={styles.moveTitle}>Move "{moveTargetFile}" to</Text>
            <FlatList
              data={folderPickerList}
              keyExtractor={(it) => String(it.id ?? `f-${it.name}`)}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.moveRow} onPress={() => doMoveFile(moveTargetFile, item.name === "Root" ? null : item.name)}>
                  <Text style={styles.menuText}>{item.name}</Text>
                </TouchableOpacity>
              )}
              style={{ maxHeight: 300 }}
            />
            <TouchableOpacity style={[styles.moveRow, { marginTop: 8 }]} onPress={() => { setMoveModalVisible(false); setMoveTargetFile(null); }}>
              <Text style={[styles.menuText, { color: "red" }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ---------- styles ---------- */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#22345a", padding: 16 },
  searchWrap: {
    backgroundColor: "#2f4a7a",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 6,
  },
  searchInput: { color: "white", fontSize: 16 },
  breadcrumbText: { color: "#cbd5e1", fontSize: 12, marginBottom: 8 },

  topControls: { flexDirection: "row", justifyContent: "space-between", marginBottom: 10 },
  controlBtn: { backgroundColor: "#324a78", padding: 10, borderRadius: 10 },
  controlText: { color: "white", fontWeight: "600" },

  createRow: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  createInput: { flex: 1, backgroundColor: "#2b3f61", color: "white", padding: 10, borderRadius: 8 },
  createBtn: { marginLeft: 8, backgroundColor: "#445b8a", paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8 },
  createBtnText: { color: "white", fontWeight: "600" },

  grid: { paddingBottom: 30, paddingTop: 6 },
  box: {
    flex: 1,
    backgroundColor: "#3b5990",
    margin: 6,
    borderRadius: 12,
    padding: 18,
    minHeight: 110,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  icon: { fontSize: 36, color: "white" },
  boxText: { color: "white", marginTop: 8, fontWeight: "600", width: "100%", textAlign: "center" },

  dotBtn: { position: "absolute", left: 8, bottom: 6, padding: 6 },
  dot: { color: "white", fontSize: 20 },

  // action modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 16 },
  menuBox: { width: 220, backgroundColor: "white", borderRadius: 10, paddingVertical: 8 },
  menuRow: { paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderColor: "#eee" },
  menuText: { fontSize: 16, color: "#222" },

  // move modal
  moveBox: { width: "90%", maxHeight: "70%", backgroundColor: "white", borderRadius: 12, padding: 14 },
  moveTitle: { fontWeight: "700", marginBottom: 10, fontSize: 16 },
  moveRow: { paddingVertical: 10, borderBottomWidth: 1, borderColor: "#eee" },
});
