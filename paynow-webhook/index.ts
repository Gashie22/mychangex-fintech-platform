serve(async (req) => {
  const formData = await req.formData();
  const status = formData.get("status");
  const reference = formData.get("reference"); // Your Transaction ID
  const paynowRef = formData.get("paynowreference");

  if (status === "Paid") {
    // 1. Fetch the transaction details from your DB (Recipient #, Amount)
    const { data: tx } = await supabase
      .from('airtime_transactions')
      .select('*')
      .eq('id', reference)
      .single();

    if (tx && !tx.is_processed) {
      // 2. CALL THE AIRTIME API (Paynow TXT or similar)
      const topupResponse = await fetch('https://www.txt.co.zw/Remote/DirectRecharge', {
        method: 'POST',
        body: new URLSearchParams({
          'Username': Deno.env.get("PAYNOW_TXT_USER"),
          'Recipient': tx.recipient_number,
          'Amount': tx.amount,
          'Reference': paynowRef
        })
      });

      // 3. Mark as completed in your DB
      await supabase.from('airtime_transactions').update({ is_processed: true }).eq('id', reference);
    }
  }
  return new Response("OK", { status: 200 });
});