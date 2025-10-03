// app/screens/SharedFilesScreen.js
import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Alert } from 'react-native';
import * as FileSystem from 'expo-file-system';

const BASE = 'https://api.projectpal.online/api';

export default function SharedFilesScreen() {
  const [files, setFiles] = useState([]);

  useEffect(() => { fetchShared(); }, []);

  const fetchShared = async () => {
    try {
      const res = await fetch(`${BASE}/shared/list`);
      const data = await res.json().catch(() => []);
      setFiles(data || []);
    } catch (err) {
      Alert.alert('Error', 'Could not fetch shared files');
    }
  };

  const downloadFile = async (filename) => {
    try {
      const url = `${BASE}/shared/download/${encodeURIComponent(filename)}`;
      const dest = FileSystem.documentDirectory + filename;
      const dl = FileSystem.createDownloadResumable(url, dest);
      const { uri } = await dl.downloadAsync();
      Alert.alert('Downloaded', `Saved to: ${uri}`);
    } catch (err) {
      Alert.alert('Download failed', err.message || 'Server error');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#2c387e', padding: 20 }}>
      <Text style={{ fontSize: 22, fontWeight: 'bold', color: 'white', marginBottom: 20 }}>
        Shared Files
      </Text>

      <FlatList
        data={files}
        keyExtractor={(item, idx) => idx.toString()}
        renderItem={({ item }) => (
          <View
            style={{
              backgroundColor: 'white',
              borderRadius: 10,
              padding: 12,
              marginBottom: 12,
              shadowColor: '#000',
              shadowOpacity: 0.1,
              shadowRadius: 4,
              elevation: 3,
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: '600' }}>{item.name}</Text>
            <Text style={{ fontSize: 12, color: 'gray', marginTop: 2 }}>
              {item.size || '-'}
            </Text>

            <TouchableOpacity
              onPress={() => downloadFile(item.name)}
              style={{
                marginTop: 10,
                backgroundColor: '#2c387e',
                paddingVertical: 8,
                borderRadius: 6,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: 'white', fontWeight: 'bold' }}>Download</Text>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={
          <Text style={{ marginTop: 20, color: 'white', textAlign: 'center' }}>
            No shared files.
          </Text>
        }
      />
    </View>
  );
}