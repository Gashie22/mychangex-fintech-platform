import { supabase } from '../screens/supabase';

// Helper to ensure phone is in 07XXXXXXXX format for PayNow USSD push
const formatForPaynow = (phone) => {
  const cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("263")) return `0${cleaned.slice(3)}`;
  if (cleaned.startsWith("7")) return `0${cleaned}`;
  return cleaned;
};

// ─── Generic PayNow initiator ───────────────────────────────────────────────
const initiatePaynowPayment = async (amount, phone, method, email, reference, additionalInfo) => {
  const formattedAmount = parseFloat(amount).toFixed(2).toString();
  const formattedPhone = formatForPaynow(phone); // Standardize here

  const payload = {
    resulturl: "https://ofyocawcybfwaoyionyt.supabase.co/functions/v1/paynow-webhook",
    returnurl: "mychangex://payment-results",
    reference: reference || `TXN${Date.now()}`,
    amount: formattedAmount,
    id: "24511",
    additionalinfo: additionalInfo || "MyChangeX Payment",
    authemail: email.trim() || "customer@mychangex.co.zw", // Fallback email
    phone: formattedPhone,
    method: method.trim(),
    status: "Message",
  };

  // Step 1: Get hash from Supabase Edge Function
  const { data: hashData, error: hashError } = await supabase.functions.invoke(
    'paynow-initiate',
    { body: { payload } }
  );

  if (hashError || !hashData?.hash) {
    throw new Error(`Hash generation failed: ${hashError?.message || 'No hash returned'}`);
  }

  const fields = [
    "resulturl", "returnurl", "reference", "amount",
    "id", "additionalinfo", "authemail", "phone", "method", "status",
  ];

  const body = new URLSearchParams();
  fields.forEach((key) => body.append(key, payload[key]));
  body.append("hash", hashData.hash);

  const response = await fetch("https://www.paynow.co.zw/interface/remotetransaction", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const resultText = await response.text();
  const result = Object.fromEntries(new URLSearchParams(resultText));

  if (result.status?.toLowerCase() !== "ok") {
    throw new Error(result.error || result.status || "PayNow initiation failed");
  }

  return result;
};

// ─── Poll PayNow for payment status ─────────────────────────────────────────
// Increased default maxAttempts to 15 (75 seconds) for ZIM network latency
export const pollPaynowStatus = async (pollUrl, maxAttempts = 15, intervalMs = 5000) => {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    console.log(`Polling attempt ${attempt}/${maxAttempts}...`);

    await new Promise((resolve) => setTimeout(resolve, intervalMs));

    try {
        const response = await fetch(pollUrl);
        const resultText = await response.text();
        const result = Object.fromEntries(new URLSearchParams(resultText));

        const status = result.status?.toLowerCase();

        if (status === "paid" || status === "awaiting delivery") {
          return { success: true, status: result.status, result };
        }

        if (status === "cancelled" || status === "disputed" || status === "refused") {
          return { success: false, status: result.status, result };
        }
    } catch (e) {
        console.log("Network blip during polling, continuing...");
    }
  }

  return { success: false, status: "timeout", result: null };
};

// ─── Determine PayNow method from phone prefix ──────────────────────────────
export const getPaynowMethod = (phone) => {
  const cleaned = phone.replace(/\D/g, "");
  const local = cleaned.startsWith("263") ? cleaned.slice(3) : cleaned.startsWith("0") ? cleaned.slice(1) : cleaned;

  if (local.startsWith("77") || local.startsWith("78")) return "ecocash";
  if (local.startsWith("71")) return "onemoney";
  if (local.startsWith("73")) return "telecash";

  return "ecocash"; 
};

// ─── Airtime Purchase via PayNow ─────────────────────────────────────────────
export const buyAirtimeWithPaynow = async ({
  amount,
  recipientPhone,
  payerPhone,
  payerEmail,
  network,
}) => {
  const method = getPaynowMethod(payerPhone);
  const reference = `AIR${Date.now()}`;
  const additionalInfo = `${network} Airtime for ${recipientPhone}`;

  const result = await initiatePaynowPayment(
    amount,
    payerPhone,
    method,
    payerEmail,
    reference,
    additionalInfo
  );

  return {
    pollUrl: result.pollurl,
    browserUrl: result.browserurl,
    reference,
    raw: result,
  };
};

export const startPayment = async (amount, phone, method, email) => {
  return initiatePaynowPayment(amount, phone, method, email);
};