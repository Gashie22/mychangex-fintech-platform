import React, { useState, useEffect, useRef } from 'react';
import { 
  View, Text, TextInput, TouchableOpacity, 
  StyleSheet, ActivityIndicator, Alert, ScrollView 
} from 'react-native';
import { startPayment, pollPaymentStatus } from '../services/paynowService';

const PaymentTest = () => {
  const [loading, setLoading] = useState(false);
  const [phone, setPhone] = useState('0784739341');
  const [amount, setAmount] = useState('0.10');
  const [statusLog, setStatusLog] = useState('Ready...');
  const [currentStatus, setCurrentStatus] = useState('Idle');
  
  const pollingInterval = useRef(null);

  useEffect(() => {
    return () => { if (pollingInterval.current) clearInterval(pollingInterval.current); };
  }, []);

  const handleTestPayment = async () => {
    if (pollingInterval.current) clearInterval(pollingInterval.current);
    setLoading(true);
    setStatusLog('🚀 Initiating...');
    setCurrentStatus('Initiating');

    try {
      // Corrected Email for Test Mode
      const result = await startPayment(
        amount, 
        phone, 
        'ecocash', 
        'masogashie@gmail.com'
      );
      
      if (result.status === 'Ok' || result.status === 'Sent') {
        setCurrentStatus('Awaiting PIN');
        setStatusLog('✅ Request Sent. If in Test Mode, confirm via Paynow Dashboard.');
        if (result.pollurl) startPolling(result.pollurl);
      } else {
        setCurrentStatus('Error');
        setStatusLog(`❌ Paynow Error: ${result.error || 'Unknown'}`);
      }
    } catch (error) {
      setCurrentStatus('Failed');
      setStatusLog(`❌ Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const startPolling = (pollUrl) => {
    pollingInterval.current = setInterval(async () => {
      try {
        const check = await pollPaymentStatus(pollUrl);
        setCurrentStatus(check.status);
        setStatusLog(`📡 Status: ${check.status} (${new Date().toLocaleTimeString()})`);

        if (check.status === 'Paid' || check.status === 'Awaiting Delivery') {
          clearInterval(pollingInterval.current);
          Alert.alert("Success!", "Funds received.");
        } else if (['Cancelled', 'Refused', 'Error'].includes(check.status)) {
          clearInterval(pollingInterval.current);
          Alert.alert("Failed", `Transaction ${check.status}`);
        }
      } catch (e) { /* Silent retry */ }
    }, 5000);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Paynow Test (Mode: TEST)</Text>
      
      <View style={styles.statusBox}>
        <Text style={{fontWeight: 'bold'}}>Status: </Text>
        <Text style={{color: '#0136c0'}}>{currentStatus.toUpperCase()}</Text>
      </View>

      <TextInput style={styles.input} placeholder="Phone (07...)" value={phone} onChangeText={setPhone} keyboardType="numeric" />
      <TextInput style={styles.input} placeholder="Amount" value={amount} onChangeText={setAmount} keyboardType="numeric" />

      <TouchableOpacity style={styles.button} onPress={handleTestPayment} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Test Payment</Text>}
      </TouchableOpacity>

      <View style={styles.console}>
        <Text style={styles.consoleTitle}>Console Log:</Text>
        <Text style={styles.consoleText}>{statusLog}</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 25, paddingTop: 60, flexGrow: 1, backgroundColor: '#f5f5f5' },
  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 20, color: '#0136c0' },
  statusBox: { flexDirection: 'row', backgroundColor: '#fff', padding: 15, borderRadius: 8, marginBottom: 20 },
  input: { backgroundColor: '#fff', padding: 15, borderRadius: 8, marginBottom: 15, borderWidth: 1, borderColor: '#ddd' },
  button: { backgroundColor: '#0136c0', padding: 18, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold' },
  console: { marginTop: 25, padding: 15, backgroundColor: '#1a1a1a', borderRadius: 8 },
  consoleTitle: { color: '#00ff00', fontSize: 12, marginBottom: 5 },
  consoleText: { color: '#fff', fontFamily: 'monospace', fontSize: 11 }
});

export default PaymentTest;