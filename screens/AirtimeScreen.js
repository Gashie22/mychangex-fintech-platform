// screens/AirtimeScreen.js
import React, { useState, useEffect } from "react";
import {
  SafeAreaView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  StatusBar,
  Platform,
  TextInput,
  Alert,
  ActivityIndicator,
  Dimensions,
  Modal,
  Image,
  Pressable,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { getUserSession, getUserProfile } from "./supabase";

// --- PayNow Service Imports ---
import {
  buyAirtimeWithPaynow,
  pollPaynowStatus,
} from "../services/paynowService";

const { width, height } = Dimensions.get("window");

// UI Constants
const PRIMARY_BLUE = "#0136c0";
const WHITE = "#ffffff";
const DARK_TEXT = "#1A1A1A";
const LIGHT_TEXT = "#666666";
const CARD_BG = "#ffffff";
const CARD_BORDER = "#eaeaea";
const SUCCESS_GREEN = "#00C853";
const ERROR_RED = "#FF5252";
const BACKGROUND_COLOR = "#f8f9fa";
const LIGHT_BLUE = "#f5f8ff";

// Network colors
const ECONET_COLOR = "#0077FF";
const NETONE_COLOR = "#FF9800";
const TELECEL_COLOR = "#FF5252";

// Assets
const econetLogo = require("../assets/econet-wireless-logo.png");
const netoneLogo = require("../assets/netone.png");
const telecelLogo = require("../assets/telecel-zimbabwe-logo.png");

const AirtimeScreen = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState(null);
  const [balance, setBalance] = useState(0);
  const [selectedNetwork, setSelectedNetwork] = useState(null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [airtimeAmount, setAirtimeAmount] = useState("");
  const [customAmount, setCustomAmount] = useState("");
  const [isPaymentModalVisible, setIsPaymentModalVisible] = useState(false);
  const [userPhoneNumber, setUserPhoneNumber] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  // PayNow State
  const [processingPayment, setProcessingPayment] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState(null);
  const [pollMessage, setPollMessage] = useState("");

  const networks = [
    {
      id: "econet",
      name: "Econet",
      color: ECONET_COLOR,
      icon: econetLogo,
      description: "Econet Wireless Zimbabwe",
      prefix: "077, 078",
      quickAmounts: [0.5, 1, 2, 5, 10, 20],
    },
    {
      id: "netone",
      name: "NetOne",
      color: NETONE_COLOR,
      icon: netoneLogo,
      description: "NetOne Cellular",
      prefix: "071",
      quickAmounts: [0.5, 1, 2, 5, 10, 20],
    },
    {
      id: "telecel",
      name: "Telecel",
      color: TELECEL_COLOR,
      icon: telecelLogo,
      description: "Telecel Zimbabwe",
      prefix: "073",
      quickAmounts: [0.5, 1, 2, 5, 10, 20],
    },
  ];

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      setLoading(true);
      const sessionResult = await getUserSession();
      if (!sessionResult.success || !sessionResult.user) {
        Alert.alert("Session Expired", "Please login again.", [
          { text: "OK", onPress: () => navigation.navigate("Login") },
        ]);
        return;
      }
      setUserData(sessionResult.user);
      setUserPhoneNumber(sessionResult.user.phone || "");
      const profileResult = await getUserProfile(sessionResult.user.id);
      if (profileResult.success) setBalance(profileResult.data.balance || 0);
    } catch (error) {
      console.error("Error loading user data:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const getMethodLabel = (phone) => {
    const cleaned = phone.replace(/\D/g, "");
    if (cleaned.includes("77") || cleaned.includes("78")) return "EcoCash";
    if (cleaned.includes("71")) return "OneMoney";
    if (cleaned.includes("73")) return "TeleCash";
    return "Mobile Money";
  };

  const formatPhoneNumber = (number) => {
    const cleaned = number.replace(/\D/g, "");
    if (cleaned.length === 9) return `+263 ${cleaned}`;
    if (cleaned.length === 10) return `+263 ${cleaned.slice(1)}`;
    return number;
  };

  const formatCurrency = (amount) => `$${parseFloat(amount).toFixed(2)}`;

  const resetForm = () => {
    setIsPaymentModalVisible(false);
    setSelectedNetwork(null);
    setAirtimeAmount("");
    setCustomAmount("");
    setPhoneNumber("");
    setPaymentStatus(null);
    setPollMessage("");
  };

  const confirmPurchase = async () => {
    setProcessingPayment(true);
    setPaymentStatus("initiating");
    setPollMessage("Initiating external payment...");

    const amount = parseFloat(customAmount || airtimeAmount);

    try {
      const { pollUrl, reference } = await buyAirtimeWithPaynow({
        amount,
        recipientPhone: phoneNumber,
        payerPhone: userPhoneNumber || phoneNumber,
        payerEmail: userData?.email || "customer@mychangex.co.zw",
        network: selectedNetwork.name,
      });

      setPaymentStatus("polling");
      const methodLabel = getMethodLabel(userPhoneNumber || phoneNumber);
      setPollMessage(
        `Please confirm the $${amount.toFixed(2)} prompt on your ${methodLabel} phone...`,
      );

      const { success, status } = await pollPaynowStatus(pollUrl, 15, 5000);

      if (success) {
        setPaymentStatus("paid");
        Alert.alert(
          "✅ Airtime Sent!",
          `Transaction successful.\nRef: ${reference}`,
          [{ text: "Finish", onPress: resetForm }],
        );
      } else {
        setPaymentStatus("failed");
        setPollMessage(
          status === "timeout" ? "Request timed out." : "Payment failed.",
        );
      }
    } catch (error) {
      setPaymentStatus("failed");
      Alert.alert("Payment Error", error.message);
    } finally {
      setProcessingPayment(false);
    }
  };

  const handleBuyAirtime = () => {
    if (!selectedNetwork)
      return Alert.alert("Error", "Please select a network.");
    const amount = parseFloat(customAmount || airtimeAmount);

    // Updated minimum check to 0.10
    if (isNaN(amount) || amount < 0.1) {
      return Alert.alert("Error", "Minimum airtime purchase is $0.10.");
    }

    setIsPaymentModalVisible(true);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={PRIMARY_BLUE} />
        <Text style={styles.loadingText}>Loading Airtime Services...</Text>
      </View>
    );
  }

  return (
    <View style={styles.background}>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={DARK_TEXT} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Buy Airtime</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadUserData();
              }}
              tintColor={PRIMARY_BLUE}
            />
          }
        >
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select Network</Text>
            <View style={styles.networksContainer}>
              {networks.map((network) => (
                <TouchableOpacity
                  key={network.id}
                  style={[
                    styles.card,
                    styles.networkCard,
                    selectedNetwork?.id === network.id &&
                      styles.networkCardSelected,
                  ]}
                  onPress={() => {
                    setSelectedNetwork(network);
                    setPhoneNumber(userPhoneNumber);
                  }}
                >
                  <View style={styles.networkContent}>
                    <View style={styles.networkHeader}>
                      <View
                        style={[
                          styles.networkIconContainer,
                          { backgroundColor: `${network.color}15` },
                        ]}
                      >
                        <Image
                          source={network.icon}
                          style={styles.networkImage}
                          resizeMode="contain"
                        />
                      </View>
                      <View style={styles.networkInfo}>
                        <Text
                          style={[
                            styles.networkName,
                            selectedNetwork?.id === network.id &&
                              styles.networkNameSelected,
                          ]}
                        >
                          {network.name}
                        </Text>
                        <Text style={styles.networkDescription}>
                          {network.prefix} numbers
                        </Text>
                      </View>
                      {selectedNetwork?.id === network.id && (
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color={PRIMARY_BLUE}
                        />
                      )}
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {selectedNetwork && (
            <View style={[styles.card, styles.inputCard]}>
              <Text style={styles.inputLabel}>Recipient Number</Text>
              <View style={styles.phoneInputContainer}>
                <View style={styles.phoneInputWrapper}>
                  <TextInput
                    style={styles.phoneInput}
                    placeholder={`e.g. 0771234567`}
                    value={phoneNumber}
                    onChangeText={setPhoneNumber}
                    keyboardType="phone-pad"
                  />
                </View>
                <TouchableOpacity
                  onPress={() => setPhoneNumber(userPhoneNumber)}
                  style={styles.useMyNumberButton}
                >
                  <Text style={styles.useMyNumberText}>Self</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {selectedNetwork && phoneNumber !== "" && (
            <View style={[styles.card, styles.amountsCard]}>
              <Text style={styles.amountsTitle}>Select Amount (USD)</Text>
              <View style={styles.amountsGrid}>
                {selectedNetwork.quickAmounts.map((amount) => (
                  <TouchableOpacity
                    key={amount}
                    style={[
                      styles.amountButton,
                      airtimeAmount === amount.toString() &&
                        styles.amountButtonSelected,
                    ]}
                    onPress={() => {
                      setAirtimeAmount(amount.toString());
                      setCustomAmount("");
                    }}
                  >
                    <Text
                      style={[
                        styles.amountButtonText,
                        airtimeAmount === amount.toString() &&
                          styles.amountButtonTextSelected,
                      ]}
                    >
                      ${amount}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.customAmountWrapper}>
                <Text style={styles.currencySymbol}>$</Text>
                <TextInput
                  style={styles.customAmountInput}
                  placeholder="Enter other amount"
                  value={customAmount}
                  onChangeText={(val) => {
                    setCustomAmount(val);
                    setAirtimeAmount("");
                  }}
                  keyboardType="decimal-pad"
                />
              </View>
              <Text style={styles.hintText}>Minimum: $0.10</Text>
            </View>
          )}

          {selectedNetwork && (airtimeAmount || customAmount) && (
            <TouchableOpacity
              style={styles.buyButton}
              onPress={handleBuyAirtime}
            >
              <LinearGradient
                colors={[SUCCESS_GREEN, "#00E676"]}
                style={styles.buyButtonGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <Ionicons name="flash" size={20} color={WHITE} />
                <Text style={styles.buyButtonText}>Purchase Airtime</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </ScrollView>

        <Modal
          visible={isPaymentModalVisible}
          transparent
          animationType="slide"
        >
          <View style={styles.modalOverlay}>
            <Pressable
              style={styles.modalBackdrop}
              onPress={() =>
                !processingPayment && setIsPaymentModalVisible(false)
              }
            />
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={styles.modalTitleContainer}>
                  <Ionicons
                    name="card-outline"
                    size={24}
                    color={PRIMARY_BLUE}
                  />
                  <Text style={styles.modalTitle}>Confirm Order</Text>
                </View>
                {!processingPayment && (
                  <TouchableOpacity
                    onPress={() => setIsPaymentModalVisible(false)}
                  >
                    <Ionicons name="close" size={24} color={LIGHT_TEXT} />
                  </TouchableOpacity>
                )}
              </View>

              {paymentStatus && (
                <View
                  style={[
                    styles.statusBanner,
                    paymentStatus === "paid" && styles.statusBannerSuccess,
                    paymentStatus === "failed" && styles.statusBannerError,
                    (paymentStatus === "initiating" ||
                      paymentStatus === "polling") &&
                      styles.statusBannerPending,
                  ]}
                >
                  {(paymentStatus === "initiating" ||
                    paymentStatus === "polling") && (
                    <ActivityIndicator
                      size="small"
                      color={PRIMARY_BLUE}
                      style={{ marginRight: 10 }}
                    />
                  )}
                  <Text
                    style={[
                      styles.statusBannerText,
                      paymentStatus === "paid" && { color: SUCCESS_GREEN },
                      paymentStatus === "failed" && { color: ERROR_RED },
                    ]}
                  >
                    {pollMessage || paymentStatus}
                  </Text>
                </View>
              )}

              <View style={styles.confirmationDetails}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Recipient:</Text>
                  <Text style={styles.detailValue}>
                    {formatPhoneNumber(phoneNumber)}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Network:</Text>
                  <Text style={styles.detailValue}>
                    {selectedNetwork?.name}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Total cost:</Text>
                  <Text style={styles.detailValue}>
                    {formatCurrency(customAmount || airtimeAmount)}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Payment via:</Text>
                  <Text style={styles.detailValue}>
                    {getMethodLabel(userPhoneNumber || phoneNumber)} (External)
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={[
                  styles.confirmButton,
                  processingPayment && styles.confirmButtonDisabled,
                ]}
                onPress={confirmPurchase}
                disabled={processingPayment}
              >
                <LinearGradient
                  colors={[SUCCESS_GREEN, "#00E676"]}
                  style={styles.confirmButtonGradient}
                >
                  {processingPayment ? (
                    <ActivityIndicator color={WHITE} />
                  ) : (
                    <Text style={styles.confirmButtonText}>Confirm & Pay</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: BACKGROUND_COLOR },
  safeArea: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { color: DARK_TEXT, fontSize: 16, marginTop: 16 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: CARD_BORDER,
    backgroundColor: WHITE,
  },
  headerTitle: { color: DARK_TEXT, fontSize: 20, fontWeight: "700" },
  headerSpacer: { width: 40 },
  backButton: { padding: 8 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  card: {
    backgroundColor: CARD_BG,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    marginBottom: 16,
  },
  section: { marginBottom: 24 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: DARK_TEXT,
    marginBottom: 16,
  },
  networksContainer: { gap: 12 },
  networkCard: { padding: 16 },
  networkCardSelected: { borderColor: PRIMARY_BLUE, borderWidth: 2 },
  networkHeader: { flexDirection: "row", alignItems: "center" },
  networkIconContainer: {
    width: 45,
    height: 45,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  networkImage: { width: 30, height: 30 },
  networkInfo: { flex: 1 },
  networkName: { fontSize: 16, fontWeight: "600" },
  networkNameSelected: { color: PRIMARY_BLUE },
  networkDescription: { fontSize: 12, color: LIGHT_TEXT },
  inputCard: { padding: 20 },
  inputLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: DARK_TEXT,
    marginBottom: 12,
  },
  phoneInputContainer: { flexDirection: "row", alignItems: "center", gap: 10 },
  phoneInputWrapper: {
    flex: 1,
    backgroundColor: "#f9f9f9",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  phoneInput: { padding: 14, fontSize: 16 },
  useMyNumberButton: {
    backgroundColor: LIGHT_BLUE,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  useMyNumberText: { color: PRIMARY_BLUE, fontWeight: "700" },
  amountsCard: { padding: 20 },
  amountsTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: DARK_TEXT,
    marginBottom: 16,
  },
  amountsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  amountButton: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    paddingVertical: 12,
    paddingHorizontal: 16,
    minWidth: 70,
    alignItems: "center",
  },
  amountButtonSelected: {
    backgroundColor: LIGHT_BLUE,
    borderColor: PRIMARY_BLUE,
  },
  amountButtonText: { fontWeight: "600" },
  amountButtonTextSelected: { color: PRIMARY_BLUE },
  customAmountWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f9f9f9",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ddd",
    paddingHorizontal: 15,
  },
  currencySymbol: { fontSize: 16, fontWeight: "700", marginRight: 5 },
  customAmountInput: { flex: 1, paddingVertical: 14 },
  hintText: {
    fontSize: 12,
    color: LIGHT_TEXT,
    marginTop: 8,
    fontStyle: "italic",
  },
  buyButton: { borderRadius: 16, overflow: "hidden" },
  buyButtonGradient: {
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  buyButtonText: { color: WHITE, fontSize: 18, fontWeight: "700" },
  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  modalContent: {
    backgroundColor: WHITE,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 24,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitleContainer: { flexDirection: "row", alignItems: "center", gap: 10 },
  modalTitle: { fontSize: 20, fontWeight: "700", color: PRIMARY_BLUE },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
  },
  statusBannerPending: {
    backgroundColor: "#EEF2FF",
    borderWidth: 1,
    borderColor: "#C7D2FE",
  },
  statusBannerSuccess: {
    backgroundColor: "#F0FFF4",
    borderWidth: 1,
    borderColor: "#86EFAC",
  },
  statusBannerError: {
    backgroundColor: "#FFF5F5",
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },
  statusBannerText: { flex: 1, fontSize: 13, fontWeight: "600" },
  confirmationDetails: { marginBottom: 20 },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  detailLabel: { color: LIGHT_TEXT },
  detailValue: { fontWeight: "600" },
  confirmButton: { borderRadius: 12, overflow: "hidden" },
  confirmButtonGradient: { padding: 18, alignItems: "center" },
  confirmButtonDisabled: { opacity: 0.6 },
  confirmButtonText: { color: WHITE, fontWeight: "700", fontSize: 16 },
});

export default AirtimeScreen;
