// app/screens/FilesScreen.js
import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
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

  // action menu (3-dot)
  const [actionItem, setActionItem] = useState(null); // { type, key, name, ... }

  // move modal
  const [moveModalVisible, setMoveModalVisible] = useState(false);
  const [moveTargetFile, setMoveTargetFile] = useState(null);

  // confirmation modal (replaces Alert.alert for delete)
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [confirmMessage, setConfirmMessage] = useState("");
  const [confirmCallback, setConfirmCallback] = useState(() => () => {});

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
      console.log("[Folders] loadFolders ->", userId);
      const res = await fetch(`${BASE}/folders/${encodeURIComponent(userId)}`);
      if (!res.ok) {
        console.warn("[Folders] failed to load:", res.status);
        setFolders([]);
        await fetchFiles(userId, currentFolderName);
        return;
      }
      const data = await res.json().catch(() => []);
      setFolders(Array.isArray(data) ? data : []);
      await fetchFiles(userId, currentFolderName);
    } catch (err) {
      console.error("[Folders] loadFolders error", err);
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
    } finally {
      setLoading(false);
    }
  };

  /* ---------- Create / Upload ---------- */

  const createFolder = async () => {
    const name = (newFolderName || "").trim();
    if (!name) {
      openSystemConfirm("Validation", "Enter folder name", () => {});
      return;
    }
    const s = await getUserSession();
    if (!s?.userId) {
      openSystemConfirm("Error", "Missing session", () => {});
      return;
    }

    try {
      setFoldersLoading(true);
      console.log("[Folders] createFolder", name);
      const res = await fetch(`${BASE}/folders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: s.userId, folderName: name }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = (data && (data.error || data.message)) || `HTTP ${res.status}`;
        openSystemConfirm("Create folder failed", String(msg), () => {});
        return;
      }
      setNewFolderName("");
      await loadFolders(s.userId);
    } catch (err) {
      console.error("[Folders] createFolder error", err);
      openSystemConfirm("Error", "Could not create folder", () => {});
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
      openSystemConfirm("Pick error", err.message || "Could not pick file", () => {});
    }
  };

  const uploadFile = async (sel) => {
    if (!sel || !sel.uri) {
      openSystemConfirm("No file", "Please pick a file first", () => {});
      return;
    }
    setUploading(true);
    try {
      const s = await getUserSession();
      const userId = s?.userId || session?.userId;
      if (!userId) {
        openSystemConfirm("Error", "Missing user session", () => {});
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
        openSystemConfirm("Upload failed", txt || `HTTP ${resp.status}`, () => {});
        return;
      }

      await fetchFiles();
      await loadFolders(userId);
    } catch (err) {
      console.error("[Files] uploadFile error", err);
      openSystemConfirm("Upload error", err.message || "Network error", () => {});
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
        openSystemConfirm("Error", "Missing user session", () => {});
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
      openSystemConfirm("Downloaded", `Saved to: ${uri}`, () => {});
    } catch (err) {
      console.error("[Files] downloadFile error", err);
      openSystemConfirm("Download failed", err.message || "Server error", () => {});
    }
  };

  /* ---------- Aggressive delete logic (hardcoded fallbacks) ---------- */

  const aggressiveDeleteFile = async (filename) => {
    const s = await getUserSession();
    const userId = s?.userId || session?.userId;
    if (!userId) {
      console.log("[Files] aggressiveDeleteFile - missing session");
      return { ok: false, message: "Missing session" };
    }

    const candidates = [];
    if (currentFolderName) {
      candidates.push(`${BASE}/files/${encodeURIComponent(userId)}/${encodeURIComponent(filename)}?folder=${encodeURIComponent(currentFolderName)}`);
    }
    candidates.push(`${BASE}/files/${encodeURIComponent(userId)}/${encodeURIComponent(filename)}`);
    candidates.push(`${BASE}/folders/${encodeURIComponent(userId)}/${encodeURIComponent(filename)}`);

    for (const url of candidates) {
      try {
        console.log("[Files] DELETE try:", url);
        const res = await fetch(url, { method: "DELETE" });
        const txt = await res.text().catch(() => null);
        console.log("[Files] DELETE resp:", res.status, txt);
        if (res.ok) {
          await fetchFiles();
          await loadFolders(userId);
          return { ok: true, url, status: res.status, text: txt };
        } else {
          if (res.status === 404) {
            continue;
          } else {
            return { ok: false, url, status: res.status, text: txt };
          }
        }
      } catch (err) {
        console.warn("[Files] DELETE attempt error for", url, err);
      }
    }

    return { ok: false, url: null, status: 404, text: "Not found on any attempted endpoints" };
  };

  const aggressiveDeleteFolder = async (folderName) => {
    const s = await getUserSession();
    const userId = s?.userId || session?.userId;
    if (!userId) {
      console.log("[Folder] aggressiveDeleteFolder - missing session");
      return { ok: false, message: "Missing session" };
    }

    const candidates = [
      `${BASE}/folders/${encodeURIComponent(userId)}/${encodeURIComponent(folderName)}`,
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

  /* ---------- Confirmation: replace Alert.alert with in-app modal ---------- */

  // generic helper to show quick informational modal (single OK)
  const openSystemConfirm = (title, message, cb = () => {}) => {
    setConfirmTitle(title || "Confirm");
    setConfirmMessage(message || "");
    setConfirmCallback(() => () => {
      cb();
      setConfirmVisible(false);
    });
    setConfirmVisible(true);
  };

  // wrappers used from menu
  const handleRequestDeleteFile = (name) => {
    // ensure action menu closed
    setActionItem(null);
    setConfirmTitle("Delete file");
    setConfirmMessage(`Delete "${name}"?`);
    setConfirmCallback(() => async () => {
      console.log("[UI] confirmed delete for file:", name);
      const r = await aggressiveDeleteFile(name);
      console.log("[Files] aggressiveDeleteFile result:", r);
      if (r.ok) {
        setConfirmVisible(false);
        openSystemConfirm("Deleted", `"${name}" deleted`, () => {});
      } else {
        setConfirmVisible(false);
        openSystemConfirm("Delete failed", r.text || `Status ${r.status}`, () => {});
      }
    });
    setConfirmVisible(true);
  };

  const handleRequestDeleteFolder = (name) => {
    // ensure action menu closed
    setActionItem(null);
    setConfirmTitle("Delete folder");
    setConfirmMessage(`Delete folder "${name}" and its contents?`);
    setConfirmCallback(() => async () => {
      console.log("[UI] confirmed delete for folder:", name);
      const r = await aggressiveDeleteFolder(name);
      console.log("[Folder] aggressiveDeleteFolder result:", r);
      if (r.ok) {
        setConfirmVisible(false);
        openSystemConfirm("Folder deleted", `"${name}" deleted`, () => {});
      } else {
        setConfirmVisible(false);
        openSystemConfirm("Delete failed", r.text || `Status ${r.status}`, () => {});
      }
    });
    setConfirmVisible(true);
  };

  /* ---------- Move ---------- */

  const doMoveFile = async (filename, destFolderName) => {
    try {
      const s = await getUserSession();
      const userId = s?.userId || session?.userId;
      if (!userId) {
        openSystemConfirm("Error", "Missing user session", () => {});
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
        openSystemConfirm("Move failed", txt || `HTTP ${res.status}`, () => {});
        return;
      }
      setMoveModalVisible(false);
      setMoveTargetFile(null);
      await fetchFiles();
      await loadFolders(userId);
      openSystemConfirm("Moved", `"${filename}" moved`, () => {});
    } catch (err) {
      console.error("[Files] moveFile error", err);
      openSystemConfirm("Move failed", err.message || "Network error", () => {});
    }
  };

  /* ---------- Action menu handlers ---------- */

  const onActionDownload = () => {
    if (!actionItem) return;
    console.log("[UI] action: download", actionItem);
    downloadFile(actionItem.name);
    setActionItem(null);
  };
  const onActionMove = () => {
    if (!actionItem) return;
    console.log("[UI] action: move", actionItem);
    setMoveTargetFile(actionItem.name);
    setMoveModalVisible(true);
    setActionItem(null);
  };
  const onActionDelete = () => {
    if (!actionItem) return;
    console.log("[UI] action: delete", actionItem);
    const it = actionItem;
    setActionItem(null);
    if (it.type === "file") handleRequestDeleteFile(it.name);
    else handleRequestDeleteFolder(it.name);
  };

  /* ---------- Rendering / helpers ---------- */

  const combinedItems = useMemo(() => {
    const folderItems = folders.map((f) => ({ type: "folder", key: `folder-${f.id}`, name: f.name, folderId: f.id }));
    const fileItems = files.map((f) => ({ type: "file", key: `file-${f.name}`, name: f.name, size: f.size }));
    const all = [...folderItems, ...fileItems];
    if (!searchQuery.trim()) return all;
    const q = searchQuery.toLowerCase();
    return all.filter((it) => it.name.toLowerCase().includes(q));
  }, [folders, files, searchQuery]);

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

  const renderGridItem = ({ item }) => {
    if (item.type === "folder") {
      return (
        <View style={styles.box}>
          <TouchableOpacity style={{ alignItems: "center" }} onPress={() => openFolder({ id: item.folderId, name: item.name })}>
            <Text style={styles.icon}>📁</Text>
            <Text style={styles.boxText} numberOfLines={1}>{item.name}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.dotBtn} onPress={() => { console.log("[UI] folder dot pressed:", item); setActionItem(item); }}>
            <Text style={styles.dot}>⋯</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.box}>
        <TouchableOpacity style={{ alignItems: "center" }} onPress={() => downloadFile(item.name)}>
          <Text style={styles.icon}>📄</Text>
          <Text style={styles.boxText} numberOfLines={1}>{item.name}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.dotBtn} onPress={() => { console.log("[UI] file dot pressed:", item); setActionItem(item); }}>
          <Text style={styles.dot}>⋯</Text>
        </TouchableOpacity>
      </View>
    );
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
        <TouchableOpacity
          style={[styles.controlBtn, !currentFolderName && { opacity: 0.5 }]}
          onPress={() => { if (currentFolderName) openFolder(null); }}
          disabled={!currentFolderName}
        >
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
                <TouchableOpacity style={styles.menuRow} onPress={() => { setActionItem(null); handleRequestDeleteFolder(actionItem.name); }}>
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

      {/* confirm modal (replaces Alert.confirm) */}
      <Modal transparent visible={confirmVisible} animationType="fade" onRequestClose={() => setConfirmVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.confirmBox}>
            <Text style={styles.confirmTitle}>{confirmTitle}</Text>
            <Text style={styles.confirmMessage}>{confirmMessage}</Text>
            <View style={{ flexDirection: "row", justifyContent: "flex-end", marginTop: 12 }}>
              <TouchableOpacity style={[styles.modalBtn, { marginRight: 8 }]} onPress={() => setConfirmVisible(false)}>
                <Text style={styles.modalBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: "#d9534f" }]} onPress={() => confirmCallback()}>
                <Text style={[styles.modalBtnText, { color: "white" }]}>Delete</Text>
              </TouchableOpacity>
            </View>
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

  dotBtn: { position: "absolute", left: 8, bottom: 6, padding: 6, zIndex: 10 },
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

  // confirm box
  confirmBox: { width: "85%", backgroundColor: "white", borderRadius: 10, padding: 16 },
  confirmTitle: { fontWeight: "700", fontSize: 16, marginBottom: 8 },
  confirmMessage: { color: "#333" },
  modalBtn: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, backgroundColor: "#eee" },
  modalBtnText: { fontWeight: "600" },
});
