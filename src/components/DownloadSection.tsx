import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Download, 
  Smartphone, 
  Apple, 
  Check, 
  Smartphone as AndroidIcon, 
  Info,
  ArrowRight
} from 'lucide-react';

const DownloadSection = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });

    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    });
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  return (
    <section className="py-12 md:py-24 relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-orange-600/5 blur-[120px] rounded-full" />
      
      <div className="max-w-7xl mx-auto px-4 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-600/10 rounded-full border border-orange-600/20">
              <Smartphone className="w-4 h-4 text-orange-600" />
              <span className="text-[10px] font-black text-orange-600 uppercase tracking-widest">Mobile Experience</span>
            </div>
            
            <div className="space-y-4">
              <h2 className="text-4xl md:text-6xl font-black text-white uppercase italic tracking-tighter leading-none">
                Download Our <br />
                <span className="text-orange-600">Mobile App</span>
              </h2>
              <p className="text-zinc-400 text-lg max-w-lg">
                সেরা গেমিং অভিজ্ঞতার জন্য আমাদের অ্যাপটি আপনার ফোনে ইনস্টল করুন। সরাসরি টুর্নামেন্টে জয়েন করুন এবং নোটিফিকেশন পান।
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <button 
                onClick={handleInstall}
                className="flex items-center justify-center gap-3 bg-orange-600 hover:bg-orange-700 text-white px-8 py-4 rounded-2xl font-black transition-all hover:scale-105 active:scale-95 shadow-xl shadow-orange-600/20"
              >
                <Download className="w-5 h-5" />
                INSTALL APP ON PHONE
              </button>
              
              <motion.a 
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                href="/app/tournament-app.apk"
                download="tournament-app.apk"
                className="flex items-center justify-center gap-3 bg-zinc-900 border border-zinc-800 text-white px-8 py-4 rounded-2xl font-black transition-all hover:bg-zinc-800"
              >
                <Download className="w-5 h-5" />
                DOWNLOAD APK
              </motion.a>
            </div>

            <div className="pt-4">
              <p className="text-[10px] text-zinc-600 uppercase font-black tracking-widest mb-4">Available on</p>
              <div className="flex flex-wrap gap-4">
                <div className="flex items-center gap-3 bg-black border border-zinc-800 px-6 py-3 rounded-xl cursor-pointer hover:border-zinc-600 transition-all">
                  <svg viewBox="0 0 24 24" className="w-6 h-6 fill-white">
                    <path d="M3.609 1.814L13.792 12 3.61 22.186c-.18.18-.31.41-.31.68 0 .55.45 1 1 1 .27 0 .5-.11.68-.31l10.87-10.87c.18-.18.31-.41.31-.68 0-.27-.13-.5-.31-.68L5.004.454C4.824.274 4.594.164 4.324.164c-.55 0-1 .45-1 1 0 .27.13.5.31.68l-.025-.03zM16.14 12l4.25 4.25c.18.18.31.41.31.68 0 .55-.45 1-1 1-.27 0-.5-.11-.68-.31L14.77 13.37c-.18-.18-.31-.41-.31-.68 0-.27.13-.5.31-.68L19.02 7.76c.18-.18.41-.31.68-.31.55 0 1 .45 1 1 0 .27-.13.5-.31.68L16.14 12z" />
                  </svg>
                  <div className="text-left">
                    <span className="block text-[8px] text-zinc-500 uppercase font-bold leading-none">Get it on</span>
                    <span className="text-sm text-white font-bold leading-none">Google Play</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4">
              <div className="p-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl">
                <AndroidIcon className="w-6 h-6 text-zinc-500 mb-2" />
                <span className="block text-white font-bold">Android</span>
                <span className="text-xs text-zinc-500 italic">Supports Android 8.0+</span>
              </div>
              <div className="p-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl">
                <Apple className="w-6 h-6 text-zinc-500 mb-2" />
                <span className="block text-white font-bold">iOS</span>
                <span className="text-xs text-zinc-500 italic">Add to Home Screen</span>
              </div>
            </div>
          </div>

          <div className="relative">
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true }}
              className="relative z-10 bg-zinc-900 border border-zinc-800 rounded-[3rem] p-4 shadow-2xl"
            >
              <div className="bg-zinc-950 rounded-[2.5rem] overflow-hidden aspect-[9/19] relative border border-zinc-800">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-zinc-900 rounded-b-2xl z-20" />
                <img 
                  src="https://picsum.photos/seed/app-preview/400/800" 
                  alt="App Preview" 
                  className="w-full h-full object-cover opacity-50"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center space-y-4">
                  <Trophy className="w-16 h-16 text-orange-600" />
                  <h3 className="text-2xl font-black text-white uppercase italic">Ready to Win?</h3>
                  <p className="text-zinc-500 text-sm">Join thousands of players and start winning today.</p>
                </div>
              </div>
            </motion.div>
            
            <div className="absolute -top-12 -right-12 w-48 h-48 bg-orange-600/20 blur-[60px] rounded-full" />
            <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-orange-600/10 blur-[60px] rounded-full" />
          </div>
        </div>
      </div>
    </section>
  );
};

const Trophy = ({ className }: { className?: string }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
  </svg>
);

export default DownloadSection;
