// app/screens/SignupScreen.js
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons'; // npm install react-native-vector-icons

const BASE = 'https://api.projectpal.online/api';

export default function SignupScreen() {
  const navigation = useNavigation();
  const [step, setStep] = useState(1);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // validate username
  const validateUsername = (name) => {
    const regex = /^[a-zA-Z0-9_]+$/; // huruf, nombor, underscore sahaja
    if (name.includes(" ")) {
      return "Username can't contain a spaces";
    }
    if (!regex.test(name)) {
      return "Username can't contain a symbols / special characters";
    }
    return "";
  };

  // validate password
  const validatePassword = (pw) => {
    const regex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!regex.test(pw)) {
      return "Password must be ≥8 chars, include letters, numbers & symbols.";
    }
    return "";
  };

  const handleSignup = async () => {
    // run validation username
    const error = validateUsername(username);
    if (error) {
      setErrorMessage(error);
      return;
    } else {
      setErrorMessage("");
    }

    // run validation password
    const pwError = validatePassword(password);
    if (pwError) {
      setPasswordError(pwError);
      return;
    } else {
      setPasswordError("");
    }

    if (!username || !email || !password) {
      Alert.alert('Error', 'All fields required');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        Alert.alert('Signup failed', (data && (data.error || data.message)) || `HTTP ${res.status}`);
        return;
      }
      Alert.alert('Success', 'OTP sent to your email. Check and enter OTP.');
      setStep(2);
    } catch (err) {
      Alert.alert('Error', err.message || 'Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!otp) { Alert.alert('Error', 'Enter OTP'); return; }
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        Alert.alert('Verify failed', (data && (data.error || data.message)) || `HTTP ${res.status}`);
        return;
      }
      Alert.alert('Verified', 'Account verified — please wait for admin approval.');
      navigation.navigate('Login');
    } catch (err) {
      Alert.alert('Error', err.message || 'Network error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {step === 1 ? (
        <>
          <Icon name="person-circle-outline" size={80} color="#fff" style={{ alignSelf: 'center', marginBottom: 10 }} />
          <Text style={styles.title}>CREATE YOUR ACCOUNT</Text>

          {/* Username */}
          <View style={styles.inputContainer}>
            <Icon name="person-outline" size={20} color="#555" style={styles.icon} />
            <TextInput
              placeholder="Username"
              placeholderTextColor="#999"
              value={username}
              onChangeText={setUsername}
              style={styles.input}
              autoCapitalize="none"
              editable={!loading}
            />
          </View>
          {errorMessage ? (
            <Text style={{ color: "red", marginBottom: 10 }}>{errorMessage}</Text>
          ) : null}

          {/* Email */}
          <View style={styles.inputContainer}>
            <Icon name="mail-outline" size={20} color="#555" style={styles.icon} />
            <TextInput
              placeholder="Email Address"
              placeholderTextColor="#999"
              value={email}
              onChangeText={setEmail}
              style={styles.input}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!loading}
            />
          </View>

          {/* Password */}
          <View style={styles.inputContainer}>
            <Icon name="lock-closed-outline" size={20} color="#555" style={styles.icon} />
            <TextInput
              placeholder="Password"
              placeholderTextColor="#999"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              style={styles.input}
              editable={!loading}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Icon name={showPassword ? "eye-outline" : "eye-off-outline"} size={20} color="#555" />
            </TouchableOpacity>
          </View>
          {passwordError ? (
            <Text style={{ color: "red", marginBottom: 10 }}>{passwordError}</Text>
          ) : null}

          {/* Signup Button */}
          <TouchableOpacity onPress={handleSignup} style={styles.button} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>SIGN UP</Text>}
          </TouchableOpacity>

          {/* Link to Login */}
          <View style={styles.bottomRow}>
            <Text style={styles.smallText}>Have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')} disabled={loading}>
              <Text style={styles.linkText}>SIGN IN</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <>
          <Text style={styles.title}>VERIFY OTP</Text>
          <Text style={styles.helpText}>An OTP was sent to {email || 'your email'}. Enter it below:</Text>

          <View style={styles.inputContainer}>
            <Icon name="key-outline" size={20} color="#555" style={styles.icon} />
            <TextInput
              placeholder="OTP"
              placeholderTextColor="#999"
              value={otp}
              onChangeText={setOtp}
              style={styles.input}
              keyboardType="numeric"
              editable={!loading}
            />
          </View>

          <TouchableOpacity onPress={handleVerify} style={styles.button} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>VERIFY</Text>}
          </TouchableOpacity>

          <View style={styles.bottomRow}>
            <Text style={styles.smallText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')} disabled={loading}>
              <Text style={styles.linkText}>SIGN IN</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={() => setStep(1)} disabled={loading}>
            <Text style={styles.secondaryLink}>Back to Signup</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#2c387e', justifyContent: 'center', padding: 20 },
  title: { fontSize: 20, fontWeight: 'bold', marginBottom: 20, color: '#fff', textAlign: 'center' },
  helpText: { marginBottom: 8, color: '#ddd', textAlign: 'center' },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 10,
    marginBottom: 15,
  },
  icon: { marginRight: 8 },
  input: { flex: 1, height: 45, color: '#000' },
  button: {
    backgroundColor: '#4a57d3',
    padding: 14,
    borderRadius: 25,
    alignItems: 'center',
    marginTop: 5,
  },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  bottomRow: { marginTop: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  linkText: { color: '#ffb300', fontWeight: '700' },
  smallText: { color: '#fff' },
  secondaryLink: { color: '#ddd', textAlign: 'center', marginTop: 10 },
});