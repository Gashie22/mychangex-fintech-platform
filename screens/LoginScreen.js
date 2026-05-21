import React, { useLayoutEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Alert,
  ActivityIndicator,
  SafeAreaView,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialIcons, FontAwesome } from "@expo/vector-icons";
import {
  loginWithPIN,
  testSupabaseConnection,
  formatZimbabwePhone,
  validatePIN,
  storeUserSession,
} from "./supabase";

const { width, height } = Dimensions.get("window");
const PRIMARY_BLUE = "#0136c0";
const WHITE = "#ffffff";
const LIGHT_TEXT = "#666666";
const DARK_TEXT = "#1A1A1A";
const CARD_BORDER = "#eaeaea";
const SUCCESS_GREEN = "#00C853";
const ERROR_RED = "#FF5252";
const BACKGROUND_COLOR = "#f8f9fa";

const LoginScreen = () => {
  const navigation = useNavigation();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false); // Added for feedback
  const [dbConnected, setDbConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(true);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
    testDatabaseConnection();
  }, [navigation]);

  const testDatabaseConnection = async () => {
    try {
      setIsConnecting(true);
      const connected = await testSupabaseConnection();
      setDbConnected(connected);
    } catch (error) {
      setDbConnected(false);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleLogin = async () => {
    if (loading || isSuccess) return;

    if (!phoneNumber || phoneNumber.length < 9) {
      Alert.alert("Error", "Please enter a valid phone number");
      return;
    }

    if (!validatePIN(pin)) {
      Alert.alert("Invalid PIN", "Please enter a 4-digit PIN");
      return;
    }

    setLoading(true);

    try {
      const cleanedPhoneNumber = phoneNumber.replace(/\D/g, "");
      const formattedPhone = formatZimbabwePhone(cleanedPhoneNumber);

      // PIN-based login
      const loginResult = await loginWithPIN(formattedPhone, pin);

      if (!loginResult.success) {
        setLoading(false);
        handleLoginError(loginResult, formattedPhone);
        return;
      }

      // Success - Store session
      await storeUserSession(loginResult.user);

      // TRIGGER SUCCESS UI
      setIsSuccess(true);
      console.log("✅ Login successful. App.js will now redirect to Home.");

      // NOTE: We do NOT call navigation.navigate('Home') here.
      // App.js sees the new session via supabase.auth.onAuthStateChange
      // and automatically swaps the Login stack for the Home stack.
    } catch (error) {
      setLoading(false);
      Alert.alert(
        "Login Error",
        "An unexpected error occurred. Please try again.",
      );
    }
  };

  const handleLoginError = (result, phone) => {
    if (result.error === "USER_NOT_FOUND") {
      Alert.alert("Account Not Found", "Would you like to create an account?", [
        {
          text: "Sign Up",
          onPress: () => navigation.navigate("Signup", { phoneNumber: phone }),
        },
        { text: "Cancel", style: "cancel" },
      ]);
    } else {
      Alert.alert("Login Failed", result.error || "Incorrect credentials");
    }
  };

  // Helper functions for formatting
  const handlePhoneChange = (text) => {
    const cleaned = text.replace(/\D/g, "");
    let formatted = cleaned;
    if (cleaned.length > 3 && cleaned.length <= 6) {
      formatted = `${cleaned.slice(0, 3)} ${cleaned.slice(3)}`;
    } else if (cleaned.length > 6) {
      formatted = `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6, 10)}`;
    }
    setPhoneNumber(formatted);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <LinearGradient
        colors={[BACKGROUND_COLOR, WHITE]}
        style={styles.background}
      >
        <StatusBar barStyle="dark-content" />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.container}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContainer}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.contentContainer}>
              <View style={styles.logoContainer}>
                <View style={styles.logoBorderContainer}>
                  <Image
                    source={require("../assets/logo.png")}
                    style={styles.logo}
                    resizeMode="contain"
                  />
                </View>
                <Text style={styles.welcomeText}>Welcome Back</Text>
                {!isConnecting && (
                  <Text
                    style={[
                      styles.statusText,
                      dbConnected
                        ? styles.connectedText
                        : styles.disconnectedText,
                    ]}
                  >
                    {dbConnected ? "✓ SYSTEM READY" : "● CONNECTING..."}
                  </Text>
                )}
              </View>

              <View style={styles.formContainer}>
                <View style={styles.inputContainer}>
                  <MaterialIcons
                    name="phone"
                    size={20}
                    color={PRIMARY_BLUE}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="771 234 567"
                    value={phoneNumber}
                    onChangeText={handlePhoneChange}
                    keyboardType="phone-pad"
                    editable={!loading && !isSuccess}
                  />
                </View>

                <View style={styles.inputContainer}>
                  <FontAwesome
                    name="lock"
                    size={20}
                    color={PRIMARY_BLUE}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="4-digit PIN"
                    value={pin}
                    onChangeText={(t) =>
                      setPin(t.replace(/[^0-9]/g, "").slice(0, 4))
                    }
                    secureTextEntry={!showPin}
                    keyboardType="numeric"
                    editable={!loading && !isSuccess}
                  />
                  <TouchableOpacity onPress={() => setShowPin(!showPin)}>
                    <MaterialIcons
                      name={showPin ? "visibility-off" : "visibility"}
                      size={20}
                      color={LIGHT_TEXT}
                    />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[
                    styles.loginButton,
                    (loading || !dbConnected) && styles.disabledButton,
                  ]}
                  onPress={handleLogin}
                  disabled={loading || !dbConnected || isSuccess}
                >
                  <View
                    style={[
                      styles.buttonBackground,
                      isSuccess && { backgroundColor: SUCCESS_GREEN },
                    ]}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color={WHITE} />
                    ) : isSuccess ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={24}
                        color={WHITE}
                      />
                    ) : (
                      <Text style={styles.buttonText}>Login to Account</Text>
                    )}
                  </View>
                </TouchableOpacity>

                <View style={styles.signupContainer}>
                  <Text style={styles.signupText}>New to MyChangeX? </Text>
                  <TouchableOpacity
                    onPress={() => navigation.navigate("Signup")}
                  >
                    <Text style={styles.signupLink}>Create Account</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: BACKGROUND_COLOR },
  container: { flex: 1 },
  background: { flex: 1 },
  scrollContainer: { flexGrow: 1 },
  contentContainer: { flex: 1, justifyContent: "center", paddingBottom: 40 },
  logoContainer: { alignItems: "center", marginBottom: 30 },
  logoBorderContainer: {
    width: width * 0.28,
    height: width * 0.28,
    borderRadius: 100,
    backgroundColor: PRIMARY_BLUE,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  logo: { width: width * 0.18, height: width * 0.18 },
  welcomeText: { fontSize: 24, fontWeight: "700", color: DARK_TEXT },
  statusText: { fontSize: 11, fontWeight: "700", marginTop: 8 },
  connectedText: { color: SUCCESS_GREEN },
  disconnectedText: { color: ERROR_RED },
  formContainer: { paddingHorizontal: 30 },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: WHITE,
    borderRadius: 12,
    paddingHorizontal: 15,
    marginBottom: 15,
    height: 58,
    borderWidth: 1,
    borderColor: CARD_BORDER,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 16, color: DARK_TEXT },
  loginButton: { marginTop: 10, borderRadius: 12, overflow: "hidden" },
  disabledButton: { opacity: 0.7 },
  buttonBackground: {
    paddingVertical: 16,
    alignItems: "center",
    backgroundColor: PRIMARY_BLUE,
  },
  buttonText: { color: WHITE, fontSize: 16, fontWeight: "700" },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 25,
  },
  signupText: { color: LIGHT_TEXT, fontSize: 14 },
  signupLink: {
    color: PRIMARY_BLUE,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});

export default LoginScreen;
