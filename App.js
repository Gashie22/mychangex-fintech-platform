import React, { useEffect, useState, useRef } from "react";
import { View, ActivityIndicator, Text, Image, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import * as Notifications from "expo-notifications";

// --- Supabase & Services ---
import {
  supabase,
  isAuthenticated,
  testSupabaseConnection,
} from "./screens/supabase";
import { NotificationService } from "./screens/services/notificationService";

// --- Screen Imports ---
import HomeScreen from "./screens/HomeScreen";
import LoginScreen from "./screens/LoginScreen";
import ProfileScreen from "./screens/ProfileScreen";
import NotificationsScreen from "./screens/NotificationsScreen";
import UtilitiesScreen from "./screens/UtilitiesScreen";
import SignupScreen from "./screens/SignUpScreen";
import UserTypeScreen from "./screens/UserTypeScreen";
import VendorSignup from "./screens/VendorSignup";
import CustomerSignup from "./screens/CustomerSignup";
import PasswordScreen from "./screens/PasswordScreen";
import SpendCard from "./screens/SpendCard";
import AirtimeScreen from "./screens/AirtimeScreen";
import SendScreen from "./screens/SendScreen";
import TransactionHistory from "./screens/TransactionHistory";
import RecieveScreen from "./screens/RecieveScreen";
import SuccessPay from "./screens/SuccessPay";
import EconetScreen from "./screens/EconetScreen";
import MyChangeXScreen from "./screens/MyChangeXScreen";
import OmariScreen from "./screens/OmariScreen";
import OneMoneyScreen from "./screens/OneMoneyScreen";
import PayNowScreen from "./screens/PayNowScreen";
import OTPVerificationScreen from "./screens/OTPVerificationScreen";
import CouponTransactionsScreen from "./screens/CouponTransactionsScreen";

const Stack = createNativeStackNavigator();

// --- Constants ---
const PRIMARY_BLUE = "#0136c0";
const BACKGROUND_COLOR = "#f8f9fa";
const LIGHT_TEXT = "#666666";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Global state for refreshing Home screen
  const [homeRefreshTrigger, setHomeRefreshTrigger] = useState(0);
  const [lastTransaction, setLastTransaction] = useState(null);

  const navigationRef = useRef(null);

  useEffect(() => {
    // 1. Initial Launch Logic
    initializeApp();

    // 2. Auth State Listener
    // We listen for SIGNED_IN and SIGNED_OUT to swap the UI automatically
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      console.log(`🔐 Auth Event: ${event}`);
      if (session?.user) {
        setUser(session.user);
      } else {
        setUser(null);
      }
    });

    // 3. Notification Listeners
    const cleanupNotifications = setupGlobalNotificationListeners();

    return () => {
      if (cleanupNotifications) cleanupNotifications();
      subscription.unsubscribe();
    };
  }, []);

  const initializeApp = async () => {
    try {
      await testSupabaseConnection();
      const authResult = await isAuthenticated();

      if (authResult.success && authResult.authenticated) {
        setUser(authResult.user);

        // Register for push tokens
        const token = await NotificationService.registerForPushNotifications();
        if (token) {
          await NotificationService.savePushToken(authResult.user.id, token);
        }
      }
    } catch (error) {
      console.error("❌ Initialization failed:", error);
    } finally {
      setLoading(false);
    }
  };

  const setupGlobalNotificationListeners = () => {
    NotificationService.setupNotificationChannels();

    const receivedSub = Notifications.addNotificationReceivedListener(
      (notification) => {
        const { title, body, data } = notification.request.content;

        const newNotif = {
          id: `push_${Date.now()}`,
          type: data.type || "system",
          title: title || "Notification",
          message: body || "",
          amount: data.amount ? parseFloat(data.amount) : null,
          timestamp: new Date().toISOString(),
          read: false,
        };

        setNotifications((prev) => [newNotif, ...prev]);
        setUnreadCount((prev) => prev + 1);

        if (data.type?.includes("transaction")) {
          setLastTransaction({ type: data.type, amount: data.amount });
          setHomeRefreshTrigger((prev) => prev + 1);
        }
      },
    );

    const responseSub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const { data } = response.notification.request.content;
        if (navigationRef.current?.isReady()) {
          const target =
            data.screen ||
            (data.type?.includes("transaction") ? "Notifications" : "Home");
          navigationRef.current.navigate(target);
        }
      },
    );

    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.logoBorderContainer}>
          <Image
            source={require("./assets/logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <ActivityIndicator
          size="large"
          color={PRIMARY_BLUE}
          style={styles.spinner}
        />
        <Text style={styles.loadingText}>Loading MyChangeX...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          // ✅ AUTHENTICATED FLOW
          <Stack.Group>
            <Stack.Screen name="Home">
              {(props) => (
                <HomeScreen
                  {...props}
                  unreadCount={unreadCount}
                  homeRefreshTrigger={homeRefreshTrigger}
                  lastTransaction={lastTransaction}
                  setHomeRefreshTrigger={setHomeRefreshTrigger}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="Notifications">
              {(props) => (
                <NotificationsScreen
                  {...props}
                  notifications={notifications}
                  setNotifications={setNotifications}
                  setUnreadCount={setUnreadCount}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="Airtime" component={AirtimeScreen} />
            <Stack.Screen name="PayNow" component={PayNowScreen} />
            <Stack.Screen name="SpendCard" component={SpendCard} />
            <Stack.Screen name="Send" component={SendScreen} />
            <Stack.Screen name="Recieve" component={RecieveScreen} />
            <Stack.Screen name="Utilities" component={UtilitiesScreen} />
            <Stack.Screen name="Econet" component={EconetScreen} />
            <Stack.Screen name="Omari" component={OmariScreen} />
            <Stack.Screen name="OneMoney" component={OneMoneyScreen} />
            <Stack.Screen name="MyChangeX" component={MyChangeXScreen} />
            <Stack.Screen
              name="TransactionHistory"
              component={TransactionHistory}
            />
            <Stack.Screen
              name="CouponTransaction"
              component={CouponTransactionsScreen}
            />
            <Stack.Screen name="SuccessPay" component={SuccessPay} />
            <Stack.Screen name="Profile" component={ProfileScreen} />

            {/* CRITICAL: Include Auth screens as fallbacks to prevent the "Login was not handled" error */}
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Signup" component={SignupScreen} />
          </Stack.Group>
        ) : (
          // ❌ GUEST FLOW
          <Stack.Group>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Signup" component={SignupScreen} />
            <Stack.Screen name="UserType" component={UserTypeScreen} />
            <Stack.Screen name="VendorSignup" component={VendorSignup} />
            <Stack.Screen name="CustomerSignup" component={CustomerSignup} />
            <Stack.Screen name="Password" component={PasswordScreen} />
            <Stack.Screen
              name="OTPVerification"
              component={OTPVerificationScreen}
            />
          </Stack.Group>
        )}
      </Stack.Navigator>
      <StatusBar style="auto" />
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: BACKGROUND_COLOR,
  },
  logoBorderContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: PRIMARY_BLUE,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 30,
    padding: 16,
  },
  logo: { width: 80, height: 80 },
  spinner: { marginBottom: 20 },
  loadingText: { color: LIGHT_TEXT, fontSize: 16, fontWeight: "500" },
});
