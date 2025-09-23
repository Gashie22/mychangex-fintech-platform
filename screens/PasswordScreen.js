import React, { useState, useLayoutEffect } from "react";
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
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialIcons } from "@expo/vector-icons";
import { sendPasswordResetOTP, formatZimbabwePhone, testSupabaseConnection } from "./supabase";

const { width, height } = Dimensions.get("window");

const PasswordScreen = () => {
  const navigation = useNavigation();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [loading, setLoading] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, []);

  const handlePhoneChange = (text) => {
    // This allows backspacing correctly on the formatted number
    if (text.length < phoneNumber.length) {
      setPhoneNumber(text);
      return;
    }
    
    const cleaned = text.replace(/\D/g, "");
    const formatted = formatPhoneDisplay(cleaned);
    setPhoneNumber(formatted);
  };

  const formatPhoneDisplay = (text) => {
    const cleaned = text.replace(/\D/g, "");
    
    // Don't allow more than 12 digits (263784739341)
    if (cleaned.length > 12) return phoneNumber;
    
    if (cleaned.length <= 3) {
      return cleaned;
    } else if (cleaned.length <= 6) {
      return `${cleaned.slice(0, 3)} ${cleaned.slice(3)}`;
    } else if (cleaned.length <= 9) {
      return `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6)}`;
    } else {
      return `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6, 9)} ${cleaned.slice(9)}`;
    }
  };

  const validatePhoneNumber = (phone) => {
    const cleaned = phone.replace(/\D/g, "");
    
    if (cleaned.length === 9 && cleaned.startsWith("7")) return true;
    if (cleaned.length === 10 && cleaned.startsWith("07")) return true;
    if (cleaned.length === 12 && cleaned.startsWith("2637")) return true;
    
    return false;
  };

  const handleSendOTP = async () => {
    const cleanedPhoneNumber = phoneNumber.replace(/\D/g, "");

    if (!validatePhoneNumber(cleanedPhoneNumber)) {
      Alert.alert(
        "Invalid Phone Number",
        "Please enter a valid Zimbabwe mobile number\n\nExamples:\n• 078 473 9341\n• 784 739 341\n• 263 78 473 9341"
      );
      return;
    }

    setLoading(true);

    try {
      // Test Supabase connection first
      const connectionTest = await testSupabaseConnection();
      if (!connectionTest) {
        Alert.alert("Connection Error", "Unable to connect to server. Please check your internet connection.");
        return;
      }

      const formattedPhone = formatZimbabwePhone(cleanedPhoneNumber);
      
      console.log('Attempting to send password reset OTP to:', formattedPhone);

      // Send OTP for password reset
      const result = await sendPasswordResetOTP(formattedPhone);
      
      console.log('Password reset OTP result:', result);

      if (result.success) {
        // Success - OTP sent, navigate to OTP verification for password reset
        Alert.alert(
          "Success", 
          result.message || "Verification code sent successfully!",
          [
            { 
              text: "Continue", 
              onPress: () => {
                navigation.navigate("OTPVerification", {
                  phoneNumber: formattedPhone,
                  isPasswordReset: true, // Important flag for OTP screen
                });
              }
            }
          ]
        );
      } else {
        console.error("Password reset error:", result);
        
        // Check if the error is because user doesn't exist
        if (result.error === 'USER_NOT_FOUND' || result.error?.includes('not found') || result.error?.includes('not registered')) {
          Alert.alert(
            "Account Not Found",
            result.message || "This phone number is not registered. Please sign up for a new account.",
            [
              { 
                text: "Sign Up", 
                onPress: () => navigation.navigate("Signup", { preFilledPhone: phoneNumber }) 
              },
              { text: "Try Again", style: "cancel", onPress: () => setPhoneNumber("") }
            ]
          );
        } else if (result.error === 'USER_ALREADY_EXISTS') {
          // This shouldn't happen for password reset, but handle it just in case
          Alert.alert(
            "Already Registered",
            result.message || "This phone number is already registered. Please login instead.",
            [
              { text: "Login", onPress: () => navigation.navigate("Login", { preFilledPhone: phoneNumber }) },
              { text: "OK", style: "cancel" }
            ]
          );
        } else {
          // Generic error
          Alert.alert(
            "Error",
            result.error || result.message || "Failed to send verification code. Please try again."
          );
        }
      }
    } catch (error) {
      console.error("Forgot password flow error:", error);
      Alert.alert(
        "Error", 
        "Something went wrong. Please check your internet connection and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleTestConnection = async () => {
    setLoading(true);
    try {
      const result = await testSupabaseConnection();
      Alert.alert(
        "Connection Test", 
        result ? "Connected to server successfully!" : "Failed to connect to server."
      );
    } catch (error) {
      Alert.alert("Error", "Connection test failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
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
      <SafeAreaView style={styles.safeArea}>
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
              {/* Logo Section */}
              <View style={styles.logoContainer}>
                <Image
                  source={require("../assets/logo.png")}
                  style={styles.logo}
                  resizeMode="contain"
                />
                <Text style={styles.welcomeText}>Reset PIN</Text>
                <Text style={styles.subText}>
                  Enter your registered phone number{"\n"}to reset your 4-digit PIN
                </Text>
              </View>

              {/* Form Section */}
              <View style={styles.formContainer}>
                <View style={styles.inputContainer}>
                  <MaterialIcons
                    name="phone"
                    size={22}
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
                    returnKeyType="done"
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    onSubmitEditing={handleSendOTP}
                    editable={!loading}
                  />
                </View>

                <TouchableOpacity
                  style={[
                    styles.sendOtpButton,
                    loading && styles.buttonDisabled,
                    !phoneNumber.replace(/\D/g, "") && styles.buttonDisabled,
                  ]}
                  onPress={handleSendOTP}
                  activeOpacity={0.9}
                  disabled={loading || !phoneNumber.replace(/\D/g, "")}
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
                      <Text style={styles.buttonText}>Send Verification Code</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                {/* Debug button - remove in production */}
                {__DEV__ && (
                  <TouchableOpacity
                    style={[styles.debugButton, loading && styles.buttonDisabled]}
                    onPress={handleTestConnection}
                    disabled={loading}
                  >
                    <Text style={styles.debugButtonText}>Test Connection</Text>
                  </TouchableOpacity>
                )}

                <View style={styles.backToLoginContainer}>
                  <Text style={styles.rememberText}>Remember your PIN? </Text>
                  <TouchableOpacity
                    onPress={() => navigation.navigate("Login")}
                    activeOpacity={0.7}
                    disabled={loading}
                  >
                    <Text style={styles.backToLoginText}>Login instead</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Info Section */}
              <View style={styles.infoContainer}>
                <MaterialIcons name="info" size={16} color="rgba(255,255,255,0.7)" />
                <Text style={styles.infoText}>
                  You'll receive a 6-digit verification code via SMS
                </Text>
              </View>

              {/* Instructions */}
              <View style={styles.instructionsContainer}>
                <Text style={styles.instructionsTitle}>How to reset your PIN:</Text>
                <View style={styles.instructionStep}>
                  <Text style={styles.instructionNumber}>1</Text>
                  <Text style={styles.instructionText}>Enter your registered phone number</Text>
                </View>
                <View style={styles.instructionStep}>
                  <Text style={styles.instructionNumber}>2</Text>
                  <Text style={styles.instructionText}>Check your SMS for the 6-digit code</Text>
                </View>
                <View style={styles.instructionStep}>
                  <Text style={styles.instructionNumber}>3</Text>
                  <Text style={styles.instructionText}>Enter the code and set your new PIN</Text>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "transparent",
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
    paddingBottom: 20,
  },
  logoContainer: {
    alignItems: "center",
    paddingTop: height * 0.05,
    paddingBottom: height * 0.04,
  },
  logo: {
    width: width * 0.3,
    height: width * 0.3,
    marginBottom: 20,
  },
  welcomeText: {
    fontSize: 26,
    fontWeight: "700",
    fontFamily: Platform.select({ ios: "System", android: "Roboto" }),
    color: "#ffffff",
    marginBottom: 8,
    textAlign: "center",
  },
  subText: {
    fontSize: 16,
    color: "rgba(255,255,255,0.9)",
    fontWeight: "500",
    fontFamily: Platform.select({ ios: "System", android: "Roboto" }),
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 22,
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
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 20,
    height: 56,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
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
  },
  sendOtpButton: {
    width: "100%",
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 16,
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
  },
  debugButton: {
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  debugButtonText: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 14,
    fontWeight: "500",
  },
  backToLoginContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
  },
  rememberText: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 15,
    fontWeight: "500",
  },
  backToLoginText: {
    color: "#ffffff",
    fontWeight: "600",
    fontSize: 15,
    textDecorationLine: "underline",
  },
  infoContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 25,
    paddingHorizontal: 40,
  },
  infoText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 14,
    marginLeft: 8,
    textAlign: "center",
    fontStyle: "italic",
  },
  instructionsContainer: {
    marginTop: 30,
    paddingHorizontal: 40,
  },
  instructionsTitle: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 15,
    textAlign: "center",
  },
  instructionStep: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  instructionNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    color: "#ffffff",
    textAlign: "center",
    lineHeight: 24,
    fontWeight: "600",
    marginRight: 12,
  },
  instructionText: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 14,
    flex: 1,
  },
});

export default PasswordScreen;