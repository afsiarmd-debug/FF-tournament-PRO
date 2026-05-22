import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Trophy, 
  Share2, 
  Check, 
  LogIn, 
  LogOut, 
  Shield,
  Download,
  Users
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { UserProfile, AppSettings } from '../types';

interface NavbarProps {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  settings?: AppSettings | null;
  handleLogin: () => void;
  handleLogout: () => void;
  formatCurrency: (amount: number) => string;
  installPrompt: any;
  onInstall: () => void;
  onShowInstallGuide: () => void;
}

const Navbar = ({ user, profile, settings, handleLogin, handleLogout, formatCurrency, installPrompt, onInstall, onShowInstallGuide }: NavbarProps) => {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareData = {
      title: 'FF Tournament Pro',
      text: 'Join the best Free Fire tournaments and win prizes!',
      url: window.location.origin,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        // Fallback for browsers that don't support navigator.share
        navigator.clipboard.writeText(shareData.url).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        alert('Link copied to clipboard!');
      }
    } catch (err: any) {
      // Don't show error if user cancelled the share
      if (err.name !== 'AbortError' && !err.message?.includes('canceled')) {
        console.error('Error sharing:', err);
      }
    }
  };

  return (
    <nav className="sticky top-0 z-40 bg-zinc-950/80 backdrop-blur-md border-b border-zinc-900">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-1.5 sm:gap-2">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 border-red-600 p-0.5 bg-black overflow-hidden">
            <img 
              src={settings?.logoUrl || "https://i.ibb.co/VmqS3X3/ff-icon.png"} 
              alt="Logo" 
              className="w-full h-full object-contain rounded-full scale-110" 
            />
          </div>
          <span className="font-black text-lg sm:text-xl tracking-tighter text-white uppercase italic">{settings?.appName || "FF Tournament"}</span>
        </Link>

        <div className="flex items-center gap-2 md:gap-4">
          {user ? (
            <div className="flex items-center gap-2 sm:gap-4">
              {profile?.role === 'admin' && (
                <Link 
                  to="/admin" 
                  className="hidden sm:flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-100 px-3 py-1.5 rounded-lg border border-zinc-800 transition-all"
                >
                  <Shield className="w-3.5 h-3.5 text-orange-500" />
                  <span className="text-[10px] font-bold uppercase tracking-widest">Admin</span>
                </Link>
              )}
              <div className="flex flex-col items-end mr-1">
                <span className="text-[10px] sm:text-xs text-orange-500 font-mono font-bold leading-tight">{formatCurrency(profile?.balance || 0)}</span>
              </div>
              <Link to="/profile">
                {user.photoURL ? (
                  <img 
                    src={user.photoURL} 
                    alt="Profile" 
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-zinc-700 hover:border-orange-500 transition-all"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center">
                    <Users className="w-3.5 h-3.5 text-zinc-500" />
                  </div>
                )}
              </Link>

              <button 
                onClick={handleShare}
                className="hidden md:flex items-center gap-2 bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-xl font-black transition-all uppercase text-xs tracking-widest shadow-lg shadow-orange-600/20 active:scale-95"
              >
                <Share2 className="w-4 h-4" />
                <span>Share App</span>
              </button>
            </div>
          ) : (
            <Link 
              to="/auth"
              className="flex items-center gap-2 bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 sm:px-6 sm:py-2.5 rounded-lg sm:rounded-xl font-black transition-all uppercase text-[10px] sm:text-xs tracking-widest shadow-lg shadow-orange-600/20 active:scale-95"
            >
              <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Login</span>
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
