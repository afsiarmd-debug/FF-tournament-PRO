import React, { useState, useEffect } from 'react';
import { 
  collection, 
  addDoc,
  doc,
  onSnapshot,
  getDoc,
  updateDoc,
  increment
} from 'firebase/firestore';
import { db } from '../firebase';
import { User as FirebaseUser } from 'firebase/auth';
import { motion } from 'framer-motion';
import { 
  X, 
  Wallet, 
  Smartphone, 
  Check,
  AlertCircle
} from 'lucide-react';
import { AppSettings } from '../types';

interface DepositModalProps {
  user: FirebaseUser;
  onClose: () => void;
}

const DepositModal = ({ user, onClose }: DepositModalProps) => {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'bkash' | 'nagad' | 'rocket'>('bkash');
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'global'), (snap) => {
      if (snap.exists()) setSettings(snap.data() as AppSettings);
    });
    return unsub;
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Number(amount);
    if (amountNum < 10 || amountNum > 500) {
      alert("ডিপোজিট ১০ টাকা থেকে ৫০০ টাকার মধ্যে হতে হবে।");
      return;
    }
    setSubmitting(true);
    try {
      // 1. Check if transaction ID exists in pool for auto-approval
      const trxIdUpper = transactionId.trim().toUpperCase();
      const poolDoc = await getDoc(doc(db, 'receivedTransactions', trxIdUpper));
      
      let status = 'pending';
      let autoApproved = false;

      if (poolDoc.exists()) {
        const poolData = poolDoc.data();
        // Check if amount matches and not already processed
        if (poolData.amount === amountNum && !poolData.processed) {
          status = 'approved';
          autoApproved = true;
        }
      }

      const requestData = {
        userId: user.uid,
        userDisplayName: user.displayName,
        amount: amountNum,
        method,
        senderNumber,
        transactionId: trxIdUpper,
        status,
        createdAt: new Date().toISOString(),
        autoApproved
      };

      await addDoc(collection(db, 'depositRequests'), requestData);

      if (autoApproved) {
        // Update user balance immediately
        await updateDoc(doc(db, 'users', user.uid), {
          balance: increment(amountNum),
          totalDeposited: increment(amountNum)
        });
        // Mark transaction as processed in pool
        await updateDoc(doc(db, 'receivedTransactions', trxIdUpper), {
          processed: true,
          usedBy: user.uid,
          usedAt: new Date().toISOString()
        });
        alert("Payment Verified Automatically! Balance added to your account.");
      } else {
        alert("Deposit request submitted! Please wait for manual approval or AI verification.");
      }

      setSubmitted(true);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (error) {
      console.error(error);
      alert("Failed to submit request.");
      setSubmitting(false);
    }
  };

  const paymentNumbers = {
    bkash: settings?.bkashNumber || '01617467646',
    nagad: settings?.nagadNumber || '01617467646',
    rocket: '01617467646'
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm"
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-3xl p-8 shadow-2xl overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-orange-600 to-orange-400" />
        
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-600/10 rounded-xl flex items-center justify-center border border-orange-600/20">
              <Wallet className="w-5 h-5 text-orange-600" />
            </div>
            <h2 className="text-2xl font-black text-white uppercase italic tracking-tight">Add <span className="text-orange-600">Balance</span></h2>
          </div>
          <button onClick={onClose} className="p-2 text-zinc-500 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="bg-orange-600/10 border border-orange-600/20 rounded-2xl p-4 mb-8 flex gap-3 relative overflow-hidden">
          <div className="absolute top-0 right-0 px-2 py-1 bg-orange-600 text-[8px] font-black text-white uppercase tracking-tighter rounded-bl-lg">
            AI Verified
          </div>
          <AlertCircle className="w-5 h-5 text-orange-500 shrink-0" />
          <p className="text-xs text-zinc-300 leading-relaxed">
            নিচের নাম্বারে টাকা পাঠিয়ে ট্রানজেকশন আইডি দিন। আমাদের <span className="text-orange-500 font-bold">AI Assistant</span> আপনার ট্রানজেকশন ভেরিফাই করে দ্রুত ব্যালেন্স এড করে দিবে।
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-3 gap-3">
            {(['bkash', 'nagad', 'rocket'] as const).map(m => (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={`py-3 rounded-xl border font-bold uppercase text-[10px] tracking-widest transition-all ${
                  method === m ? "bg-orange-600 border-orange-500 text-white" : "bg-zinc-950 border-zinc-800 text-zinc-500 hover:border-zinc-700"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 text-center">
            <span className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest block mb-1">Send Money to</span>
            <span className="text-xl text-white font-mono font-bold">{paymentNumbers[method]}</span>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Amount (BDT)</label>
              <input 
                required
                type="number" 
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl px-4 py-4 text-white font-bold focus:outline-none focus:border-orange-500 transition-all"
              />
              <p className="text-[10px] text-zinc-500 ml-1">সীমা: ১০ - ৫০০ টাকা</p>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Your {method} Number</label>
              <div className="relative">
                <Smartphone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                <input 
                  required
                  type="text" 
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-11 pr-4 py-4 text-white font-bold focus:outline-none focus:border-orange-500 transition-all"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Transaction ID</label>
              <div className="relative">
                <Check className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                <input 
                  required
                  type="text" 
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="TRX12345678"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-11 pr-4 py-4 text-white font-mono font-bold focus:outline-none focus:border-orange-500 transition-all"
                />
              </div>
            </div>
          </div>

          <button 
            disabled={submitting || submitted}
            className={`w-full text-white py-4 rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg active:scale-95 ${
              submitting || submitted 
                ? 'bg-blue-600 shadow-blue-600/20 cursor-default' 
                : 'bg-orange-600 hover:bg-orange-700 shadow-orange-600/20'
            }`}
          >
            {submitted ? 'Submitted' : submitting ? 'Submitting...' : 'Submit Request'}
          </button>
        </form>
      </motion.div>
    </div>
  );
};

export default DepositModal;
