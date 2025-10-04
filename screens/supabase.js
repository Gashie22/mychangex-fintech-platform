// lib/supabase.js
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = 'https://ofyocawcybfwaoyionyt.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9meW9jYXdjeWJmd2FveWlvbnl0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTcyNTM3MDAsImV4cCI6MjA3MjgyOTcwMH0.rUrRAQ0sJir01lPIH1TWOVMgJssLW_ARRIBqEIev3CA';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: {
    headers: {
      'X-Client-Info': 'my-app',
    },
  },
});

// Helper function to format Zimbabwe phone numbers
export const formatZimbabwePhone = (phoneNumber) => {
  const cleaned = phoneNumber.replace(/\D/g, '');
  
  if (cleaned.length === 9 && cleaned.startsWith('7')) {
    return `+263${cleaned}`;
  }
  
  if (cleaned.length === 10 && cleaned.startsWith('07')) {
    return `+263${cleaned.slice(1)}`;
  }
  
  if (cleaned.length === 12 && cleaned.startsWith('2637')) {
    return `+${cleaned}`;
  }
  
  if (phoneNumber.startsWith('+263') && phoneNumber.length === 13) {
    return phoneNumber;
  }
  
  return `+263${cleaned}`; // Default fallback
};

// Simple PIN hashing function (replace with proper hashing in production)
const hashPIN = (pin) => {
  // Base64 encoding is NOT secure hashing. Replace with a proper library in production.
  return btoa(pin); 
};

// Test Supabase connection
export const testSupabaseConnection = async () => {
  try {
    const { data, error } = await supabase.from('users').select('count').limit(1);
    if (error) {
      console.error('Supabase connection test failed:', error);
      return false;
    }
    console.log('Supabase connection test successful');
    return true;
  } catch (error) {
    console.error('Supabase connection test error:', error);
    return false;
  }
};

// Check if user exists in the database
export const checkUserExists = async (phoneNumber) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    
    console.log('Checking user existence for:', formattedPhone);
    
    // First try to check via RPC function
    const { data: rpcData, error: rpcError } = await supabase
      .rpc('check_user_exists', { phone_number: formattedPhone });

    if (!rpcError && rpcData) {
      console.log('RPC check result:', rpcData);
      return { 
        success: true, 
        exists: rpcData.exists, 
        data: rpcData.user || null 
      };
    }

    // Fallback: Check directly in users table
    const { data, error } = await supabase
      .from('users')
      .select('id, phone, name, pin_hash, balance, created_at')
      .eq('phone', formattedPhone)
      .single();

    if (error) {
      if (error.code === 'PGRST116') { // No rows found
        console.log('User not found in direct query');
        return { success: true, exists: false, data: null };
      }
      console.error('Direct query error:', error);
      throw error;
    }

    console.log('User found in direct query:', data);
    return { success: true, exists: true, data };
  } catch (error) {
    console.error('Error checking user existence:', error);
    return { 
      success: false, 
      exists: false, 
      error: error.message 
    };
  }
};

// Verify user's PIN - FIXED VERSION
export const verifyUserPIN = async (phoneNumber, pin) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    
    console.log('Verifying PIN for phone:', formattedPhone);
    
    // Get user data using the same method as checkUserExists
    const userCheck = await checkUserExists(formattedPhone);
    
    if (!userCheck.success || !userCheck.exists) {
      return { 
        success: false, 
        error: 'User not found',
        verified: false 
      };
    }

    // Simple comparison (replace with proper hashing comparison)
    const pinHash = hashPIN(pin);
    const isVerified = userCheck.data.pin_hash === pinHash;
    
    console.log('PIN verification result:', {
      inputPIN: pin,
      storedHash: userCheck.data.pin_hash,
      computedHash: pinHash,
      verified: isVerified
    });
    
    return { 
      success: true, 
      verified: isVerified,
      userData: userCheck.data
    };
  } catch (error) {
    console.error('Verify user PIN error:', error);
    return { 
      success: false, 
      error: error.message,
      verified: false 
    };
  }
};

// Login function that works with your existing setup
export const login = async (phoneNumber, pin) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    
    console.log('Attempting login for:', formattedPhone);
    
    // First check if user exists in our custom users table
    const userCheck = await checkUserExists(formattedPhone);
    
    if (!userCheck.success) {
      return { 
        success: false, 
        error: 'Failed to check user existence. Please try again.' 
      };
    }
    
    if (!userCheck.exists) {
      return { 
        success: false, 
        error: 'No account found with this phone number. Please sign up first.' 
      };
    }

    // Verify PIN using the fixed function
    const pinVerified = await verifyUserPIN(phoneNumber, pin);
    
    if (!pinVerified.success) {
      return { 
        success: false, 
        error: pinVerified.error || 'Failed to verify PIN. Please try again.' 
      };
    }
    
    if (!pinVerified.verified) {
      return { 
        success: false, 
        error: 'Incorrect PIN. Please try again.' 
      };
    }

    // If PIN is correct, send OTP for authentication
    console.log('PIN verified, sending OTP for login...');
    const otpResult = await sendOTP(formattedPhone, false);
    
    if (!otpResult.success) {
      // If OTP fails but PIN is correct, we can still allow login
      // or handle it differently based on your requirements
      console.log('OTP sending failed, but PIN is correct');
      
      // For now, we'll return success but indicate OTP wasn't sent
      return { 
        success: true, 
        message: 'PIN verified successfully',
        userData: pinVerified.userData,
        otpSent: false
      };
    }

    return { 
      success: true, 
      message: 'Verification code sent successfully',
      userData: pinVerified.userData,
      otpSent: true
    };
  } catch (error) {
    console.error('Login error:', error);
    return { 
      success: false, 
      error: 'An unexpected error occurred. Please try again.' 
    };
  }
};

// Direct login function that doesn't require OTP (for testing or alternative flow)
export const directLogin = async (phoneNumber, pin) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    
    console.log('Attempting direct login for:', formattedPhone);
    
    // Verify PIN using the fixed function
    const pinVerified = await verifyUserPIN(phoneNumber, pin);
    
    if (!pinVerified.success) {
      return { 
        success: false, 
        error: pinVerified.error || 'Failed to verify PIN.' 
      };
    }
    
    if (!pinVerified.verified) {
      return { 
        success: false, 
        error: 'Incorrect PIN.' 
      };
    }

    // Create a session manually (you might want to use Supabase Auth here)
    // For now, we'll return the user data directly
    return { 
      success: true, 
      message: 'Login successful',
      user: pinVerified.userData
    };
  } catch (error) {
    console.error('Direct login error:', error);
    return { 
      success: false, 
      error: 'Login failed. Please try again.' 
    };
  }
};

// Send OTP for authentication (signup/login)
export const sendOTP = async (phoneNumber, isSignup = false) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    
    console.log('Sending OTP to:', formattedPhone, 'isSignup:', isSignup);
    
    // For signup, check if user already exists
    if (isSignup) {
      const userCheck = await checkUserExists(formattedPhone);
      if (userCheck.exists) {
        return { 
          success: false, 
          error: 'USER_ALREADY_EXISTS',
          message: 'This phone number is already registered. Please login instead.' 
        };
      }
    }
    
    const { data, error } = await supabase.auth.signInWithOtp({
      phone: formattedPhone,
    });

    console.log('Supabase signInWithOtp response:', { data, error });

    if (error) {
      // Handle specific Supabase errors
      if (error.message.includes('already registered') || 
          error.message.includes('user exists') ||
          error.message.includes('User already registered')) {
        return { 
          success: false, 
          error: 'USER_ALREADY_EXISTS',
          message: 'This phone number is already registered. Please login instead.' 
        };
      }
      return { 
        success: false, 
        error: error.message 
      };
    }
    
    return { success: true, data };
  } catch (error) {
    console.error('Send OTP error:', error);
    return { 
      success: false, 
      error: error.message || 'Failed to send verification code' 
    };
  }
};
// Add this function to your lib/supabase.js file

// Debug function to check user data
export const debugUserCheck = async (phoneNumber) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    console.log('=== 🔍 DEBUG USER CHECK ===');
    console.log('Looking for phone:', formattedPhone);
    
    // Check via RPC
    const { data: rpcData, error: rpcError } = await supabase
      .rpc('check_user_exists', { phone_number: formattedPhone });
    console.log('📞 RPC Result:', rpcData, 'RPC Error:', rpcError);
    
    // Check direct table query
    const { data: directData, error: directError } = await supabase
      .from('users')
      .select('*')
      .eq('phone', formattedPhone)
      .single();
    console.log('🗃️ Direct Query Result:', directData, 'Direct Error:', directError);
    
    return {
      rpc: { data: rpcData, error: rpcError },
      direct: { data: directData, error: directError }
    };
  } catch (error) {
    console.error('💥 Debug error:', error);
    return { error: error.message };
  }
};
// Send OTP specifically for password reset - FIXED VERSION
export const sendPasswordResetOTP = async (phoneNumber) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    
    console.log('Sending password reset OTP to:', formattedPhone);
    
    // First check if user exists
    const userCheck = await checkUserExists(formattedPhone);
    
    if (!userCheck.exists) {
      return { 
        success: false, 
        error: 'USER_NOT_FOUND',
        message: 'This phone number is not registered. Please sign up first.' 
      };
    }

    console.log('User exists, sending OTP for password reset...');
    
    // Send OTP for existing user (password reset)
    const { data, error } = await supabase.auth.signInWithOtp({
      phone: formattedPhone,
    });

    console.log('Supabase OTP response:', { data, error });

    if (error) {
      // For password reset, we need to handle this differently
      // Supabase returns error even when OTP is sent to existing users
      if (error.message.includes('already registered') || 
          error.message.includes('user exists') ||
          error.message.includes('User already registered')) {
        
        // This is actually SUCCESS for password reset - user exists and OTP should be sent
        console.log('User exists, OTP should be sent for password reset');
        return { 
          success: true, 
          message: 'Verification code sent successfully' 
        };
      }
      
      // For other errors, return the error
      console.error('OTP sending error:', error);
      return { 
        success: false, 
        error: error.message 
      };
    }

    // If no error, OTP was sent successfully
    console.log('OTP sent successfully');
    return { 
      success: true, 
      data, 
      message: 'Verification code sent successfully' 
    };
  } catch (error) {
    console.error('Send password reset OTP error:', error);
    return { 
      success: false, 
      error: error.message || 'Failed to send verification code' 
    };
  }
};

// Verify OTP for both login and signup
export const verifyOTP = async (phoneNumber, token, signupData = null) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    
    console.log('Verifying OTP for:', formattedPhone, 'signupData:', signupData);
    
    // For signup flow, check if user already exists before verifying OTP
    if (signupData && signupData.isSignup) {
      const { exists } = await checkUserExists(formattedPhone);
      if (exists) {
        return { 
          success: false, 
          error: 'USER_ALREADY_EXISTS',
          message: 'This phone number is already registered. Please login instead.' 
        };
      }
    }
    
    const { data, error } = await supabase.auth.verifyOtp({
      phone: formattedPhone,
      token: token,
      type: 'sms',
    });

    console.log('OTP verification response:', { data, error });

    if (error) {
      // Handle user existence errors
      if (error.message.includes('already registered') || error.message.includes('user exists')) {
        return { 
          success: false, 
          error: 'USER_ALREADY_EXISTS',
          message: 'This phone number is already registered. Please login instead.' 
        };
      }
      throw error;
    }

    // If this is a signup, update user profile with name and PIN
    if (signupData && signupData.isSignup) {
      console.log('Updating user profile for signup');
      const updateResult = await updateUserProfile(data.user.id, signupData.fullName, hashPIN(signupData.pin));
      console.log('Profile update result:', updateResult);
    }

    return { success: true, data };
  } catch (error) {
    console.error('Verify OTP error:', error);
    
    // Check for user existence errors
    if (error.message.includes('already registered') || error.message.includes('user exists')) {
      return { 
        success: false, 
        error: 'USER_ALREADY_EXISTS',
        message: 'This phone number is already registered. Please login instead.' 
      };
    }
    
    return { 
      success: false, 
      error: error.message || 'Invalid verification code' 
    };
  }
};

// Complete login after OTP verification
export const completeLogin = async (phoneNumber, token) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    
    console.log('Completing login for:', formattedPhone);
    
    // Verify OTP first
    const otpResult = await verifyOTP(formattedPhone, token, { isSignup: false });
    
    if (!otpResult.success) {
      return otpResult;
    }

    // Get user data from our custom users table
    const userCheck = await checkUserExists(formattedPhone);
    
    if (!userCheck.exists) {
      return { 
        success: false, 
        error: 'User profile not found. Please contact support.' 
      };
    }

    return { 
      success: true, 
      user: userCheck.data,
      session: otpResult.data
    };
  } catch (error) {
    console.error('Complete login error:', error);
    return { 
      success: false, 
      error: 'Login failed. Please try again.' 
    };
  }
};

// Create new user account
export const createUser = async (phoneNumber, fullName, pin) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    
    console.log('Creating user:', { phone: formattedPhone, name: fullName });
    
    // First check if user already exists
    const userCheck = await checkUserExists(formattedPhone);
    
    if (userCheck.exists) {
      return { 
        success: false, 
        error: 'USER_ALREADY_EXISTS',
        message: 'This phone number is already registered. Please login instead.' 
      };
    }

    // Send OTP for signup verification
    const otpResult = await sendOTP(formattedPhone, true);
    
    if (!otpResult.success) {
      return otpResult;
    }

    return { 
      success: true, 
      message: 'Verification code sent successfully',
      signupData: {
        phoneNumber: formattedPhone,
        fullName: fullName,
        pin: pin
      }
    };
  } catch (error) {
    console.error('Create user error:', error);
    return { 
      success: false, 
      error: 'Failed to create account. Please try again.' 
    };
  }
};

// Complete user signup after OTP verification
export const completeSignup = async (phoneNumber, token, signupData) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    
    console.log('Completing signup for:', formattedPhone);
    
    // Verify OTP first
    const otpResult = await verifyOTP(formattedPhone, token, { 
      isSignup: true,
      fullName: signupData.fullName,
      pin: signupData.pin
    });
    
    if (!otpResult.success) {
      return otpResult;
    }

    // Update user profile with name and PIN
    const updateResult = await updateUserProfile(
      otpResult.data.user.id, 
      signupData.fullName, 
      hashPIN(signupData.pin)
    );

    if (!updateResult.success) {
      return { 
        success: false, 
        error: 'Failed to create user profile. Please try again.' 
      };
    }

    // Get the complete user data
    const userCheck = await checkUserExists(formattedPhone);
    
    return { 
      success: true, 
      user: userCheck.data,
      session: otpResult.data
    };
  } catch (error) {
    console.error('Complete signup error:', error);
    return { 
      success: false, 
      error: 'Signup failed. Please try again.' 
    };
  }
};

// Update user's password
export const updatePassword = async (newPassword) => {
  try {
    console.log('Updating password...');
    const { data, error } = await supabase.auth.updateUser({ 
      password: newPassword 
    });
    
    if (error) throw error;
    
    console.log('Password updated successfully');
    return { success: true, data };
  } catch (error) {
    console.error('Update password error:', error);
    return { success: false, error: error.message };
  }
};

// Update user PIN in the database
export const updateUserPIN = async (phoneNumber, newPIN) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    const pinHash = hashPIN(newPIN);
    
    console.log('Updating PIN for phone:', formattedPhone);
    
    const { data, error } = await supabase
      .from('users')
      .update({ 
        pin_hash: pinHash, 
        updated_at: new Date().toISOString() 
      })
      .eq('phone', formattedPhone);

    if (error) throw error;
    
    console.log('PIN updated successfully');
    return { success: true, data };
  } catch (error) {
    console.error('Update user PIN error:', error);
    return { success: false, error: error.message };
  }
};

// Update user profile via RPC call
export const updateUserProfile = async (userId, name, pinHash) => {
  try {
    console.log('Updating user profile for:', userId);
    
    const { data, error } = await supabase.rpc('update_user_profile', {
      user_id: userId,
      user_name: name,
      user_pin_hash: pinHash,
    });

    if (error) {
      console.error('RPC update error:', error);
      
      // Fallback: Direct update
      console.log('Trying direct update...');
      const { data: directData, error: directError } = await supabase
        .from('users')
        .update({ 
          name: name,
          pin_hash: pinHash,
          updated_at: new Date().toISOString()
        })
        .eq('id', userId);
        
      if (directError) throw directError;
      
      return { success: true, data: directData };
    }

    return { success: true, data };
  } catch (error) {
    console.error('Error updating user profile:', error);
    return { success: false, error: error.message };
  }
};

// Get current user session
export const getCurrentUser = async () => {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    
    if (error) throw error;
    
    return { success: true, user };
  } catch (error) {
    console.error('Get current user error:', error);
    return { success: false, error: error.message };
  }
};

// Get user profile data
export const getUserProfile = async (userId) => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) throw error;
    
    return { success: true, data };
  } catch (error) {
    console.error('Get user profile error:', error);
    return { success: false, error: error.message };
  }
};

// Get user profile by phone number
export const getUserProfileByPhone = async (phoneNumber) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('phone', formattedPhone)
      .single();

    if (error) throw error;
    
    return { success: true, data };
  } catch (error) {
    console.error('Get user profile by phone error:', error);
    return { success: false, error: error.message };
  }
};

// Sign out user
export const signOut = async () => {
  try {
    const { error } = await supabase.auth.signOut();
    
    if (error) throw error;
    
    return { success: true };
  } catch (error) {
    console.error('Sign out error:', error);
    return { success: false, error: error.message };
  }
};

// Check if user is authenticated
export const isAuthenticated = async () => {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    
    if (error) throw error;
    
    return { success: true, authenticated: !!session };
  } catch (error) {
    console.error('Check authentication error:', error);
    return { success: false, error: error.message };
  }
};

// Get user session
export const getSession = async () => {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    
    if (error) throw error;
    
    return { success: true, session };
  } catch (error) {
    console.error('Get session error:', error);
    return { success: false, error: error.message };
  }
};

// Reset user PIN (forgot PIN flow)
export const resetUserPIN = async (phoneNumber, newPIN) => {
  try {
    const formattedPhone = formatZimbabwePhone(phoneNumber);
    
    console.log('Resetting PIN for:', formattedPhone);
    
    // First verify the user exists
    const userCheck = await checkUserExists(formattedPhone);
    
    if (!userCheck.exists) {
      return { 
        success: false, 
        error: 'USER_NOT_FOUND',
        message: 'No account found with this phone number.' 
      };
    }

    // Update the PIN
    const updateResult = await updateUserPIN(formattedPhone, newPIN);
    
    if (!updateResult.success) {
      return updateResult;
    }

    return { 
      success: true, 
      message: 'PIN reset successfully' 
    };
  } catch (error) {
    console.error('Reset user PIN error:', error);
    return { 
      success: false, 
      error: 'Failed to reset PIN. Please try again.' 
    };
  }
};

// Validate phone number format
export const validatePhoneNumber = (phoneNumber) => {
  const cleaned = phoneNumber.replace(/\D/g, '');
  
  if (cleaned.length === 9 && cleaned.startsWith('7')) {
    return true;
  }
  
  if (cleaned.length === 10 && cleaned.startsWith('07')) {
    return true;
  }
  
  if (cleaned.length === 12 && cleaned.startsWith('2637')) {
    return true;
  }
  
  return false;
};