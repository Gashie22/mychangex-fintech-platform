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
      .select('id, phone, name, pin_hash')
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
export const updateUserPIN = async (userId, newPIN) => {
  try {
    const pinHash = hashPIN(newPIN);
    console.log('Updating PIN for user:', userId);
    
    const { data, error } = await supabase
      .from('users')
      .update({ 
        pin_hash: pinHash, 
        updated_at: new Date().toISOString() 
      })
      .eq('id', userId);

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

// Verify user's PIN
export const verifyUserPIN = async (userId, pin) => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('pin_hash')
      .eq('id', userId)
      .single();

    if (error) throw error;
    
    // Simple comparison (replace with proper hashing comparison)
    const isVerified = data.pin_hash === hashPIN(pin);
    
    return { success: true, verified: isVerified };
  } catch (error) {
    console.error('Verify user PIN error:', error);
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