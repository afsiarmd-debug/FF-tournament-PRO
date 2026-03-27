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
      url: 'https://ais-pre-htn3jf7uwxpguhuon5gn3w-622628962171.asia-southeast1.run.app',
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        // Fallback for browsers that don't support navigator.share
        navigator.clipboard.writeText(shareData.url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        alert('Link copied to clipboard!');
      }
    } catch (err) {
      console.error('Error sharing:', err);
    }
  };

  return (
    <nav className="sticky top-0 z-40 bg-zinc-950/80 backdrop-blur-md border-b border-zinc-900">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center">
            <Trophy className="text-white w-5 h-5" />
          </div>
          <span className="font-bold text-xl tracking-tight text-white hidden sm:block uppercase italic">FF Tournament</span>
        </Link>

        <div className="flex items-center gap-2 md:gap-4">
          {user ? (
            <div className="flex items-center gap-4">
              {profile?.role === 'admin' && (
                <Link 
                  to="/admin" 
                  className="hidden sm:flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-100 px-3 py-1.5 rounded-lg border border-zinc-800 transition-all"
                >
                  <Shield className="w-4 h-4 text-orange-500" />
                  <span className="text-xs font-bold uppercase">Admin</span>
                </Link>
              )}
              <div className="hidden md:flex flex-col items-end">
                <span className="text-sm font-medium text-zinc-100">{user.displayName}</span>
                <span className="text-xs text-orange-500 font-mono font-bold">{formatCurrency(profile?.balance || 0)}</span>
              </div>
              <Link to="/profile">
                {user.photoURL ? (
                  <img 
                    src={user.photoURL} 
                    alt="Profile" 
                    className="w-8 h-8 rounded-full border border-zinc-700 hover:border-orange-500 transition-all"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center">
                    <Users className="w-4 h-4 text-zinc-500" />
                  </div>
                )}
              </Link>
              <button 
                onClick={handleLogout}
                className="p-2 text-zinc-400 hover:text-white transition-colors"
                title="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <button 
              onClick={handleLogin}
              className="flex items-center gap-2 bg-orange-600 hover:bg-orange-700 text-white px-6 py-2.5 rounded-xl font-black transition-all uppercase text-xs tracking-widest shadow-lg shadow-orange-600/20 active:scale-95"
            >
              <LogIn className="w-4 h-4" />
              <span>Login</span>
            </button>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
