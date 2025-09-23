import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { verifyOTP, sendOTP, sendPasswordResetOTP } from './supabase';

const { width, height } = Dimensions.get('window');

const OTPVerificationScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { phoneNumber, signupData, isPasswordReset } = route.params || {};
  
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [showUserExistsModal, setShowUserExistsModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  
  const inputRefs = useRef([]);
  const hiddenInputRef = useRef(null);

  useEffect(() => {
    // Start countdown timer
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setCanResend(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Focus the hidden input when component mounts to trigger iOS autofill
  useEffect(() => {
    if (Platform.OS === 'ios') {
      setTimeout(() => {
        hiddenInputRef.current?.focus();
      }, 500);
    }
  }, []);

  // Handle autofill from SMS
  const handleAutoFill = (text) => {
    console.log('Autofill text received:', text);
    
    // Remove any non-digit characters
    const cleanedText = text.replace(/[^0-9]/g, '');
    
    if (cleanedText.length === 6) {
      console.log('Processing 6-digit OTP:', cleanedText);
      
      // Create array of individual digits
      const otpArray = cleanedText.split('');
      setOtp(otpArray);
      
      // Auto-verify after autofill
      setTimeout(() => {
        handleVerifyOTP();
      }, 500);
    }
  };

  const handleOtpChange = (value, index) => {
    // If user pastes multiple digits into first input
    if (value.length > 1 && index === 0) {
      handleAutoFill(value);
      return;
    }

    const newOtp = [...otp];
    newOtp[index] = value.replace(/[^0-9]/g, '');
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      setTimeout(() => {
        inputRefs.current[index + 1]?.focus();
      }, 10);
    }
    
    // Auto-submit when last digit is entered
    if (value && index === 5) {
      const otpString = newOtp.join('');
      if (otpString.length === 6) {
        setTimeout(() => {
          handleVerifyOTP();
        }, 100);
      }
    }
  };

  const handleKeyPress = (e, index) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOTP = async () => {
    const otpString = otp.join('');
    
    if (otpString.length !== 6) {
      Alert.alert('Error', 'Please enter the complete 6-digit code');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    
    try {
      console.log('Verifying OTP for:', phoneNumber, 'isPasswordReset:', isPasswordReset);
      
      const result = await verifyOTP(phoneNumber, otpString, signupData);
      
      console.log('OTP verification result:', result);

      if (result.success) {
        if (signupData?.isSignup) {
          // Signup flow
          Alert.alert('Success', 'Account created successfully!', [
            { 
              text: 'Continue', 
              onPress: () => navigation.navigate('UserType', { 
                user: result.data.user,
                signupData: signupData 
              }) 
            }
          ]);
        } else if (isPasswordReset) {
          // Password reset flow
          Alert.alert('Success', 'Phone number verified successfully!', [
            { 
              text: 'Reset PIN', 
              onPress: () => navigation.navigate('ResetPIN', { 
                phoneNumber: phoneNumber,
                userId: result.data.user.id,
                session: result.data.session
              }) 
            }
          ]);
        } else {
          // Login flow
          Alert.alert('Success', 'Login successful!', [
            { 
              text: 'Continue', 
              onPress: () => navigation.navigate('UserType', { 
                user: result.data.user,
                session: result.data.session 
              }) 
            }
          ]);
        }
      } else {
        // Check if user already exists
        if (result.error === 'USER_ALREADY_EXISTS') {
          setShowUserExistsModal(true);
        } else {
          setErrorMessage(result.message || result.error || 'Invalid verification code');
          Alert.alert('Error', result.message || result.error || 'Invalid verification code');
        }
      }
    } catch (error) {
      console.error('OTP verification error:', error);
      setErrorMessage('Something went wrong. Please try again.');
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (!canResend) return;
    
    setResendLoading(true);
    setErrorMessage('');
    
    try {
      console.log('Resending OTP to:', phoneNumber, 'isPasswordReset:', isPasswordReset);
      
      let result;
      
      // Use the appropriate function based on the flow
      if (isPasswordReset) {
        result = await sendPasswordResetOTP(phoneNumber);
      } else {
        result = await sendOTP(phoneNumber, signupData?.isSignup || false);
      }
      
      console.log('Resend OTP result:', result);

      if (result.success) {
        Alert.alert('Success', result.message || 'Verification code sent successfully!');
        setCountdown(60);
        setCanResend(false);
        setOtp(['', '', '', '', '', '']);
        
        // Refocus for new OTP
        if (Platform.OS === 'ios') {
          setTimeout(() => {
            hiddenInputRef.current?.focus();
          }, 100);
        } else {
          setTimeout(() => {
            inputRefs.current[0]?.focus();
          }, 100);
        }
      } else {
        // Check if user already exists during resend
        if (result.error === 'USER_ALREADY_EXISTS') {
          setShowUserExistsModal(true);
        } else if (result.error === 'USER_NOT_FOUND') {
          setErrorMessage('Phone number not registered. Please sign up first.');
          Alert.alert('Error', 'Phone number not registered. Please sign up first.');
        } else {
          setErrorMessage(result.error || 'Failed to resend code');
          Alert.alert('Error', result.error || 'Failed to resend code');
        }
      }
    } catch (error) {
      console.error('Resend OTP error:', error);
      setErrorMessage('Failed to resend verification code');
      Alert.alert('Error', 'Failed to resend verification code');
    } finally {
      setResendLoading(false);
    }
  };

  const handleLoginRedirect = () => {
    setShowUserExistsModal(false);
    navigation.navigate('Login', { preFilledPhone: phoneNumber });
  };

  const handleSignupRedirect = () => {
    setShowUserExistsModal(false);
    navigation.navigate('Signup', { preFilledPhone: phoneNumber });
  };

  const handleCloseModal = () => {
    setShowUserExistsModal(false);
    // Clear OTP and reset form
    setOtp(['', '', '', '', '', '']);
    setTimeout(() => {
      if (inputRefs.current[0]) {
        inputRefs.current[0].focus();
      }
    }, 100);
  };

  const focusHiddenInput = () => {
    if (Platform.OS === 'ios') {
      hiddenInputRef.current?.focus();
    }
  };

  const getScreenTitle = () => {
    if (isPasswordReset) return 'Reset Your PIN';
    if (signupData?.isSignup) return 'Verify Your Account';
    return 'Verify Login';
  };

  const getScreenSubtitle = () => {
    if (isPasswordReset) return 'Enter the 6-digit code to reset your PIN';
    if (signupData?.isSignup) return 'Enter the 6-digit code to complete your registration';
    return 'Enter the 6-digit code to login to your account';
  };

  return (
    <LinearGradient
      colors={['#0136c0', '#0136c0']}
      style={styles.background}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
    >
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <View style={styles.contentContainer}>
          {/* Header */}
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            disabled={loading}
          >
            <MaterialIcons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>

          {/* Title Section */}
          <View style={styles.titleContainer}>
            <MaterialIcons 
              name={isPasswordReset ? "lock-reset" : "sms"} 
              size={60} 
              color="#ffffff" 
              style={styles.icon} 
            />
            <Text style={styles.title}>{getScreenTitle()}</Text>
            <Text style={styles.subtitle}>
              {getScreenSubtitle()}
            </Text>
            <Text style={styles.phoneNumberText}>
              Code sent to: {phoneNumber}
            </Text>
            
            {errorMessage ? (
              <View style={styles.errorContainer}>
                <MaterialIcons name="error" size={16} color="#FF6B6B" />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {Platform.OS === 'ios' && (
              <Text style={styles.autoFillHint}>
                Tap the code above your keyboard to autofill
              </Text>
            )}
          </View>

          {/* Hidden Input for Autofill */}
          <TextInput
            ref={hiddenInputRef}
            style={styles.hiddenInput}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            onChangeText={handleAutoFill}
            maxLength={6}
            value={otp.join('')}
          />

          {/* OTP Input Section */}
          <TouchableOpacity 
            style={styles.otpContainer}
            activeOpacity={1}
            onPress={focusHiddenInput}
            disabled={loading}
          >
            {otp.map((digit, index) => (
              <TextInput
                key={index}
                ref={(ref) => (inputRefs.current[index] = ref)}
                style={[
                  styles.otpInput,
                  digit && styles.otpInputFilled,
                  errorMessage && styles.otpInputError
                ]}
                value={digit}
                onChangeText={(value) => handleOtpChange(value, index)}
                onKeyPress={(e) => handleKeyPress(e, index)}
                onFocus={() => {
                  if (Platform.OS === 'ios') {
                    hiddenInputRef.current?.focus();
                  }
                }}
                keyboardType="numeric"
                maxLength={index === 0 ? 6 : 1}
                selectTextOnFocus
                textAlign="center"
                contextMenuHidden={true}
                caretHidden={true}
                editable={!loading}
              />
            ))}
          </TouchableOpacity>

          {/* Verify Button */}
          <TouchableOpacity
            style={[
              styles.verifyButton, 
              loading && styles.buttonDisabled,
              otp.join('').length !== 6 && styles.buttonDisabled
            ]}
            onPress={handleVerifyOTP}
            disabled={loading || otp.join('').length !== 6}
            activeOpacity={0.9}
          >
            <LinearGradient
              colors={['#fff', '#f8f9fa']}
              style={styles.buttonGradient}
            >
              {loading ? (
                <ActivityIndicator color="#0136c0" size="small" />
              ) : (
                <Text style={styles.buttonText}>
                  {isPasswordReset ? 'Verify & Reset PIN' : 
                   signupData?.isSignup ? 'Verify & Create Account' : 'Verify & Login'}
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* Resend Section */}
          <View style={styles.resendContainer}>
            <Text style={styles.resendText}>Didn't receive the code? </Text>
            <TouchableOpacity
              onPress={handleResendOTP}
              disabled={!canResend || resendLoading}
              activeOpacity={0.7}
            >
              <Text style={[
                styles.resendLink,
                (!canResend || resendLoading) && styles.resendDisabled
              ]}>
                {resendLoading ? 'Sending...' : 
                 canResend ? 'Resend Code' : `Resend in ${countdown}s`}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Auto-verify notice */}
          {otp.join('').length === 6 && (
            <View style={styles.autoVerifyContainer}>
              <ActivityIndicator size="small" color="#ffffff" />
              <Text style={styles.autoVerifyText}>Verifying code automatically...</Text>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* User Already Exists Modal */}
      <Modal
        visible={showUserExistsModal}
        transparent={true}
        animationType="fade"
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <MaterialIcons name="error-outline" size={60} color="#FF6B6B" style={styles.modalIcon} />
            <Text style={styles.modalTitle}>Already Registered</Text>
            <Text style={styles.modalMessage}>
              This phone number is already registered.{'\n'}Please login instead.
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.loginButton]}
                onPress={handleLoginRedirect}
              >
                <Text style={styles.loginButtonText}>Go to Login</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={handleCloseModal}
              >
                <Text style={styles.cancelButtonText}>Try Different Number</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  background: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: width * 0.1,
    paddingTop: 60,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 30,
  },
  titleContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  icon: {
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 12,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 8,
  },
  phoneNumberText: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 15,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 107, 107, 0.1)',
    padding: 12,
    borderRadius: 8,
    marginTop: 10,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 14,
    marginLeft: 8,
    fontWeight: '500',
  },
  autoFillHint: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    marginTop: 10,
    fontStyle: 'italic',
  },
  hiddenInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    left: -100,
  },
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 40,
    paddingHorizontal: 10,
  },
  otpInput: {
    width: 50,
    height: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    fontSize: 24,
    fontWeight: '600',
    color: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  otpInputFilled: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  otpInputError: {
    borderColor: '#FF6B6B',
  },
  verifyButton: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 30,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonGradient: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#0136c0',
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  resendContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  resendText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 15,
  },
  resendLink: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  resendDisabled: {
    color: 'rgba(255,255,255,0.5)',
    textDecorationLine: 'none',
  },
  autoVerifyContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  autoVerifyText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    marginLeft: 8,
    fontStyle: 'italic',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    width: '100%',
    maxWidth: 350,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  modalIcon: {
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#333',
    marginBottom: 10,
    textAlign: 'center',
  },
  modalMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 25,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 15,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  loginButton: {
    backgroundColor: '#0136c0',
  },
  cancelButton: {
    backgroundColor: '#f0f0f0',
  },
  loginButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default OTPVerificationScreen;