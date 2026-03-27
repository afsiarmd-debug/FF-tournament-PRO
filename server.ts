import express from "express";
import { createServer as createViteServer } from "vite";
import twilio from "twilio";
import path from "path";
import { fileURLToPath } from "url";
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import firebaseConfig from './firebase-applet-config.json';

initializeApp({
  projectId: firebaseConfig.projectId
});
const db = getFirestore(firebaseConfig.firestoreDatabaseId);

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  app.get("/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // API route for testing firebase-admin
  app.get("/api/test-firebase", async (req, res) => {
    try {
      const snapshot = await db.collection('settings').limit(1).get();
      res.json({ success: true, count: snapshot.size });
    } catch (error) {
      console.error("Firebase admin test failed:", error);
      res.status(500).json({ error: "Firebase admin test failed", details: error });
    }
  });
  // API route for sending SMS
  app.post("/api/send-sms", async (req, res) => {
    const { phoneNumbers, message } = req.body;
    
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_PHONE_NUMBER;

    if (!accountSid || !authToken || !fromNumber) {
      return res.status(500).json({ error: "Twilio configuration missing" });
    }

    const client = twilio(accountSid, authToken);

    try {
      const results = await Promise.all(
        phoneNumbers.map((to: string) =>
          client.messages.create({
            body: message,
            from: fromNumber,
            to: to,
          })
        )
      );
      res.json({ success: true, results });
    } catch (error) {
      console.error("SMS sending failed:", error);
      res.status(500).json({ error: "Failed to send SMS" });
    }
  });

  // IPN Callback for bKash/Nagad (Generic)
  app.post("/api/ipn/:method", async (req, res) => {
    const { method } = req.params;
    const data = req.body;
    
    console.log(`Received IPN for ${method}:`, data);

    // Extract common fields (adjust based on actual gateway payload)
    // For bKash/Nagad, these are often:
    const trxID = data.trxID || data.transaction_id || data.transactionId || data.trx_id;
    const amount = Number(data.amount || data.amount_bdt);
    const sender = data.sender || data.msisdn || data.customer_number;

    if (!trxID || !amount) {
      return res.status(400).json({ error: "Invalid IPN payload" });
    }

    try {
      const trxIdUpper = trxID.toUpperCase();
      
      // 1. Store in pool
      await db.collection('receivedTransactions').doc(trxIdUpper).set({
        amount,
        transactionId: trxIdUpper,
        number: sender || 'Unknown',
        method: method,
        processed: false,
        source: 'IPN',
        createdAt: new Date().toISOString()
      }, { merge: true });

      // Forward to external if enabled
      await forwardToExternal({
        amount,
        transactionId: trxIdUpper,
        number: sender || 'Unknown',
        method: method,
        source: 'IPN'
      });

      // 2. Check for matching pending deposit request
      const snapshot = await db.collection('depositRequests')
        .where('transactionId', '==', trxIdUpper)
        .where('status', '==', 'pending')
        .get();

      if (!snapshot.empty) {
        const depositDoc = snapshot.docs[0];
        const depositData = depositDoc.data();

        if (depositData.amount === amount) {
          // Approve deposit
          await db.collection('depositRequests').doc(depositDoc.id).update({ 
            status: 'approved',
            autoApproved: true,
            ipnVerified: true
          });

          // Update user balance
          await db.collection('users').doc(depositData.userId).update({
            balance: FieldValue.increment(amount),
            totalDeposited: FieldValue.increment(amount)
          });

          // Mark as processed in pool
          await db.collection('receivedTransactions').doc(trxIdUpper).update({ 
            processed: true,
            usedBy: depositData.userId,
            usedAt: new Date().toISOString()
          });

          console.log(`Auto-approved deposit ${depositDoc.id} via IPN`);
        }
      }

      res.json({ success: true, message: "IPN processed" });
    } catch (error) {
      console.error("IPN processing failed:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Helper function to forward transaction to external URL
  async function forwardToExternal(data: any) {
    try {
      const settingsDoc = await db.collection('settings').doc('global').get();
      if (!settingsDoc.exists) return;
      
      const settings = settingsDoc.data();
      if (settings?.enableExternalForwarding && settings?.externalCallbackUrl) {
        console.log(`Forwarding to external URL: ${settings.externalCallbackUrl}`);
        const response = await fetch(settings.externalCallbackUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...data,
            verifiedBy: 'IPN Master Pro',
            timestamp: new Date().toISOString()
          })
        });
        const result = await response.text();
        console.log('External forwarding response:', result);
      }
    } catch (error) {
      console.error('External forwarding failed:', error);
    }
  }

  // API route for manual/AI SMS parsing results to be forwarded if needed
  app.post("/api/forward-transaction", async (req, res) => {
    const { transaction } = req.body;
    if (!transaction) return res.status(400).json({ error: "No transaction data" });
    
    await forwardToExternal(transaction);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve static files from dist
    app.use(express.static("dist"));
    app.get("*", (req, res) => {
      res.sendFile(path.resolve(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
