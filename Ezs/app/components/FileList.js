// app/components/FileList.js
import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

export default function FileList({ items = [], onOpen, onDownload, onDelete, onMove }) {
  return items.map((item, i) => (
    <View key={i} style={styles.row}>
      <Text style={styles.name}>{item.isFolder ? `📁 ${item.name}` : item.name}</Text>
      <View style={styles.actions}>
        {item.isFolder ? (
          onOpen && <TouchableOpacity onPress={() => onOpen(item)} style={styles.action}><Text style={{color:'#1e90ff'}}>Open</Text></TouchableOpacity>
        ) : (
          <>
            {onDownload && <TouchableOpacity onPress={() => onDownload(item.name)} style={styles.action}><Text style={{color:'blue'}}>Download</Text></TouchableOpacity>}
            {onDelete && <TouchableOpacity onPress={() => onDelete(item.name)} style={styles.action}><Text style={{color:'red'}}>Delete</Text></TouchableOpacity>}
            {onMove && <TouchableOpacity onPress={() => onMove(item.name)} style={styles.action}><Text style={{color:'#666'}}>Move</Text></TouchableOpacity>}
          </>
        )}
      </View>
    </View>
  ));
}

const styles = StyleSheet.create({
  row: { paddingVertical: 10, borderBottomWidth: 1, borderColor: "#eee", flexDirection:'row', justifyContent:'space-between', alignItems:'center' },
  name: { flex: 1 },
  actions: { flexDirection: 'row' },
  action: { marginLeft: 12 }
});
