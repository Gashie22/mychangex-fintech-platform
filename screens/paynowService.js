import { supabase } from '../screens/supabase'; 

export const startPayment = async (amount, phone, method, email) => {
  // 1. SAFE DATA PREPARATION
  // This ensures we never call .trim() on something that isn't a string
  const safeAmount = amount ? parseFloat(amount).toFixed(2).toString() : "0.00";
  const safePhone = phone ? String(phone).trim() : "";
  const safeEmail = email ? String(email).trim() : "";
  const safeMethod = method ? String(method).trim() : "ecocash";

  const payload = {
    resulturl: "https://ofyocawcybfwaoyionyt.supabase.co/functions/v1/paynow-webhook",
    returnurl: "mychangex://payment-results",
    reference: `AIR${Date.now()}`,
    amount: safeAmount,
    id: "24511",
    additionalinfo: "MyChangeX Wallet Top-up",
    authemail: safeEmail,
    phone: safePhone,
    method: safeMethod,
    status: "Message"
  };

  try {
    // Check if critical data is missing before calling Supabase
    if (!safePhone || !safeEmail) {
      throw new Error("Missing phone or email for payment.");
    }

    const { data: hashData, error: hashError } = await supabase.functions.invoke('paynow-initiate', {
      body: { payload }
    });

    if (hashError || !hashData?.hash) throw new Error("Hash generation failed.");

    const body = new URLSearchParams();
    const fields = ["resulturl", "returnurl", "reference", "amount", "id", "additionalinfo", "authemail", "phone", "method", "status"];
    
    fields.forEach(key => {
      body.append(key, payload[key]);
    });
    body.append("hash", hashData.hash);

    const response = await fetch("https://www.paynow.co.zw/interface/remotetransaction", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString()
    });

    const resultText = await response.text();
    return Object.fromEntries(new URLSearchParams(resultText));
  } catch (error) {
    console.error("Paynow Service Error:", error);
    throw error;
  }
};