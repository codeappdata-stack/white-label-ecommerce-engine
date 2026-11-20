import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';
import { useTenantTheme } from '../theme/TenantThemeProvider';
import {
  loginCustomer,
  registerCustomer,
  CustomerProfile,
} from '../services/customerAuth';

interface CustomerAuthModalProps {
  visible: boolean;
  onClose: () => void;
  onLoginSuccess: (customer: CustomerProfile) => void;
}

export const CustomerAuthModal: React.FC<CustomerAuthModalProps> = ({
  visible,
  onClose,
  onLoginSuccess,
}) => {
  const { theme, brandName } = useTenantTheme();

  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');

  // Login form state
  const [loginPhone, setLoginPhone] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string>('');

  // Register form state
  const [regName, setRegName] = useState<string>('');
  const [regPhone, setRegPhone] = useState<string>('');
  const [regGstin, setRegGstin] = useState<string>('');
  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [regSuccessInfo, setRegSuccessInfo] = useState<{
    name: string;
    phone: string;
    password: string;
  } | null>(null);

  const handleLogin = async () => {
    const cleanPhone = loginPhone.replace(/[^0-9]/g, '');
    if (cleanPhone.length < 10) {
      setLoginError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!loginPassword.trim()) {
      setLoginError('Please enter your password.');
      return;
    }

    setIsLoggingIn(true);
    setLoginError('');

    try {
      const res = await loginCustomer(cleanPhone, loginPassword.trim());
      if (res.success && res.customer) {
        Alert.alert('Welcome Back', `Logged in as ${res.customer.name}!`);
        onLoginSuccess(res.customer);
        onClose();
      } else {
        setLoginError(res.message || 'Login failed. Please check your details.');
      }
    } catch (err: any) {
      setLoginError(err.message || 'Connection error. Please try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleRegister = async () => {
    if (!regName.trim()) {
      Alert.alert('Missing Name', 'Please enter your Full Name.');
      return;
    }
    const cleanPhone = regPhone.replace(/[^0-9]/g, '');
    if (cleanPhone.length < 10) {
      Alert.alert('Invalid Mobile', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!regGstin.trim()) {
      Alert.alert('Missing GSTIN', 'Please enter your GSTIN number for wholesale registration.');
      return;
    }

    setIsRegistering(true);

    try {
      const res = await registerCustomer({
        name: regName.trim(),
        phone: cleanPhone,
        gstin: regGstin.trim().toUpperCase(),
      });

      if (res.success && res.customer) {
        setRegSuccessInfo({
          name: res.customer.name,
          phone: res.customer.phone,
          password: res.defaultPassword || res.customer.password || '',
        });
      } else {
        Alert.alert('Registration Notice', res.message || 'Unable to register.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Connection error.');
    } finally {
      setIsRegistering(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brandTitle}>{brandName.toUpperCase()}</Text>
            <Text style={styles.headerSubtitle}>Customer Wholesale Portal</Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Success Modal when registered */}
        {regSuccessInfo ? (
          <ScrollView
            contentContainerStyle={styles.successContainer}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.successIconBox}>
              <Text style={styles.successIcon}>🎉</Text>
            </View>
            <Text style={styles.successTitle}>Registration Submitted!</Text>
            <Text style={styles.successDesc}>
              Thank you, <Text style={{ fontWeight: 'bold' }}>{regSuccessInfo.name}</Text>. Your
              wholesale account has been registered and submitted for{' '}
              <Text style={{ fontWeight: 'bold', color: '#b45309' }}>Admin Approval</Text>.
            </Text>

            <View style={styles.credentialCard}>
              <Text style={styles.credentialCardTitle}>YOUR LOGIN CREDENTIALS</Text>
              <View style={styles.credRow}>
                <Text style={styles.credLabel}>Mobile Number:</Text>
                <Text style={styles.credValue}>+{regSuccessInfo.phone}</Text>
              </View>
              <View style={styles.credRow}>
                <Text style={styles.credLabel}>Default Password:</Text>
                <Text style={[styles.credValue, styles.credPass]}>{regSuccessInfo.password}</Text>
              </View>
              <Text style={styles.credNote}>
                (First 4 letters of your Name + First 4 digits of Mobile)
              </Text>
            </View>

            <View style={styles.pendingNoticeBox}>
              <Text style={styles.pendingNoticeTitle}>⏳ Awaiting Admin Approval</Text>
              <Text style={styles.pendingNoticeText}>
                Havery Gold Admin will review your GSTIN details and approve your account. Once
                approved, you can immediately log in with the above password to place orders and
                download GST invoices.
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.primaryColor, marginTop: 20 }]}
              onPress={() => {
                setRegSuccessInfo(null);
                setActiveTab('login');
                setLoginPhone(regSuccessInfo.phone);
                setLoginPassword(regSuccessInfo.password);
              }}
            >
              <Text style={styles.primaryBtnText}>Proceed to Login →</Text>
            </TouchableOpacity>
          </ScrollView>
        ) : (
          <ScrollView
            contentContainerStyle={styles.contentContainer}
            keyboardShouldPersistTaps="handled"
          >
            {/* Tabs */}
            <View style={styles.tabsBar}>
              <TouchableOpacity
                style={[styles.tabBtn, activeTab === 'login' && styles.tabBtnActive]}
                onPress={() => {
                  setActiveTab('login');
                  setLoginError('');
                }}
              >
                <Text
                  style={[
                    styles.tabBtnText,
                    activeTab === 'login' && { color: theme.primaryColor, fontWeight: '800' },
                  ]}
                >
                  Customer Login
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tabBtn, activeTab === 'register' && styles.tabBtnActive]}
                onPress={() => {
                  setActiveTab('register');
                  setLoginError('');
                }}
              >
                <Text
                  style={[
                    styles.tabBtnText,
                    activeTab === 'register' && { color: theme.primaryColor, fontWeight: '800' },
                  ]}
                >
                  New Registration
                </Text>
              </TouchableOpacity>
            </View>

            {/* TAB 1: LOGIN */}
            {activeTab === 'login' && (
              <View style={styles.formCard}>
                <Text style={styles.cardHeader}>Wholesale Customer Login</Text>
                <Text style={styles.cardSub}>
                  Enter your registered mobile number and password to access your account.
                </Text>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Mobile Number</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. 9876543210"
                    placeholderTextColor="#94a3b8"
                    keyboardType="phone-pad"
                    value={loginPhone}
                    onChangeText={setLoginPhone}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Password</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. RAJE9876"
                    placeholderTextColor="#94a3b8"
                    secureTextEntry
                    autoCapitalize="characters"
                    value={loginPassword}
                    onChangeText={setLoginPassword}
                  />
                </View>

                {/* Password Rule Hint */}
                <View style={styles.hintBox}>
                  <Text style={styles.hintTitle}>💡 Password Format Reminder</Text>
                  <Text style={styles.hintText}>
                    Default password is the <Text style={{ fontWeight: 'bold' }}>1st 4 letters of your Name</Text>{' '}
                    + <Text style={{ fontWeight: 'bold' }}>1st 4 digits of your Mobile</Text> (e.g. "Rajesh" with "9876..." = <Text style={{ fontWeight: 'bold', color: '#0f172a' }}>RAJE9876</Text>).
                  </Text>
                </View>

                {loginError ? <Text style={styles.errorText}>{loginError}</Text> : null}

                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: theme.primaryColor }]}
                  onPress={handleLogin}
                  disabled={isLoggingIn}
                >
                  {isLoggingIn ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Log In to Account 🔓</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.switchModeBtn}
                  onPress={() => setActiveTab('register')}
                >
                  <Text style={styles.switchModeText}>
                    Don't have an approved account?{' '}
                    <Text style={{ color: theme.primaryColor, fontWeight: '700' }}>
                      Register here
                    </Text>
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* TAB 2: REGISTER */}
            {activeTab === 'register' && (
              <View style={styles.formCard}>
                <Text style={styles.cardHeader}>Wholesale Account Registration</Text>
                <Text style={styles.cardSub}>
                  Register your business to access wholesale catalogs. Accounts are verified by admin before activation.
                </Text>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Customer / Business Name *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Rajesh Sharma / Sharma Electricals"
                    placeholderTextColor="#94a3b8"
                    value={regName}
                    onChangeText={setRegName}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Mobile Number *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="10-digit Mobile Number (e.g. 9876543210)"
                    placeholderTextColor="#94a3b8"
                    keyboardType="phone-pad"
                    value={regPhone}
                    onChangeText={setRegPhone}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>GST Number (GSTIN) *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. 29ABCDE1234F1Z5"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="characters"
                    value={regGstin}
                    onChangeText={setRegGstin}
                  />
                </View>

                {/* Auto Password Explanation */}
                <View style={styles.hintBox}>
                  <Text style={styles.hintTitle}>🔒 Automatic Default Password</Text>
                  <Text style={styles.hintText}>
                    Your password will automatically be generated using your details:{'\n'}
                    <Text style={{ fontWeight: 'bold' }}>1st 4 letters of your name + 1st 4 digits of your phone.</Text>{'\n'}
                    Once Admin approves your registration, you can log in with that password.
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: '#0f766e' }]}
                  onPress={handleRegister}
                  disabled={isRegistering}
                >
                  {isRegistering ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Submit for Admin Approval ✓</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.switchModeBtn}
                  onPress={() => setActiveTab('login')}
                >
                  <Text style={styles.switchModeText}>
                    Already registered?{' '}
                    <Text style={{ color: theme.primaryColor, fontWeight: '700' }}>
                      Log In here
                    </Text>
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ? StatusBar.currentHeight + 12 : 28) : 50,
    paddingBottom: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  closeBtn: {
    padding: 8,
  },
  closeBtnText: {
    fontSize: 20,
    color: '#64748b',
    fontWeight: 'bold',
  },
  contentContainer: {
    padding: 16,
  },
  tabsBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabBtnActive: {
    backgroundColor: '#f1f5f9',
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  cardSub: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  input: {
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  hintBox: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 12,
    marginBottom: 18,
    borderLeftWidth: 4,
    borderLeftColor: '#0284c7',
  },
  hintTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0369a1',
    marginBottom: 4,
  },
  hintText: {
    fontSize: 11.5,
    color: '#334155',
    lineHeight: 17,
  },
  errorText: {
    color: '#ef4444',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 14,
    textAlign: 'center',
  },
  primaryBtn: {
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  switchModeBtn: {
    marginTop: 16,
    paddingVertical: 8,
    alignItems: 'center',
  },
  switchModeText: {
    fontSize: 12.5,
    color: '#64748b',
  },

  // Success view
  successContainer: {
    padding: 24,
    alignItems: 'center',
  },
  successIconBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#fef3c7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#fde68a',
  },
  successIcon: {
    fontSize: 32,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
    marginBottom: 8,
  },
  successDesc: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  credentialCard: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    marginBottom: 16,
  },
  credentialCardTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#64748b',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  credRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  credLabel: {
    fontSize: 13,
    color: '#334155',
  },
  credValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  credPass: {
    backgroundColor: '#fef3c7',
    color: '#b45309',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    fontWeight: '900',
  },
  credNote: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 6,
    fontStyle: 'italic',
  },
  pendingNoticeBox: {
    width: '100%',
    backgroundColor: '#fffbeb',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  pendingNoticeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#b45309',
    marginBottom: 4,
  },
  pendingNoticeText: {
    fontSize: 12,
    color: '#78350f',
    lineHeight: 18,
  },
});
