import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Megaphone } from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { AppSettings } from '../types';

const NewsTicker = () => {
  const [news, setNews] = useState<string[]>([
    "নতুন টুর্নামেন্ট শুরু হয়েছে! এখনই জয়েন করুন।",
    "বিকাশ এবং নগদে ডিপোজিট এখন আরও দ্রুত।",
    "রুম আইডি এবং পাসওয়ার্ড ম্যাচ শুরুর ১৫ মিনিট আগে দেওয়া হবে।",
    "আমাদের অফিসিয়াল অ্যাপ ডাউনলোড করুন সেরা অভিজ্ঞতার জন্য।"
  ]);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'global'), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as AppSettings;
        if (data.notice) {
          setNews(prev => [data.notice, ...prev.slice(0, 3)]);
        }
      }
    }, (error) => {
      console.error("NewsTicker settings error:", error);
    });
    return unsub;
  }, []);

  return (
    <div className="bg-orange-600/10 border-y border-orange-600/20 py-2 overflow-hidden flex items-center">
      <div className="flex items-center gap-2 px-4 bg-zinc-950 z-10 border-r border-orange-600/20">
        <Megaphone className="w-4 h-4 text-orange-600" />
        <span className="text-[10px] font-black uppercase italic text-orange-600 whitespace-nowrap">Latest News</span>
      </div>
      <div className="flex-1 overflow-hidden relative">
        <motion.div
          animate={{ x: ["100%", "-100%"] }}
          transition={{ 
            duration: 20, 
            repeat: Infinity, 
            ease: "linear" 
          }}
          className="flex gap-12 whitespace-nowrap"
        >
          {news.map((item, i) => (
            <span key={i} className="text-xs font-medium text-zinc-400">
              {item}
            </span>
          ))}
          {/* Duplicate for seamless loop */}
          {news.map((item, i) => (
            <span key={`dup-${i}`} className="text-xs font-medium text-zinc-400">
              {item}
            </span>
          ))}
        </motion.div>
      </div>
    </div>
  );
};

export default NewsTicker;
