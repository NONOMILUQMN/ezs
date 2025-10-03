// app/utils/folderStorage.js
import AsyncStorage from "@react-native-async-storage/async-storage";

const FOLDERS_KEY = "ezs_folders_v1";
const FILEMAP_KEY = "ezs_filemap_v1";

export async function loadFoldersAndMap() {
  try {
    const [fraw, mraw] = await Promise.all([
      AsyncStorage.getItem(FOLDERS_KEY),
      AsyncStorage.getItem(FILEMAP_KEY),
    ]);
    const folders = fraw ? JSON.parse(fraw) : [];
    const fileMap = mraw ? JSON.parse(mraw) : {}; // { "filename.ext": folderId|null }
    return { folders, fileMap };
  } catch (err) {
    console.error("[folderStorage] load error", err);
    return { folders: [], fileMap: {} };
  }
}

export async function saveFoldersAndMap(folders, fileMap) {
  try {
    await Promise.all([
      AsyncStorage.setItem(FOLDERS_KEY, JSON.stringify(folders)),
      AsyncStorage.setItem(FILEMAP_KEY, JSON.stringify(fileMap)),
    ]);
  } catch (err) {
    console.error("[folderStorage] save error", err);
  }
}
