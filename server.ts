import express from "express";
import twilio from "twilio";
import path from "path";
import { fileURLToPath } from "url";

// Safe path definitions for both ESM and CJS format
let resolvedFilename = "";
let resolvedDirname = "";
try {
  if (typeof import.meta !== "undefined" && import.meta.url) {
    resolvedFilename = fileURLToPath(import.meta.url);
    resolvedDirname = path.dirname(resolvedFilename);
  } else {
    resolvedFilename = __filename;
    resolvedDirname = __dirname;
  }
} catch (e) {
  resolvedFilename = typeof __filename !== "undefined" ? __filename : "";
  resolvedDirname = typeof __dirname !== "undefined" ? __dirname : "";
}

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import firebaseConfig from './firebase-applet-config.json' assert { type: 'json' };

// Force correct project ID for Admin SDK
const projectId = firebaseConfig.projectId;
const databaseId = firebaseConfig.firestoreDatabaseId || "(default)";

// Set environment variables as early as possible
process.env.GOOGLE_CLOUD_PROJECT = projectId;

import cron from 'node-cron';

// Force the project ID to the one from config
console.log("Configuring Firebase Admin...");
console.log("- Project ID:", projectId);
console.log("- Database ID:", databaseId);

let app;
try {
  app = initializeApp({
    credential: applicationDefault(),
    projectId: projectId
  });
  console.log("Admin SDK initialized. Project ID in options:", app.options.projectId);
} catch (e: any) {
  console.error("initializeApp failed, trying without options...", e.message);
  app = initializeApp();
}

let db = getFirestore(app, databaseId);

async function checkConnection() {
  try {
    console.log(`Checking connection to database: ${databaseId}...`);
    // Try a simple operation
    const testDoc = await db.collection('settings').doc('global').get();
    console.log("Connection check successful. Settings exists:", testDoc.exists);
  } catch (e: any) {
    console.error("Initial connection check failed:", {
      message: e.message,
      code: e.code,
      stack: e.stack
    });
    
    if (e.code === 7 || e.message.includes('PERMISSION_DENIED')) {
      console.info("🔒 Named database not accessible (likely not created). Attempting fallback to default database...");
      try {
        const fallbackDb = getFirestore(app);
        // Test fallback
        await fallbackDb.collection('settings').limit(1).get();
        console.log("✅ Fallback to default database successful!");
        db = fallbackDb;
      } catch (fallbackError: any) {
        console.error("❌ Fallback also failed:", fallbackError.message);
      }
    }
  }
}

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

async function startServer() {
  await checkConnection();
  const app = express();
  const PORT = 3000;


  // Tournament Notification Scheduler

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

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

  // Securely approve deposit and update balance
  app.post("/api/approve-deposit", async (req, res) => {
    const { requestId, userId, amount } = req.body;
    
    if (!requestId || !userId || !amount) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    try {
      // 1. Approve deposit request (Using new V2 collection)
      const docRef = db.collection('depositRequestsV2').doc(requestId);
      console.log(`Approving deposit request: ${requestId}, path: depositRequestsV2/${requestId}`);
      
      const docSnapshot = await docRef.get();
      console.log(`Snapshot exists: ${docSnapshot.exists}`);
      
      if (!docSnapshot.exists) {
        return res.status(404).json({ error: "Deposit request not found" });
      }
      
      console.log(`Updating deposit request...`);
      await docRef.update({ 
        status: 'approved',
        autoApproved: false, // Manual for now
        updatedAt: new Date().toISOString()
      });
      console.log(`Deposit request updated.`);

      // 2. Update user balance
      console.log(`Updating balance for user: ${userId}, Amount: ${amount}`);
      try {
        await db.collection('users').doc(userId).set({
          balance: FieldValue.increment(amount),
          totalDeposited: FieldValue.increment(amount)
        }, { merge: true });
        console.log(`Balance updated successfully.`);
      } catch (userUpdateError) {
        console.error(`User balance update failed for userId: ${userId}`, userUpdateError);
        throw userUpdateError; // Re-throw to be caught by outer catch
      }

      res.json({ success: true, message: "Deposit approved and balance updated" });
    } catch (error: any) {
      console.error("Deposit approval failed with details:", {
        error: error.message,
        code: error.code,
        stack: error.stack,
        requestId,
        userId,
        amount
      });
      res.status(500).json({ 
        error: "Internal server error", 
        details: error instanceof Error ? error.message : String(error),
        code: error.code
      });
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

  // SMS Webhook for Auto Deposit (Compatible with SMS Forwarder apps)
  app.post("/api/sms-webhook", async (req, res) => {
    const message = req.body.message || req.body.body || req.body.text || "";
    const sender = req.body.sender || req.body.from || "Unknown";

    console.log("Received SMS Webhook:", { sender, message });

    if (!message) {
      return res.status(400).json({ error: "Empty message" });
    }

    let trxID = null;
    let amount = null;
    let method = "Unknown";

    // bKash Regex (Improved version of user's request)
    if (message.includes('bKash')) {
      const trxMatch = message.match(/TrxID\s+([A-Z0-9]+)/i);
      const amtMatch = message.match(/amount\s+Tk\s+([0-9.]+)/i);
      if (trxMatch) trxID = trxMatch[1];
      if (amtMatch) amount = Number(amtMatch[1]);
      method = "bkash";
    } 
    // Nagad Regex (Improved version of user's request)
    else if (message.includes('Nagad')) {
      const trxMatch = message.match(/TxnID:\s+([A-Z0-9]+)/i);
      const amtMatch = message.match(/Amount:\s+Tk\s+([0-9.]+)/i);
      if (trxMatch) trxID = trxMatch[1];
      if (amtMatch) amount = Number(amtMatch[1]);
      method = "nagad";
    }
    // Rocket/Upay fallback can be added here

    if (!trxID || !amount) {
      // If parsing failed, just log it as raw
      console.log("Parsing failed for SMS:", message);
      return res.status(200).json({ success: false, message: "Could not parse SMS" });
    }

    try {
      const trxIdUpper = trxID.toUpperCase();
      
      // 1. Store in pool
      await db.collection('receivedTransactions').doc(trxIdUpper).set({
        amount,
        transactionId: trxIdUpper,
        number: sender,
        method: method,
        processed: false,
        source: 'SMS_WEBHOOK',
        rawMessage: message,
        createdAt: new Date().toISOString()
      }, { merge: true });

      // Forward to external if enabled
      await forwardToExternal({
        amount,
        transactionId: trxIdUpper,
        number: sender,
        method: method,
        source: 'SMS_WEBHOOK'
      });

      // 2. Check for matching pending deposit request
      const snapshot = await db.collection('depositRequests')
        .where('transactionId', '==', trxIdUpper)
        .where('status', '==', 'pending')
        .get();

      if (!snapshot.empty) {
        const depositDoc = snapshot.docs[0];
        const depositData = depositDoc.data();

        // Allow small difference in amount (1 BDT) just in case of rounding
        if (Math.abs(depositData.amount - amount) < 1) {
          // Approve deposit
          await db.collection('depositRequests').doc(depositDoc.id).update({ 
            status: 'approved',
            autoApproved: true,
            method: method // Update method if it was different
          });

          // Update user balance
          await db.collection('users').doc(depositData.userId).update({
            balance: FieldValue.increment(depositData.amount), // Use the requested amount
            totalDeposited: FieldValue.increment(depositData.amount)
          });

          // Mark as processed in pool
          await db.collection('receivedTransactions').doc(trxIdUpper).update({ 
            processed: true,
            usedBy: depositData.userId,
            usedAt: new Date().toISOString()
          });

          console.log(`Auto-approved deposit ${depositDoc.id} via SMS Webhook`);
        }
      }

      res.json({ success: true, trxID, amount, method });
    } catch (error) {
      console.error("SMS processing failed:", error);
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
        
        // Wrap fetch in a timeout or basic error handler
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

        try {
          const response = await fetch(settings.externalCallbackUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...data,
              verifiedBy: 'IPN Master Pro',
              timestamp: new Date().toISOString()
            }),
            signal: controller.signal as RequestInit['signal']
          });
          clearTimeout(timeoutId);
          const result = await response.text();
          console.log('External forwarding response:', result);
        } catch (fetchError) {
          clearTimeout(timeoutId);
          console.error('Fetch request failed:', fetchError);
        }
      }
    } catch (error) {
      console.error('External forwarding failed setup:', error);
    }
  }

  // API route for manual/AI SMS parsing results to be forwarded if needed
  app.post("/api/forward-transaction", async (req, res) => {
    const { transaction } = req.body;
    if (!transaction) return res.status(400).json({ error: "No transaction data" });
    
    try {
      await forwardToExternal(transaction);
      res.json({ success: true });
    } catch (error) {
      console.error("Forwarding failed:", error);
      res.status(500).json({ error: "Failed to forward transaction" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve static files from dist
    const distPath = path.resolve(resolvedDirname);
    const indexPath = path.join(distPath, "index.html");
    console.log("Production mode: serving static from", distPath);
    console.log("Fallback index file:", indexPath);
    
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(indexPath);
    });
  }

  // Global Error Handler
  app.use((err: any, req: any, res: any, next: any) => {
    console.error("Express Error:", err);
    res.status(500).json({ error: "Something went wrong!" });
  });

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error("Failed to start server", err);
  process.exit(1);
});
