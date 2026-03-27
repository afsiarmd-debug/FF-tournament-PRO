import React, { useState } from 'react';
import { 
  collection, 
  addDoc,
  doc,
  runTransaction
} from 'firebase/firestore';
import { db } from '../firebase';
import { User as FirebaseUser } from 'firebase/auth';
import { motion } from 'framer-motion';
import { 
  X, 
  Wallet, 
  Smartphone, 
  AlertCircle
} from 'lucide-react';
import { UserProfile } from '../types';

interface WithdrawModalProps {
  user: FirebaseUser;
  profile: UserProfile;
  onClose: () => void;
}

const WithdrawModal = ({ user, profile, onClose }: WithdrawModalProps) => {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'bkash' | 'nagad' | 'rocket'>('bkash');
  const [receiverNumber, setReceiverNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const withdrawAmount = Number(amount);

    if ((profile.totalPlayed || 0) <= 0) {
      alert("You must play at least one match to withdraw funds.");
      return;
    }

    if (withdrawAmount < 100 || withdrawAmount > 500) {
      alert("উইথড্রল ১০০ টাকা থেকে ৫০০ টাকার মধ্যে হতে হবে।");
      return;
    }

    if (profile.balance < withdrawAmount) {
      alert("Insufficient balance.");
      return;
    }

    if ((profile.totalWon || 0) < withdrawAmount) {
      alert("Insufficient winnings balance. You can only withdraw from your winnings.");
      return;
    }

    setSubmitting(true);
    try {
      await runTransaction(db, async (transaction) => {
        const userRef = doc(db, 'users', user.uid);
        const userDoc = await transaction.get(userRef);
        
        if (!userDoc.exists()) {
          throw new Error("User profile not found");
        }

        const userData = userDoc.data() as UserProfile;
        const currentBalance = userData.balance || 0;
        const currentTotalWon = userData.totalWon || 0;

        if (currentBalance < withdrawAmount) {
          throw new Error("Insufficient balance");
        }

        if (currentTotalWon < withdrawAmount) {
          throw new Error("Insufficient winnings balance");
        }

        // Deduct from balance and totalWon
        transaction.update(userRef, {
          balance: currentBalance - withdrawAmount,
          totalWon: currentTotalWon - withdrawAmount
        });

        // Create withdrawal request
        const withdrawalRef = doc(collection(db, 'withdrawalRequests'));
        transaction.set(withdrawalRef, {
          userId: user.uid,
          userDisplayName: user.displayName,
          amount: withdrawAmount,
          method,
          receiverNumber,
          status: 'pending',
          createdAt: new Date().toISOString()
        });
      });

      setSubmitted(true);
      alert("Withdrawal request submitted! Amount deducted from your balance and winnings.");
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? error.message : "Failed to submit request.");
      setSubmitting(false);
    }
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
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-600 to-emerald-400" />
        
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-600/10 rounded-xl flex items-center justify-center border border-emerald-600/20">
              <Wallet className="w-5 h-5 text-emerald-600" />
            </div>
            <h2 className="text-2xl font-black text-white uppercase italic tracking-tight">Withdraw <span className="text-emerald-600">Funds</span></h2>
          </div>
          <button onClick={onClose} className="p-2 text-zinc-500 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="bg-emerald-600/10 border border-emerald-600/20 rounded-2xl p-4 mb-8 flex gap-3">
          <AlertCircle className="w-5 h-5 text-emerald-500 shrink-0" />
          <p className="text-xs text-zinc-300 leading-relaxed">
            আপনার উইথড্র রিকোয়েস্ট অ্যাডমিন দ্বারা যাচাই করার পর আপনার নাম্বারে টাকা পাঠিয়ে দেওয়া হবে। উইথড্রল সীমা: ১০০ - ৫০০ টাকা। উইথড্র করার জন্য আপনাকে অন্তত একটি ম্যাচ খেলতে হবে।
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 text-center">
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Total Played</p>
            <p className="text-xl font-mono font-bold text-white">{profile.totalPlayed || 0} BDT</p>
          </div>
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 text-center">
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Total Won</p>
            <p className="text-xl font-mono font-bold text-emerald-500">{profile.totalWon || 0} BDT</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-3 gap-3">
            {(['bkash', 'nagad', 'rocket'] as const).map(m => (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={`py-3 rounded-xl border font-bold uppercase text-[10px] tracking-widest transition-all ${
                  method === m ? "bg-emerald-600 border-emerald-500 text-white" : "bg-zinc-950 border-zinc-800 text-zinc-500 hover:border-zinc-700"
                }`}
              >
                {m}
              </button>
            ))}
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
                max={profile.balance}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl px-4 py-4 text-white font-bold focus:outline-none focus:border-emerald-500 transition-all"
              />
              <p className="text-[10px] text-zinc-500 text-right">Available Balance: {profile.balance} BDT</p>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Receive Number ({method})</label>
              <div className="relative">
                <Smartphone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                <input 
                  required
                  type="text" 
                  value={receiverNumber}
                  onChange={(e) => setReceiverNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-11 pr-4 py-4 text-white font-bold focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>
          </div>

          <button 
            disabled={submitting || submitted}
            className={`w-full text-white py-4 rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg active:scale-95 disabled:opacity-50 ${
              submitting || submitted 
                ? 'bg-blue-600 shadow-blue-600/20 cursor-default' 
                : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
            }`}
          >
            {submitted ? 'Submitted' : submitting ? 'Submitting...' : 'Request Withdrawal'}
          </button>
        </form>
      </motion.div>
    </div>
  );
};

export default WithdrawModal;
