import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, ChevronRight } from 'lucide-react';
import { collection, query, orderBy, limit, onSnapshot, where } from 'firebase/firestore';
import { db } from '../firebase';
import { Tournament, AppSettings } from '../types';
import { formatCurrency } from '../lib/sharedUtils';
import { Link } from 'react-router-dom';

interface Winner {
  id: string;
  tournamentTitle: string;
  userDisplayName: string;
  amount: number;
}

const Live = ({ settings }: { settings: AppSettings | null }) => {
  const [winners, setWinners] = useState<Winner[]>([]);

  useEffect(() => {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const q = query(
      collection(db, 'winners'), 
      where('createdAt', '>=', twentyFourHoursAgo),
      orderBy('createdAt', 'desc'), 
      limit(5)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setWinners(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Winner)));
    }, (error) => {
      console.error("Error fetching winners:", error);
    });
    return unsubscribe;
  }, []);

  return (
    <Link to="/winners">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ scale: 1.02 }}
        className="bg-zinc-900 border border-zinc-800 rounded-[2rem] p-6 space-y-4 cursor-pointer group hover:border-yellow-500/30 transition-all"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-yellow-500" />
            <h2 className="text-xl font-black text-white uppercase italic tracking-tight">লাইভ টুর্নামেন্ট উইন</h2>
          </div>
          <ChevronRight className="w-5 h-5 text-zinc-600 group-hover:text-yellow-500 transition-colors" />
        </div>
        
        <div className="space-y-3">
          <AnimatePresence>
            {winners.length === 0 ? (
              <p className="text-zinc-500 text-sm">বর্তমানে কোনো বিজয়ী নেই।</p>
            ) : (
              winners.map((winner) => (
                <motion.div 
                  key={winner.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center justify-between bg-zinc-950/50 p-3 rounded-xl border border-zinc-800/50 group-hover:border-yellow-500/20 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg overflow-hidden border border-red-600/30">
                      <img src={settings?.logoUrl || "https://i.ibb.co/VmqS3X3/ff-icon.png"} alt="" className="w-full h-full object-contain p-1" />
                    </div>
                    <div>
                      <p className="text-white font-bold text-sm">{winner.userDisplayName} <span className="text-emerald-500 text-[10px] ml-1">(Win)</span></p>
                      <p className="text-zinc-500 text-[10px] uppercase tracking-widest">{winner.tournamentTitle}</p>
                    </div>
                  </div>
                  <span className="text-yellow-500 font-black text-sm">{formatCurrency(winner.amount)}</span>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </Link>
  );
};

export default Live;
