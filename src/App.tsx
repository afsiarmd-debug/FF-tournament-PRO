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
  orderBy 
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { motion, AnimatePresence } from 'framer-motion';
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

// Lazy loaded components
const Navbar = lazy(() => import('./components/Navbar'));
const BottomNav = lazy(() => import('./components/BottomNav'));
const Home = lazy(() => import('./pages/Home'));
const MyMatches = lazy(() => import('./pages/MyMatches'));
const Share = lazy(() => import('./pages/Share'));
const TournamentDetails = lazy(() => import('./components/TournamentDetails'));
const Profile = lazy(() => import('./components/Profile'));
const AdminPanel = lazy(() => import('./components/AdminPanel'));
const AIAssistant = lazy(() => import('./components/AIAssistant'));
const InstallGuideModal = lazy(() => import('./components/InstallGuideModal'));
const Winners = lazy(() => import('./pages/Winners'));
const Results = lazy(() => import('./pages/Results'));

// Error handling
export const handleFirestoreError = (error: unknown, operationType: OperationType, path: string | null) => {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error Details:', JSON.stringify(errInfo, null, 2));
  
  // If it's a permission error, we might want to show a more specific message in the console
  if (errInfo.error.includes('permission-denied')) {
    console.warn(`🔒 Permission Denied on ${operationType} at path: ${path}. Check firestore.rules and ensure user is properly authenticated/authorized.`);
  }
};

export const formatCurrency = (amount: number, currencyName?: string) => {
  const name = currencyName || '৳';
  if (name.length === 1) {
    return `${name}${amount.toLocaleString()}`;
  }
  return `${amount.toLocaleString()} ${name}`;
};

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 max-w-md w-full text-center space-y-6">
            <div className="w-16 h-16 bg-red-900/20 rounded-2xl flex items-center justify-center mx-auto border border-red-900/30">
              <AlertCircle className="w-8 h-8 text-red-500" />
            </div>
            <h2 className="text-2xl font-black text-white uppercase italic tracking-tight">Something went wrong</h2>
            <p className="text-zinc-500">The application encountered an unexpected error. Please try refreshing the page.</p>
            <button 
              onClick={() => window.location.reload()}
              className="w-full flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-700 text-white py-4 rounded-xl font-bold transition-all"
            >
              <RefreshCw className="w-5 h-5" />
              REFRESH PAGE
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const LoadingScreen = () => (
  <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center gap-6">
    <motion.div
      animate={{ 
        scale: [1, 1.2, 1],
        rotate: [0, 180, 360]
      }}
      transition={{ 
        duration: 2,
        repeat: Infinity,
        ease: "easeInOut"
      }}
      className="w-16 h-16 bg-orange-600 rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(234,88,12,0.3)]"
    >
      <Trophy className="text-white w-8 h-8" />
    </motion.div>
    <div className="space-y-2 text-center">
      <h2 className="text-white font-black uppercase italic tracking-widest text-sm">Loading Experience</h2>
      <div className="w-32 h-1 bg-zinc-900 rounded-full overflow-hidden">
        <motion.div 
          initial={{ x: "-100%" }}
          animate={{ x: "100%" }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          className="w-full h-full bg-orange-600"
        />
      </div>
    </div>
  </div>
);

function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  useEffect(() => {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });

    let unsubProfile: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      
      // Clean up previous profile listener if exists
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (user) {
        const docRef = doc(db, 'users', user.uid);
        
        // Use onSnapshot immediately for faster feedback
        unsubProfile = onSnapshot(docRef, async (snap) => {
          if (snap.exists()) {
            setProfile(snap.data() as UserProfile);
          } else {
            // Profile doesn't exist, create it optimistically
            const newProfile: UserProfile = {
              uid: user.uid,
              email: user.email || '',
              displayName: user.displayName || 'Player',
              photoURL: user.photoURL || '',
              role: user.email === 'afsiarmd@gmail.com' ? 'admin' : 'user',
              balance: 0,
              freeFireId: '',
              createdAt: new Date().toISOString()
            };
            
            // Set state immediately (Optimistic UI)
            setProfile(newProfile);
            
            // Save to Firestore in background
            try {
              await setDoc(docRef, newProfile);
            } catch (error) {
              console.error("Error creating profile:", error);
            }
          }
          // Stop loading as soon as we have profile data (or optimistic data)
          setLoading(false);
        }, (error) => {
          console.error("Profile listener error:", error);
          setLoading(false);
        });
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    // Listen for global settings
    const unsubSettings = onSnapshot(doc(db, 'settings', 'global'), (snap) => {
      if (snap.exists()) setSettings(snap.data() as AppSettings);
    });

    return () => {
      unsubscribe();
      if (unsubProfile) unsubProfile();
      unsubSettings();
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed", error);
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

  if (loading) return <LoadingScreen />;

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

  return (
    <ErrorBoundary>
      <Router>
        <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-orange-600 selection:text-white">
          <motion.div 
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            className="fixed top-0 left-0 right-0 h-1 bg-orange-600 z-50 origin-left"
          />
          
          <Suspense fallback={<LoadingScreen />}>
            <Navbar 
              user={user} 
              profile={profile} 
              settings={settings}
              handleLogin={handleLogin} 
              handleLogout={handleLogout}
              formatCurrency={formatCurrencyWithSettings}
              installPrompt={deferredPrompt}
              onInstall={handleInstallClick}
              onShowInstallGuide={() => setShowInstallGuide(true)}
            />
            
            <main className="pb-20">
              <Routes>
                <Route path="/" element={<Home user={user} profile={profile} settings={settings} />} />
                <Route path="/tournament/:id" element={
                  <TournamentDetails 
                    user={user} 
                    profile={profile} 
                    settings={settings}
                    handleFirestoreError={handleFirestoreError}
                    formatCurrency={formatCurrencyWithSettings}
                  />
                } />
                <Route path="/my-matches" element={
                  <MyMatches 
                    user={user} 
                    profile={profile} 
                    settings={settings}
                  />
                } />
                <Route path="/share" element={<Share />} />
                <Route path="/profile" element={
                  <Profile 
                    user={user} 
                    profile={profile} 
                    settings={settings}
                    handleFirestoreError={handleFirestoreError}
                    formatCurrency={formatCurrencyWithSettings}
                  />
                } />
                <Route path="/admin" element={
                  <AdminPanel 
                    profile={profile} 
                    settings={settings}
                    handleFirestoreError={handleFirestoreError}
                    formatCurrency={formatCurrencyWithSettings}
                  />
                } />
                <Route path="/winners" element={<Winners profile={profile} />} />
                <Route path="/results" element={<Results profile={profile} />} />
              </Routes>
            </main>

            <BottomNav />
            
            <footer className="bg-zinc-950 border-t border-zinc-900 py-12 pb-24 md:pb-12">
              <div className="max-w-7xl mx-auto px-4 text-center space-y-4">
                <div className="flex items-center justify-center gap-2 mb-4">
                  <div className="w-6 h-6 bg-zinc-800 rounded flex items-center justify-center">
                    <Trophy className="text-orange-600 w-4 h-4" />
                  </div>
                  <span className="font-bold text-sm tracking-widest uppercase italic text-zinc-500">FF Tournament Pro</span>
                </div>
                <p className="text-zinc-600 text-xs uppercase tracking-widest font-bold">
                  © {new Date().getFullYear()} FF Tournament Pro. All rights reserved.
                </p>
                <div className="flex justify-center gap-6 text-[10px] font-black uppercase tracking-widest text-zinc-700">
                  <a href="#" className="hover:text-orange-600 transition-colors">Privacy Policy</a>
                  <a href="#" className="hover:text-orange-600 transition-colors">Terms of Service</a>
                  <a href="#" className="hover:text-orange-600 transition-colors">Contact Us</a>
                </div>
              </div>
            </footer>
            
            <AIAssistant 
              profile={profile} 
              settings={settings}
              formatCurrency={formatCurrencyWithSettings}
            />
            <InstallGuideModal isOpen={showInstallGuide} onClose={() => setShowInstallGuide(false)} />
          </Suspense>
        </div>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
