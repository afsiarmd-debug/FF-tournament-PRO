import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Share2, 
  Copy, 
  Check, 
  MessageCircle,
  Users
} from 'lucide-react';

const ShareAppSection = () => {
  const [copied, setCopied] = useState(false);
  // Use the canonical URL for sharing
  // When running in AI Studio, window.location.origin points to the app's URL
  // We want to ensure we're sharing the base URL without internal paths if any
  const appUrl = window.location.origin;

  const handleCopy = () => {
    // If we're in the AI Studio editor, origin is the app's internal URL
    // which starts with ais-dev- or ais-pre-. This is the correct link to share.
    navigator.clipboard.writeText(appUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(err => {
      console.warn("Clipboard copy failed:", err);
    });
  };

  const handleWhatsAppShare = () => {
    const text = `Hey! Join me on FF Tournament Pro and win prizes! 🏆\nRegister here: ${appUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleMessengerShare = () => {
    // Messenger sharing via link (requires Facebook App ID usually, but simple link sharing works via fb-messenger:// or web intent)
    // Since direct Messenger intent is tricky on web without SDK, we'll use the Facebook Share Dialog which often includes Messenger option,
    // or simply copy link and alert user. 
    // A better approach for "Messenger" specifically on mobile is 'fb-messenger://share/?link=' but it's platform specific.
    // For web, we can use the Facebook sharer which is the standard way.
    window.open(`https://www.facebook.com/dialog/send?app_id=123456789&link=${encodeURIComponent(appUrl)}&redirect_uri=${encodeURIComponent(appUrl)}`, '_blank');
  };

  const handleTelegramShare = () => {
    const text = `Hey! Join me on FF Tournament Pro and win prizes! 🏆`;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(appUrl)}&text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <section className="py-12">
      <div className="bg-zinc-900 border border-zinc-800 rounded-[2.5rem] p-8 md:p-12 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-orange-600/5 blur-[100px] -mr-32 -mt-32" />
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center relative z-10">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600/10 rounded-full border border-emerald-600/20">
              <Users className="w-4 h-4 text-emerald-500" />
              <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Referral Program</span>
            </div>
            
            <h2 className="text-3xl md:text-5xl font-black text-white uppercase italic tracking-tighter leading-none">
              Share & Invite <br />
              <span className="text-orange-600">Your Friends</span>
            </h2>
            <div className="space-y-3">
              <p className="text-zinc-500 text-lg">
                আপনার বন্ধুদের ইনভাইট করুন এবং একসাথে টুর্নামেন্ট খেলুন। শেয়ার করতে নিচের বাটনগুলো ব্যবহার করুন।
              </p>
              <div className="bg-orange-500/10 border border-orange-500/20 p-4 rounded-2xl">
                <p className="text-[10px] text-orange-500 font-black uppercase tracking-[0.2em] mb-1">সতর্ক বার্তা / WARNING</p>
                <p className="text-xs text-zinc-300 leading-relaxed font-medium">
                  উপরে ব্রাউজারের অ্যাড্রেস বার থেকে লিঙ্ক কপি করবেন না। সেটি শেয়ার করলে "Page Not Found" দেখাবে। 
                  <span className="text-orange-500 font-bold ml-1 italic">শুধুমাত্র নিচের বাটনগুলো ব্যবহার করে শেয়ার করুন।</span>
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button 
              onClick={handleCopy}
              className="col-span-2 flex items-center justify-center gap-3 bg-zinc-950 border border-zinc-800 text-white px-8 py-4 rounded-2xl font-bold transition-all hover:bg-zinc-800 group"
            >
              {copied ? <Check className="w-5 h-5 text-emerald-500" /> : <Copy className="w-5 h-5 text-zinc-500 group-hover:text-white" />}
              {copied ? 'COPIED!' : 'COPY LINK'}
            </button>
            
            <button 
              onClick={handleWhatsAppShare}
              className="flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white px-4 py-4 rounded-2xl font-bold transition-all hover:scale-105 active:scale-95 shadow-lg shadow-[#25D366]/20"
            >
              <MessageCircle className="w-5 h-5" />
              <span className="text-xs uppercase tracking-wider">WhatsApp</span>
            </button>

            <button 
              onClick={handleTelegramShare}
              className="flex items-center justify-center gap-2 bg-[#0088cc] hover:bg-[#0077b5] text-white px-4 py-4 rounded-2xl font-bold transition-all hover:scale-105 active:scale-95 shadow-lg shadow-[#0088cc]/20"
            >
              <Share2 className="w-5 h-5" />
              <span className="text-xs uppercase tracking-wider">Telegram</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ShareAppSection;
