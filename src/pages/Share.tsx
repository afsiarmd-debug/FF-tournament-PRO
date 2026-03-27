import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Share2, 
  Copy, 
  Check, 
  Download, 
  Smartphone, 
  QrCode,
  MessageCircle
} from 'lucide-react';

const Share = () => {
  const [copied, setCopied] = useState(false);
  const shareUrl = 'https://ais-pre-htn3jf7uwxpguhuon5gn3w-622628962171.asia-southeast1.run.app';
  
  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    const shareData = {
      title: 'FF Tournament Pro',
      text: 'Join the best Free Fire tournaments and win prizes!',
      url: shareUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        handleCopy();
      }
    } catch (err) {
      console.error('Error sharing:', err);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-8 space-y-8 pb-24">
      <div className="text-center space-y-2">
        <div className="w-16 h-16 bg-orange-600 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-orange-600/20 mb-4">
          <Share2 className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-3xl font-black text-white uppercase italic tracking-tight">
          Share & <span className="text-orange-600">Earn</span>
        </h1>
        <p className="text-zinc-500 font-medium">Invite your friends to join the tournament.</p>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-6">
        <div className="bg-white p-4 rounded-2xl w-fit mx-auto">
          <QrCode className="w-32 h-32 text-black" />
        </div>
        
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Share Link</label>
          <div className="flex gap-2">
            <div className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-zinc-400 text-sm font-mono truncate">
              {shareUrl}
            </div>
            <button 
              onClick={handleCopy}
              className="bg-zinc-800 hover:bg-zinc-700 text-white p-3 rounded-xl transition-colors"
            >
              {copied ? <Check className="w-5 h-5 text-emerald-500" /> : <Copy className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <button 
          onClick={handleShare}
          className="w-full bg-orange-600 hover:bg-orange-700 text-white py-4 rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg shadow-orange-600/20 active:scale-95 flex items-center justify-center gap-2"
        >
          <Share2 className="w-5 h-5" />
          Share Now
        </button>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-black text-white uppercase italic tracking-tight text-center">
          Download App
        </h2>
        
        <div className="grid grid-cols-1 gap-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex items-center gap-4">
            <div className="w-12 h-12 bg-zinc-800 rounded-xl flex items-center justify-center shrink-0">
              <Smartphone className="w-6 h-6 text-zinc-400" />
            </div>
            <div>
              <h3 className="font-bold text-white">Android App</h3>
              <p className="text-xs text-zinc-500">Install for better experience</p>
            </div>
            <button className="ml-auto bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-widest transition-colors">
              Install
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Share;
