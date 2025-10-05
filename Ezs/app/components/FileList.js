// app/components/FileList.js
import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Modal } from "react-native";

export default function FileList({ items = [], onOpen, onDownload, onDelete, onMove }) {
  const [menuVisible, setMenuVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  const openMenu = (item) => {
    setSelectedItem(item);
    setMenuVisible(true);
  };

  const closeMenu = () => {
    setSelectedItem(null);
    setMenuVisible(false);
  };

  const handleAction = (action) => {
    if (!selectedItem) return;
    switch (action) {
      case "open":
        onOpen && onOpen(selectedItem);
        break;
      case "download":
        onDownload && onDownload(selectedItem.name);
        break;
      case "delete":
        onDelete && onDelete(selectedItem.name);
        break;
      case "move":
        onMove && onMove(selectedItem.name);
        break;
    }
    closeMenu();
  };

  return (
    <>
      {items.map((item, i) => (
        <View key={i} style={styles.row}>
          <Text style={styles.name}>{item.isFolder ? `📁 ${item.name}` : item.name}</Text>
          <TouchableOpacity onPress={() => openMenu(item)} style={styles.menuButton}>
            <Text style={styles.menuDots}>⋮</Text>
          </TouchableOpacity>
        </View>
      ))}

      <Modal
        transparent
        visible={menuVisible}
        animationType="fade"
        onRequestClose={closeMenu}
      >
        <TouchableOpacity style={styles.modalOverlay} onPress={closeMenu}>
          <View style={styles.menuBox}>
            {selectedItem?.isFolder ? (
              <>
                {onOpen && (
                  <TouchableOpacity onPress={() => handleAction("open")} style={styles.menuItem}>
                    <Text>Open</Text>
                  </TouchableOpacity>
                )}
                {onDelete && (
                  <TouchableOpacity onPress={() => handleAction("delete")} style={styles.menuItem}>
                    <Text style={{ color: "red" }}>Delete</Text>
                  </TouchableOpacity>
                )}
              </>
            ) : (
              <>
                {onDownload && (
                  <TouchableOpacity onPress={() => handleAction("download")} style={styles.menuItem}>
                    <Text>Download</Text>
                  </TouchableOpacity>
                )}
                {onMove && (
                  <TouchableOpacity onPress={() => handleAction("move")} style={styles.menuItem}>
                    <Text>Move</Text>
                  </TouchableOpacity>
                )}
                {onDelete && (
                  <TouchableOpacity onPress={() => handleAction("delete")} style={styles.menuItem}>
                    <Text style={{ color: "red" }}>Delete</Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: "#eee",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  name: { flex: 1 },
  menuButton: { padding: 6 },
  menuDots: { fontSize: 20, color: "#333" },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  menuBox: {
    backgroundColor: "white",
    borderRadius: 8,
    padding: 10,
    minWidth: 150,
    elevation: 5,
  },
  menuItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: "#eee",
  },
});
