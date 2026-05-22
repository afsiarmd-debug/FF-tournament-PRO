import React, { useState, useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, Link } from 'react-router-dom';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  onSnapshot, 
  collection, 
  query, 
  orderBy,
  updateDoc 
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { NotificationProvider } from './components/NotificationProvider';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  LogIn, 
  Download, 
  Shield, 
  Plus, 
  AlertCircle, 
  RefreshCw 
} from 'lucide-react';
import { UserProfile, Tournament, OperationType, AppSettings } from './types';
import { handleFirestoreError, formatCurrency } from './lib/sharedUtils';

// Lazy loaded components
const Navbar = lazy(() => import('./components/Navbar'));
const BottomNav = lazy(() => import('./components/BottomNav'));
const Home = lazy(() => import('./pages/Home'));
const MyMatches = lazy(() => import('./pages/MyMatches'));
const Share = lazy(() => import('./pages/Share'));
const TournamentDetails = lazy(() => import('./components/TournamentDetails'));
const Profile = lazy(() => import('./components/Profile'));
const AdminPanel = lazy(() => import('./components/AdminPanel'));
const InstallGuideModal = lazy(() => import('./components/InstallGuideModal'));
const Winners = lazy(() => import('./pages/Winners'));
const Results = lazy(() => import('./pages/Results'));
const Auth = lazy(() => import('./pages/Auth'));

const LoadingScreen = ({ settings }: { settings: AppSettings | null }) => {
  const [showRetry, setShowRetry] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShowRetry(true), 6000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center gap-6 p-4">
      <div className="relative">
        <motion.div
          animate={{ 
            scale: [1, 1.2, 1],
          }}
          transition={{ 
            duration: 2,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className="w-20 h-20 bg-black border-2 border-red-600 rounded-3xl flex items-center justify-center shadow-[0_0_40px_rgba(220,38,38,0.4)] p-3 relative z-10"
        >
          {settings?.logoUrl ? (
            <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-contain" />
          ) : (
            <Trophy className="text-white w-10 h-10" />
          )}
        </motion.div>
        <div className="absolute inset-0 bg-orange-600/20 blur-xl rounded-full animate-pulse" />
      </div>
      <div className="space-y-3 text-center">
        <h2 className="text-white font-black uppercase italic tracking-widest text-base sm:text-lg">
          {settings?.appName || 'FF TOURNAMENT'}
        </h2>
        <p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.3em]">Loading Arena...</p>
        <div className="w-48 h-1 bg-zinc-900 rounded-full overflow-hidden mx-auto">
          <motion.div 
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            className="w-full h-full bg-orange-600"
          />
        </div>
        
        {showRetry && (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={() => window.location.reload()}
            className="mt-6 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 text-[10px] font-black uppercase tracking-widest rounded-lg border border-white/5 transition-colors"
          >
            Tap to Refresh
          </motion.button>
        )}
      </div>
    </div>
  );
};

function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  // Ensure we have something for settings to prevent component crashes
  const effectiveSettings = settings || {
    maintenanceMode: false,
    maintenanceMessage: 'System under maintenance.',
    currencyName: '৳',
    minDeposit: 10,
    minWithdrawal: 100,
    contactEmail: 'support@example.com',
    telegramLink: '',
    whatsappLink: '',
    youtubeLink: '',
    logoUrl: 'https://i.ibb.co/VmqS3X3/ff-icon.png',
    appName: 'FF TOURNAMENT',
    heroBannerUrl: '',
    categoryIconUrl: '',
    imgbbApiKey: ''
  } as AppSettings;

  useEffect(() => {
    console.log("App initialization started...");
    
    // Safety timeout: if loading takes too long, force it to false
    const timer = setTimeout(() => {
      console.log("Safety timeout reached, forcing loading false");
      setLoading(false);
    }, 4000); // Increased to 4s for slower connections

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });

    let unsubProfile: (() => void) | null = null;
    let unsubSettings: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      console.log("Auth state changed:", user?.uid || "No user");
      setUser(user);
      
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (user) {
        const docRef = doc(db, 'users', user.uid);
        try {
          unsubProfile = onSnapshot(docRef, (snap) => {
            if (snap.exists()) {
              const data = snap.data() as UserProfile;
              if (user.email === 'afsiarmd@gmail.com' && data.role !== 'admin') {
                updateDoc(docRef, { role: 'admin' }).catch(e => console.error("Admin role update failed:", e));
              }
              setProfile(data);
            } else {
              const newProfile: UserProfile = {
                uid: user.uid,
                email: user.email || '',
                displayName: user.displayName || 'Player',
                photoURL: user.photoURL || '',
                role: user.email === 'afsiarmd@gmail.com' ? 'admin' : 'user',
                balance: 0,
                freeFireId: '',
                loyaltyPoints: 0,
                xp: 0,
                createdAt: new Date().toISOString()
              };
              setProfile(newProfile);
              setDoc(docRef, newProfile).catch(e => console.error("Profile creation failed:", e));
            }
            setLoading(false);
          }, (error) => {
            console.error("Profile listener error:", error);
            setLoading(false);
          });
        } catch (e) {
          console.error("Failed to setup profile listener", e);
          setLoading(false);
        }
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    // Global settings listener with error safety
    try {
      unsubSettings = onSnapshot(doc(db, 'settings', 'global'), (snap) => {
        if (snap.exists()) {
          console.log("Settings loaded from Firestore");
          const settingsData = snap.data() as AppSettings;
          setSettings(settingsData);
        } else {
          console.log("Settings document does not exist");
        }
        setLoading(false);
      }, (error) => {
        console.error("Settings listener error:", error);
        setLoading(false);
      });
    } catch (e) {
      console.error("Critical error setting up listener:", e);
      setLoading(false);
    }

    return () => {
      console.log("Cleaning up App listeners");
      unsubscribe();
      if (unsubProfile) unsubProfile();
      if (unsubSettings) unsubSettings();
      clearTimeout(timer);
    };
  }, []);

  // Update document title and favicon dynamically
  useEffect(() => {
    if (effectiveSettings.appName) {
      document.title = effectiveSettings.appName;
    }
    
    if (effectiveSettings.logoUrl) {
      let link: HTMLLinkElement | null = document.querySelector("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.getElementsByTagName('head')[0].appendChild(link);
      }
      link.href = effectiveSettings.logoUrl;
    }
  }, [effectiveSettings.appName, effectiveSettings.logoUrl]);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } catch (error) {
      console.error("Install prompt error:", error);
    }
  };

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error("Login failed", error);
      if (error.code === 'auth/popup-blocked') {
        alert('Please allow popups for this site to login.');
      } else {
        alert(`Login failed: ${error.message}`);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  const formatCurrencyWithSettings = (amount: number) => formatCurrency(amount, settings?.currencyName);

  if (loading && !settings) return <LoadingScreen settings={null} />;
  
  if (profile?.isBanned) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 max-w-md w-full text-center space-y-6">
          <div className="w-16 h-16 bg-red-900/20 rounded-2xl flex items-center justify-center mx-auto border border-red-900/30">
            <Shield className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="text-2xl font-black text-white uppercase italic tracking-tight">Account Banned</h2>
          <p className="text-zinc-500">Your account has been permanently banned for violating our terms of service (e.g., using hacks).</p>
          <button 
            onClick={() => signOut(auth)}
            className="w-full flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-white py-4 rounded-xl font-bold transition-all"
          >
            <LogIn className="w-5 h-5" />
            LOGOUT
          </button>
        </div>
      </div>
    );
  }

  // Maintenance Screen - Enhanced blocking
  if (effectiveSettings.maintenanceMode && profile?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-4 sm:p-6 text-center">
        <div className="fixed inset-0 bg-orange-600/5 animate-pulse pointer-events-none" />
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-10 max-w-md sm:max-w-lg w-full space-y-6 sm:space-y-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-orange-600/10 blur-3xl rounded-full -mr-16 -mt-16" />
          
          <div className="relative">
            <div className="w-16 h-16 sm:w-24 sm:h-24 bg-orange-600/20 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto border border-orange-600/30 rotate-12 mb-4 sm:mb-8">
              <RefreshCw className="w-8 h-8 sm:w-12 sm:h-12 text-orange-500 animate-spin-slow" />
            </div>
          </div>
          
          <div className="space-y-3 sm:space-y-4">
            <h2 className="text-2xl sm:text-4xl font-black text-white uppercase italic tracking-tighter leading-none">
              System <span className="text-orange-500">Repairing</span>
            </h2>
            <div className="h-0.5 sm:h-1 w-12 sm:w-20 bg-orange-600 mx-auto rounded-full" />
            <p className="text-zinc-400 leading-relaxed font-semibold text-sm sm:text-lg">
              {effectiveSettings.maintenanceMessage || 'The tournament system is currently being fixed. Please wait for a few hours.'}
            </p>
          </div>

          <div className="pt-6 space-y-4">
            <div className="flex items-center justify-center gap-3 text-zinc-500">
              <AlertCircle className="w-4 h-4" />
              <span className="text-[10px] uppercase font-black tracking-[0.2em]">Maintenance Mode Active</span>
            </div>
            
            <button 
              onClick={() => window.location.reload()}
              className="w-full h-12 sm:h-16 flex items-center justify-center gap-3 bg-white text-black hover:bg-zinc-200 rounded-xl sm:rounded-2xl font-black text-xs sm:text-sm uppercase tracking-widest transition-all active:scale-95"
            >
              <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5" />
              Check Status
            </button>
            
            {user && (
              <button 
                onClick={() => signOut(auth)}
                className="w-full text-zinc-600 hover:text-zinc-400 font-bold text-xs uppercase tracking-widest transition-colors py-2"
              >
                Logout from Account
              </button>
            )}
          </div>
        </div>
        
        <p className="mt-8 text-zinc-600 font-bold text-[10px] uppercase tracking-[0.3em]">
          Technical Department • FF Tournament Pro
        </p>
      </div>
    );
  }

  return (
    <NotificationProvider>
      <Router>
        <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-orange-600 selection:text-white">
            <motion.div 
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              className="fixed top-0 left-0 right-0 h-1 bg-orange-600 z-50 origin-left"
            />
            
            <Suspense fallback={<LoadingScreen settings={effectiveSettings} />}>
              <Navbar 
                user={user} 
                profile={profile} 
                settings={effectiveSettings}
                handleLogin={handleLogin} 
                handleLogout={handleLogout}
                formatCurrency={formatCurrencyWithSettings}
                installPrompt={deferredPrompt}
                onInstall={handleInstallClick}
                onShowInstallGuide={() => setShowInstallGuide(true)}
              />
              
              <main className="pb-20">
                <Routes>
                  <Route path="/" element={<Home user={user} profile={profile} settings={effectiveSettings} />} />
                  <Route path="/tournament/:id" element={
                    <TournamentDetails 
                      user={user} 
                      profile={profile} 
                      settings={effectiveSettings}
                      handleFirestoreError={handleFirestoreError}
                      formatCurrency={formatCurrencyWithSettings}
                    />
                  } />
                  <Route path="/my-matches" element={
                    <MyMatches 
                      user={user} 
                      profile={profile} 
                      settings={effectiveSettings}
                    />
                  } />
                  <Route path="/share" element={<Share />} />
                  <Route path="/profile" element={
                    <Profile 
                      user={user} 
                      profile={profile} 
                      settings={effectiveSettings}
                      handleFirestoreError={handleFirestoreError}
                      formatCurrency={formatCurrencyWithSettings}
                    />
                  } />
                  <Route path="/admin" element={
                    <AdminPanel 
                      profile={profile} 
                      settings={effectiveSettings}
                      handleFirestoreError={handleFirestoreError}
                      formatCurrency={formatCurrencyWithSettings}
                    />
                  } />
                  <Route path="/winners" element={<Winners profile={profile} />} />
                  <Route path="/results" element={<Results profile={profile} settings={effectiveSettings} />} />
                  <Route path="/auth" element={<Auth settings={effectiveSettings} />} />
                  <Route path="*" element={<Home user={user} profile={profile} settings={effectiveSettings} />} />
                </Routes>
              </main>
  
              <BottomNav />
              
              <footer className="bg-zinc-950 border-t border-zinc-900 py-12 pb-24 md:pb-12">
                <div className="max-w-7xl mx-auto px-4 text-center space-y-4">
                  <div className="flex items-center justify-center gap-2 mb-4">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 border-2 border-zinc-800 rounded-full flex items-center justify-center bg-black overflow-hidden p-0.5">
                      {effectiveSettings.logoUrl ? (
                         <img src={effectiveSettings.logoUrl} alt="Footer Logo" className="w-full h-full object-contain rounded-full" />
                      ) : (
                        <Trophy className="text-orange-600 w-4 h-4 sm:w-5 sm:h-5" />
                      )}
                    </div>
                    <span className="font-bold text-sm sm:text-base tracking-widest uppercase italic text-zinc-500">{effectiveSettings.appName || "FF Tournament Pro"}</span>
                  </div>
                  <p className="text-zinc-600 text-xs uppercase tracking-widest font-bold">
                    © {new Date().getFullYear()} {effectiveSettings.appName || "FF Tournament Pro"}. All rights reserved.
                  </p>
                  <div className="flex justify-center gap-6 text-[10px] font-black uppercase tracking-widest text-zinc-700">
                    <a href="#" className="hover:text-orange-600 transition-colors">Privacy Policy</a>
                    <a href="#" className="hover:text-orange-600 transition-colors">Terms of Service</a>
                    <a href="#" className="hover:text-orange-600 transition-colors">Contact Us</a>
                  </div>
                </div>
              </footer>
              
              <InstallGuideModal isOpen={showInstallGuide} onClose={() => setShowInstallGuide(false)} />
            </Suspense>
          </div>
        </Router>
      </NotificationProvider>
    );
}

export default App;
