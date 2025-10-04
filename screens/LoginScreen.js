// screens/LoginScreen.js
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
  SafeAreaView,
  StatusBar,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialIcons, FontAwesome } from "@expo/vector-icons";
import { login, formatZimbabwePhone } from "./supabase"; // Updated import path

const { width, height } = Dimensions.get("window");

const LoginScreen = () => {
  const navigation = useNavigation();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, []);

  // Phone number validation
  const isValidPhoneNumber = (phone) => {
    const cleaned = phone.replace(/\D/g, "");

    if (cleaned.length === 9 && cleaned.startsWith("7")) {
      return true;
    }

    if (cleaned.length === 10 && cleaned.startsWith("07")) {
      return true;
    }

    if (cleaned.length === 12 && cleaned.startsWith("2637")) {
      return true;
    }

    return false;
  };

  // Format phone number display
  const formatPhoneDisplay = (text) => {
    const cleaned = text.replace(/\D/g, "");

    if (cleaned.length === 12 && cleaned.startsWith("263")) {
      return `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6, 9)} ${cleaned.slice(9, 12)}`;
    }

    if (cleaned.length <= 3) {
      return cleaned;
    } else if (cleaned.length <= 6) {
      return `${cleaned.slice(0, 3)} ${cleaned.slice(3)}`;
    } else {
      return `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6, 10)}`;
    }
  };

  // Handle phone number input changes
  const handlePhoneChange = (text) => {
    if (text.length < phoneNumber.length) {
      setPhoneNumber(text);
      return;
    }
    const cleaned = text.replace(/\D/g, "");
    const formatted = formatPhoneDisplay(cleaned);
    setPhoneNumber(formatted);
  };

  // Handle PIN input changes
  const handlePinChange = (text) => {
    // Only allow numbers and limit to 4 digits
    const numericText = text.replace(/[^0-9]/g, "");
    if (numericText.length <= 4) {
      setPin(numericText);
    }
  };

  // Main login function
  // screens/LoginScreen.js - Update the handleLogin function
  const handleLogin = async () => {
    const cleanedPhoneNumber = phoneNumber.replace(/\D/g, "");

    // Validate form fields
    if (!isValidPhoneNumber(cleanedPhoneNumber)) {
      Alert.alert(
        "Invalid Phone Number",
        "Please enter a valid Zimbabwe mobile number (e.g., 078 473 9341)"
      );
      return;
    }

    if (!pin.trim() || pin.length !== 4) {
      Alert.alert("Invalid PIN", "Please enter your 4-digit PIN.");
      return;
    }

    setLoading(true);
    try {
      // Use the new login function
      const result = await login(cleanedPhoneNumber, pin);

      if (result.success) {
        if (result.otpSent) {
          // OTP sent successfully, navigate to OTP verification
          Alert.alert(
            "Verification Sent",
            "We've sent a verification code to your phone.",
            [
              {
                text: "OK",
                onPress: () => {
                  navigation.navigate("OTPVerification", {
                    phoneNumber: cleanedPhoneNumber,
                    isLogin: true,
                    userData: result.userData,
                  });
                },
              },
            ]
          );
        } else {
          // PIN verified but OTP not sent - use direct login
          console.log("PIN verified, proceeding with direct login");

          // You can either navigate directly or use a different flow
          Alert.alert("Success", "Login successful!", [
            {
              text: "OK",
              onPress: () => {
                // Navigate to main app directly since PIN is verified
                navigation.reset({
                  index: 0,
                  routes: [
                    { name: "UserType", params: { user: result.userData } },
                  ],
                });
              },
            },
          ]);
        }
      } else {
        // Handle specific error cases
        if (result.error === "USER_ALREADY_EXISTS") {
          Alert.alert(
            "Account Exists",
            "This phone number is already registered. Please login instead.",
            [
              {
                text: "Login Instead",
                onPress: () => navigation.navigate("Login"),
              },
              { text: "OK", style: "cancel" },
            ]
          );
        } else if (result.error.includes("No account found")) {
          Alert.alert(
            "Account Not Found",
            "No account found with this phone number. Please sign up first.",
            [
              {
                text: "Sign Up",
                onPress: () =>
                  navigation.navigate("Signup", {
                    phoneNumber: cleanedPhoneNumber,
                  }),
              },
              { text: "OK", style: "cancel" },
            ]
          );
        } else if (result.error.includes("Incorrect PIN")) {
          Alert.alert(
            "Incorrect PIN",
            "The PIN you entered is incorrect. Please try again."
          );
        } else {
          Alert.alert(
            "Login Failed",
            result.error || "Unable to login. Please try again."
          );
        }
      }
    } catch (error) {
      console.error("Login error:", error);
      Alert.alert("Error", "An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Handle forgot PIN
  const handleForgotPIN = () => {
    const cleanedPhoneNumber = phoneNumber.replace(/\D/g, "");

    if (!cleanedPhoneNumber || !isValidPhoneNumber(cleanedPhoneNumber)) {
      Alert.alert(
        "Phone Number Required",
        "Please enter your phone number first to reset your PIN."
      );
      return;
    }

    navigation.navigate("ForgotPIN", { phoneNumber: cleanedPhoneNumber });
  };

  // Check if form is valid for enabling the login button
  const isFormValid = () => {
    const cleanedPhoneNumber = phoneNumber.replace(/\D/g, "");
    return isValidPhoneNumber(cleanedPhoneNumber) && pin.length === 4;
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <LinearGradient
        colors={["#0136c0", "#0136c0"]}
        style={styles.background}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      >
        <StatusBar
          barStyle="light-content"
          translucent
          backgroundColor="transparent"
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.container}
          keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContainer}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.contentContainer}>
              <View style={styles.logoContainer}>
                <Image
                  source={require("../assets/logo.png")}
                  style={styles.logo}
                  resizeMode="contain"
                />
                <Text style={styles.welcomeText}>Welcome Back</Text>
                <Text style={styles.subText}>Sign in to continue</Text>
              </View>

              <View style={styles.formContainer}>
                {/* Phone Number Input */}
                <View style={styles.inputContainer}>
                  <MaterialIcons
                    name="phone"
                    size={20}
                    color="rgba(255,255,255,0.8)"
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Phone Number (e.g., 078 473 9341)"
                    placeholderTextColor="rgba(255,255,255,0.6)"
                    value={phoneNumber}
                    onChangeText={handlePhoneChange}
                    keyboardType="phone-pad"
                    maxLength={16}
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    returnKeyType="next"
                    editable={!loading}
                  />
                </View>

                {/* PIN Input */}
                <View style={styles.inputContainer}>
                  <FontAwesome
                    name="lock"
                    size={20}
                    color="rgba(255,255,255,0.8)"
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="4-digit PIN"
                    placeholderTextColor="rgba(255,255,255,0.6)"
                    value={pin}
                    onChangeText={handlePinChange}
                    secureTextEntry={!showPin}
                    keyboardType="numeric"
                    maxLength={4}
                    returnKeyType="done"
                    autoComplete="password"
                    textContentType="password"
                    onSubmitEditing={handleLogin}
                    editable={!loading}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPin(!showPin)}
                    style={styles.visibilityToggle}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    disabled={loading}
                  >
                    <MaterialIcons
                      name={showPin ? "visibility-off" : "visibility"}
                      size={20}
                      color="rgba(255,255,255,0.8)"
                    />
                  </TouchableOpacity>
                </View>

                {/* PIN Strength Indicator */}
                {pin.length > 0 && (
                  <View style={styles.pinIndicator}>
                    <Text
                      style={[
                        styles.pinIndicatorText,
                        pin.length === 4
                          ? styles.pinIndicatorValid
                          : styles.pinIndicatorInvalid,
                      ]}
                    >
                      {pin.length === 4
                        ? "✓ PIN complete"
                        : `${4 - pin.length} digits remaining`}
                    </Text>
                  </View>
                )}

                {/* Forgot PIN Link */}
                <TouchableOpacity
                  style={styles.forgotPassword}
                  onPress={handleForgotPIN}
                  activeOpacity={0.7}
                  disabled={loading}
                >
                  <Text style={styles.forgotPasswordText}>Forgot PIN?</Text>
                </TouchableOpacity>

                {/* Login Button */}
                <TouchableOpacity
                  style={[
                    styles.loginButton,
                    (!isFormValid() || loading) && styles.buttonDisabled,
                  ]}
                  onPress={handleLogin}
                  activeOpacity={0.8}
                  disabled={!isFormValid() || loading}
                >
                  <LinearGradient
                    colors={["#fff", "#f8f9fa"]}
                    style={styles.buttonGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                  >
                    {loading ? (
                      <ActivityIndicator color="#0136c0" size="small" />
                    ) : (
                      <Text style={styles.buttonText}>Login</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                {/* Sign Up Link */}
                <View style={styles.signupContainer}>
                  <Text style={styles.signupText}>Don't have an account? </Text>
                  <TouchableOpacity
                    onPress={() => navigation.navigate("Signup")}
                    activeOpacity={0.7}
                    disabled={loading}
                  >
                    <Text style={styles.signupLink}>Sign Up</Text>
                  </TouchableOpacity>
                </View>

                {/* Demo Info (remove in production) */}
                <View style={styles.demoInfo}>
                  <Text style={styles.demoInfoText}>
                    Demo: Enter any valid Zimbabwe number and 4-digit PIN
                  </Text>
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
  safeArea: {
    flex: 1,
    backgroundColor: "#0136c0",
  },
  container: {
    flex: 1,
  },
  background: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
  },
  contentContainer: {
    flex: 1,
    justifyContent: "center",
    minHeight: height - (StatusBar.currentHeight || 0),
    paddingBottom: 40,
  },
  logoContainer: {
    alignItems: "center",
    paddingTop: height * 0.05,
    paddingBottom: height * 0.03,
  },
  logo: {
    width: width * 0.3,
    height: width * 0.3,
    marginBottom: 16,
  },
  welcomeText: {
    fontSize: 26,
    fontWeight: "700",
    fontFamily: Platform.select({ ios: "System", android: "Roboto" }),
    color: "#ffffff",
    marginBottom: 6,
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
    letterSpacing: 0.36,
    includeFontPadding: false,
  },
  subText: {
    fontSize: 16,
    color: "rgba(255,255,255,0.9)",
    fontWeight: "500",
    fontFamily: Platform.select({ ios: "System", android: "Roboto" }),
    textShadowColor: "rgba(0, 0, 0, 0.1)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
    includeFontPadding: false,
  },
  formContainer: {
    paddingHorizontal: width * 0.08,
    width: "100%",
    maxWidth: 500,
    alignSelf: "center",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 10,
    paddingHorizontal: 16,
    marginBottom: 16,
    height: 56,
    borderWidth: 0.5,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    height: "100%",
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "500",
    letterSpacing: 0.5,
    paddingVertical: 0,
    includeFontPadding: false,
  },
  visibilityToggle: {
    padding: 8,
  },
  pinIndicator: {
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  pinIndicatorText: {
    fontSize: 12,
    fontWeight: "500",
    fontFamily: Platform.select({ ios: "System", android: "Roboto" }),
    includeFontPadding: false,
  },
  pinIndicatorValid: {
    color: "#4CAF50",
  },
  pinIndicatorInvalid: {
    color: "rgba(255,255,255,0.6)",
  },
  forgotPassword: {
    alignItems: "flex-end",
    marginBottom: 16,
  },
  forgotPasswordText: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 15,
    fontWeight: "500",
    fontFamily: Platform.select({ ios: "System", android: "Roboto" }),
    textDecorationLine: "underline",
    textShadowColor: "rgba(0, 0, 0, 0.1)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
    includeFontPadding: false,
  },
  loginButton: {
    width: "100%",
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 16,
    marginBottom: 24,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonGradient: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: "#0136c0",
    fontSize: 17,
    fontWeight: "600",
    fontFamily: Platform.select({ ios: "System", android: "Roboto" }),
    letterSpacing: 0.5,
    includeFontPadding: false,
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 8,
  },
  signupText: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 15,
    fontWeight: "500",
    fontFamily: Platform.select({ ios: "System", android: "Roboto" }),
    includeFontPadding: false,
  },
  signupLink: {
    color: "#ffffff",
    fontWeight: "600",
    fontSize: 15,
    textDecorationLine: "underline",
    fontFamily: Platform.select({ ios: "System", android: "Roboto" }),
    includeFontPadding: false,
  },
  demoInfo: {
    marginTop: 20,
    padding: 12,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: "#FFA000",
  },
  demoInfoText: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 12,
    fontWeight: "500",
    fontFamily: Platform.select({ ios: "System", android: "Roboto" }),
    textAlign: "center",
    includeFontPadding: false,
  },
});

export default LoginScreen;
