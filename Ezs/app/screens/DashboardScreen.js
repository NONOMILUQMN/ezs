import React, { useEffect, useState } from 'react';
import { View, Text, Alert, TouchableOpacity, ScrollView } from 'react-native';
import { getUserSession, clearUserSession } from '../utils/auth';

const BASE = 'https://api.projectpal.online/api';

export default function DashboardScreen({ navigation }) {
  const [session, setSession] = useState(null);
  const [me, setMe] = useState(null);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    (async () => {
      const s = await getUserSession();
      if (!s) {
        navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        return;
      }
      setSession(s);
      loadUser(s);
    })();
  }, []);

  const loadUser = async (s) => {
    try {
      const res = await fetch(`${BASE}/admin/users`);
      const data = await res.json().catch(() => []);
      const current = (data || []).find((u) => u.id === s.userId);
      setMe(current || null);

      if (s.role === 'admin') {
        const r = await fetch(`${BASE}/admin/pending-count`);
        const rc = await r.json().catch(() => ({ count: 0 }));
        setPending(rc.count || 0);
      }
    } catch (err) {
      console.warn(err);
      Alert.alert('Error', 'Failed to load dashboard');
    }
  };

  const logout = async () => {
    await clearUserSession();
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  // --- Storage calculation (bytes → MB, with 2 decimals) ---
  const used = me && me.storage_used != null ? Number(me.storage_used) : 0;
  const limit = me && me.storage_limit != null ? Number(me.storage_limit) : 1;

  const usedMB = used / (1024 * 1024);
  const limitMB = limit / (1024 * 1024);

  const percent = limitMB > 0 ? ((usedMB / limitMB) * 100).toFixed(2) : '0.00';

  return (
    <View style={{ flex: 1, backgroundColor: '#2c387e', padding: 20 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        {/* Top Section */}
        <View style={{ marginBottom: 30 }}>
          <Text
            style={{
              fontSize: 26,
              fontWeight: 'bold',
              color: 'white',
              marginBottom: 16,
              textAlign: 'center',
            }}
          >
            Dashboard
          </Text>

          <Text
            style={{
              fontSize: 18,
              color: 'white',
              marginBottom: 8,
              textAlign: 'center',
            }}
          >
            Welcome {me?.username || 'User'}
          </Text>

          {/* Storage Progress Bar */}
          <View style={{ marginVertical: 10 }}>
            <Text style={{ fontSize: 14, color: 'white', textAlign: 'center' }}>
              Storage Used: {percent}%
            </Text>

            <View
              style={{
                height: 20,
                width: '100%',
                backgroundColor: '#ccc',
                borderRadius: 10,
                marginTop: 5,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  height: '100%',
                  width: `${percent}%`,
                  backgroundColor: '#4caf50',
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: 'white', fontSize: 12 }}>{percent}%</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Buttons Section */}
        <TouchableOpacity
          style={{
            backgroundColor: 'white',
            padding: 14,
            borderRadius: 10,
            marginBottom: 12,
          }}
          onPress={() => navigation.navigate('My Files')}
        >
          <Text style={{ textAlign: 'center', fontWeight: '600', color: '#2c387e' }}>
            My Files
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={{
            backgroundColor: 'white',
            padding: 14,
            borderRadius: 10,
            marginBottom: 12,
          }}
          onPress={() => navigation.navigate('Shared')}
        >
          <Text style={{ textAlign: 'center', fontWeight: '600', color: '#2c387e' }}>
            Shared Files
          </Text>
        </TouchableOpacity>

        {session?.role === 'admin' && (
          <TouchableOpacity
            style={{
              backgroundColor: 'white',
              padding: 14,
              borderRadius: 10,
              marginBottom: 12,
            }}
            onPress={() => navigation.navigate('Admin')}
          >
            <Text style={{ textAlign: 'center', fontWeight: '600', color: '#2c387e' }}>
              Admin Panel ({pending} pending)
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={{
            backgroundColor: 'red',
            padding: 14,
            borderRadius: 10,
            marginTop: 20,
          }}
          onPress={logout}
        >
          <Text style={{ textAlign: 'center', fontWeight: '600', color: 'white' }}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
