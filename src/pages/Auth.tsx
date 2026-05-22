import React, { useState } from 'react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider,
  sendPasswordResetEmail
} from 'firebase/auth';
import { useNavigate, Link } from 'react-router-dom';
import { auth } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';
import { AppSettings } from '../types';
import { 
  Mail, 
  Lock, 
  User, 
  ArrowRight, 
  Trophy, 
  AlertCircle, 
  Loader2,
  ChevronLeft
} from 'lucide-react';

const Auth = ({ settings }: { settings: AppSettings | null }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      // Using signInWithPopup for the best experience in this environment
      await signInWithPopup(auth, provider);
      navigate('/');
    } catch (err: any) {
      console.error("Google Auth error:", err);
      if (err.code === 'auth/operation-not-allowed') {
        setError("Google Login is not enabled in Firebase Console. Please enable it in Authentication -> Sign-in method.");
      } else if (err.code === 'auth/popup-blocked') {
        setError("Popup blocked! Please allow popups for this site or open in a direct browser.");
      } else if (err.message.includes('disallowed_useragent')) {
        setError("Error: disallowed_useragent. Please open this link in Chrome or Safari browser directly, not inside an app.");
      } else if (err.code === 'auth/network-request-failed' || err.message?.includes('network-request-failed')) {
        setError("আইফ্রেম প্রিভিউতে গুগল লগইন ব্লক হয়েছে! দয়া করে উপরের ডানদিকের Popout বাটনে ক্লিক করে অ্যাপটি সরাসরি নতুন ট্যাবে ওপেন করে লগইন করুন।");
      } else if (err.code !== 'auth/popup-closed-by-user') {
        setError(err.message || "Failed to login. Please try opening in Chrome/Safari.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 sm:p-6 overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-orange-600/10 blur-[120px] rounded-full -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-red-600/5 blur-[120px] rounded-full translate-x-1/2 translate-y-1/2" />
      </div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="bg-zinc-900/50 backdrop-blur-2xl border border-zinc-800 rounded-[2.5rem] p-10 sm:p-12 shadow-2xl space-y-10 text-center relative overflow-hidden group">
          {/* Animated Background Glow */}
          <div className="absolute -inset-24 bg-orange-600/5 blur-3xl rounded-full group-hover:bg-orange-600/10 transition-colors duration-700" />
          
          <div className="relative space-y-6">
            <div className="w-20 h-20 bg-black border-2 border-red-600 rounded-3xl flex items-center justify-center mx-auto shadow-[0_0_40px_rgba(220,38,38,0.4)] p-3 transform hover:rotate-6 transition-transform">
              <img src={settings?.logoUrl || "https://i.ibb.co/VmqS3X3/ff-icon.png"} alt="Logo" className="w-full h-full object-contain" />
            </div>
            
            <div className="space-y-2">
              <h1 className="text-4xl font-black text-white uppercase italic tracking-tighter leading-none">
                {loading ? 'Processing...' : (error?.includes('enable') ? 'Action Required' : (settings?.appName || 'Player Login'))}
              </h1>
              <p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.2em] max-w-[250px] mx-auto leading-relaxed">
                {error?.includes('enable') 
                  ? 'Please contact Admin to enable Google Login in Firebase Console' 
                  : 'Fastest way to join the tournament arena'}
              </p>
            </div>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-red-500/10 border border-red-500/20 p-4 rounded-xl flex items-center gap-3 text-red-500 text-[10px] font-black uppercase tracking-widest"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative space-y-6">
            <button 
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full bg-white hover:bg-zinc-100 text-black py-4.5 rounded-2xl font-black text-sm uppercase tracking-widest transition-all flex items-center justify-center gap-4 shadow-xl shadow-white/5 active:scale-95 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin text-orange-600" />
              ) : (
                <>
                  <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="" className="w-5 h-5" />
                  Continue with Google
                </>
              )}
            </button>
            
            <div className="flex items-center justify-center gap-2 text-zinc-600 text-[10px] font-black uppercase tracking-widest pb-2">
              <Lock className="w-3 h-3" />
              Secure Authentication
            </div>

            {/* Browser Note */}
            <div className="pt-2 px-4 py-3 bg-orange-500/5 rounded-2xl border border-orange-500/10 space-y-1 text-left">
              <p className="text-[10px] text-zinc-500 font-medium leading-relaxed">
                <span className="text-orange-500 font-black">প্রিভিউ নোটিফিকেশন:</span> ব্রাউজারের আইফ্রেম সিকিউরিটির কারণে প্রিভিউতে গুগল লগইন ব্লক হতে পারে। দয়া করে উপরের <strong>"Popout" / "Open in a new window"</strong> বাটনে ক্লিক করে সরাসরি নতুন ব্রাউজার ট্যাবে লগইন সম্পূর্ণ করুন।
              </p>
              <div className="border-t border-zinc-500/10 my-1 pb-1" />
              <p className="text-[9px] text-zinc-500 font-medium leading-relaxed">
                <span className="text-blue-500 font-black">NOTE:</span> If logins or third-party cookies are blocked by your browser's iframe security, please open the development URL directly in a new tab using the top-right <strong>Popout</strong> icon.
              </p>
            </div>
          </div>
          
          <Link to="/" className="inline-flex items-center gap-2 text-zinc-500 hover:text-white transition-colors text-[10px] font-black uppercase tracking-widest group">
            <ChevronLeft className="w-3 h-3 group-hover:-translate-x-1 transition-transform" />
            Back to Home
          </Link>
        </div>
      </motion.div>
    </div>
  );
};

export default Auth;
