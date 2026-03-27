import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  doc, 
  getDoc,
  updateDoc,
  deleteDoc,
  increment
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile, Registration, Tournament, DepositRequest, WithdrawalRequest, OperationType, AppSettings } from '../types';
import { User as FirebaseUser } from 'firebase/auth';
import { format } from 'date-fns';
import { 
  Trophy, 
  Wallet, 
  Shield, 
  Plus, 
  Minus,
  ChevronRight, 
  LogOut,
  Smartphone,
  Check,
  Gamepad2,
  Users,
  X
} from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { cn } from '../lib/utils';
import DepositModal from './DepositModal';
import WithdrawModal from './WithdrawModal';

interface ProfileProps {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  settings: AppSettings | null;
  handleFirestoreError: (error: unknown, operationType: OperationType, path: string | null) => void;
  formatCurrency: (amount: number) => string;
}

const Profile = ({ user, profile, settings, handleFirestoreError, formatCurrency }: ProfileProps) => {
  const [activeTab, setActiveTab] = useState<'tournaments' | 'deposits' | 'withdrawals'>('tournaments');
  const [registrations, setRegistrations] = useState<(Registration & { tournament?: Tournament })[]>([]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const qR = query(collection(db, 'registrations'), where('userId', '==', user.uid), orderBy('registeredAt', 'desc'));
    const unsubR = onSnapshot(qR, async (snapshot) => {
      const regs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Registration));
      
      const regsWithTournaments = await Promise.all(regs.map(async (reg) => {
        const tDoc = await getDoc(doc(db, 'tournaments', reg.tournamentId));
        return { ...reg, tournament: tDoc.exists() ? { id: tDoc.id, ...tDoc.data() } as Tournament : undefined };
      }));
      
      setRegistrations(regsWithTournaments);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'registrations (profile)');
    });

    const qD = query(collection(db, 'depositRequests'), where('userId', '==', user.uid), orderBy('createdAt', 'desc'));
    const unsubD = onSnapshot(qD, (snapshot) => {
      setDeposits(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DepositRequest)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'depositRequests (profile)');
    });

    const qW = query(collection(db, 'withdrawalRequests'), where('userId', '==', user.uid), orderBy('createdAt', 'desc'));
    const unsubW = onSnapshot(qW, (snapshot) => {
      setWithdrawals(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as WithdrawalRequest)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'withdrawalRequests (profile)');
    });

    return () => { unsubR(); unsubD(); unsubW(); };
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="w-20 h-20 bg-zinc-900 rounded-3xl flex items-center justify-center mx-auto border border-zinc-800">
          <Users className="w-10 h-10 text-zinc-600" />
        </div>
        <h2 className="text-2xl font-black text-white uppercase italic tracking-tight">Access Denied</h2>
        <p className="text-zinc-500">Please login to view your account details.</p>
      </div>
    );
  }

  const handleDeleteRegistration = async (regId: string) => {
    if (!confirm("Are you sure you want to cancel this registration?")) return;
    const reg = registrations.find(r => r.id === regId);
    if (!reg) return;

    try {
      await deleteDoc(doc(db, 'registrations', regId));
      await updateDoc(doc(db, 'tournaments', reg.tournamentId), {
        registeredCount: increment(-1)
      });
      // Refund user and decrement matchesPlayed
      if (reg.tournament) {
        await updateDoc(doc(db, 'users', user.uid), {
          balance: increment(reg.tournament.entryFee),
          totalPlayed: increment(-reg.tournament.entryFee),
          matchesPlayed: increment(-1)
        });
      }
      alert("Registration cancelled!");
    } catch (error) {
      console.error(error);
      alert("Cancellation failed");
    }
  };

  const handleDeleteHistory = async (collectionName: string, id: string) => {
    if (!confirm("Are you sure you want to delete this history?")) return;
    try {
      await deleteDoc(doc(db, collectionName, id));
    } catch (error) {
      console.error(error);
      alert("Failed to delete history");
    }
  };

  const handleLogout = async () => {
    if (confirm('Are you sure you want to logout?')) {
      await auth.signOut();
      navigate('/');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8 pb-24">
      <div className="relative bg-zinc-900 border border-zinc-800 rounded-3xl p-8 overflow-hidden">
        <div className="absolute top-0 left-0 w-64 h-64 bg-orange-600/5 blur-[100px] -ml-32 -mt-32" />
        
        <div className="relative z-10 flex flex-col items-center gap-6">
          
          {/* Top Row: Stats & Avatar */}
          <div className="w-full flex items-center justify-between">
            {/* Left: Matches Joined */}
            <div className="flex flex-col items-center gap-1">
              <div className="w-12 h-12 bg-zinc-800 rounded-2xl flex items-center justify-center border border-zinc-700 shadow-lg">
                <Gamepad2 className="w-6 h-6 text-zinc-400" />
              </div>
              <span className="text-2xl font-black text-white italic">{profile?.matchesPlayed || 0}</span>
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Joined</span>
            </div>

            {/* Center: Avatar */}
            <div className="relative -mt-8">
              <div className="absolute inset-0 bg-orange-600 blur-2xl opacity-20 rounded-full" />
              {user?.photoURL ? (
                <img 
                  src={user.photoURL} 
                  alt={user?.displayName || ''} 
                  className="relative w-28 h-28 rounded-full border-4 border-zinc-900 shadow-2xl object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="relative w-28 h-28 rounded-full border-4 border-zinc-900 bg-zinc-800 flex items-center justify-center shadow-2xl">
                  <Users className="w-12 h-12 text-zinc-600" />
                </div>
              )}
              {profile?.role === 'admin' && (
                <div className="absolute -bottom-2 -right-2 bg-zinc-900 p-1.5 rounded-full border border-zinc-800">
                  <Shield className="w-4 h-4 text-orange-500" />
                </div>
              )}
            </div>

            {/* Right: Matches Won */}
            <div className="flex flex-col items-center gap-1">
              <div className="w-12 h-12 bg-zinc-800 rounded-2xl flex items-center justify-center border border-zinc-700 shadow-lg">
                <Trophy className="w-6 h-6 text-orange-500" />
              </div>
              <span className="text-2xl font-black text-emerald-500 italic">{profile?.totalWon || 0}</span>
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Won</span>
            </div>
          </div>

          {/* Bottom: Name & Balance */}
          <div className="text-center space-y-4 w-full">
            <div>
              <h1 className="text-2xl font-black text-white uppercase italic tracking-tight">
                {user?.displayName}
              </h1>
              <p className="text-zinc-500 text-sm font-medium">{user?.email}</p>
            </div>

            <div className="flex flex-col items-center gap-2">
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Current Balance</span>
              <div className="flex items-center justify-center gap-2 bg-zinc-950 px-6 py-3 rounded-2xl border border-zinc-800 shadow-inner">
                <span className="text-orange-500 font-black text-sm">BDT</span>
                <span className="text-3xl font-mono font-bold text-white tracking-tight">{profile?.balance.toLocaleString()}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto pt-2">
              <button 
                onClick={() => setShowDepositModal(true)}
                className="flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-700 text-white py-3 rounded-xl font-bold uppercase text-xs tracking-widest transition-all shadow-lg shadow-orange-600/20 active:scale-95"
              >
                <Plus className="w-4 h-4" />
                Deposit
              </button>
              <button 
                onClick={() => setShowWithdrawModal(true)}
                className="flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-white py-3 rounded-xl font-bold uppercase text-xs tracking-widest transition-all active:scale-95"
              >
                <Minus className="w-4 h-4" />
                Withdraw
              </button>
            </div>
            
            {profile?.role === 'admin' && (
              <Link 
                to="/admin"
                className="inline-flex items-center gap-2 text-zinc-500 hover:text-orange-500 text-xs font-bold uppercase tracking-widest transition-colors mt-4"
              >
                <Shield className="w-3 h-3" />
                Access Admin Panel
              </Link>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showDepositModal && (
          <DepositModal 
            user={user} 
            onClose={() => setShowDepositModal(false)} 
          />
        )}
        {showWithdrawModal && (
          <WithdrawModal 
            user={user} 
            profile={profile}
            onClose={() => setShowWithdrawModal(false)} 
          />
        )}
      </AnimatePresence>

      {/* Tabs */}
      <div className="flex p-1 bg-zinc-900 rounded-xl border border-zinc-800">
        <button 
          onClick={() => setActiveTab('tournaments')} 
          className={cn(
            "flex-1 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wide transition-all", 
            activeTab === 'tournaments' ? "bg-zinc-800 text-white shadow-lg" : "text-zinc-500 hover:text-zinc-300"
          )}
        >
          Tournaments
        </button>
        <button 
          onClick={() => setActiveTab('deposits')} 
          className={cn(
            "flex-1 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wide transition-all", 
            activeTab === 'deposits' ? "bg-zinc-800 text-white shadow-lg" : "text-zinc-500 hover:text-zinc-300"
          )}
        >
          Transactions
        </button>
        <button 
          onClick={() => setActiveTab('withdrawals')} 
          className={cn(
            "flex-1 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wide transition-all", 
            activeTab === 'withdrawals' ? "bg-zinc-800 text-white shadow-lg" : "text-zinc-500 hover:text-zinc-300"
          )}
        >
          Withdrawals
        </button>
      </div>

      {/* Content Area */}
      <div className="min-h-[300px]">
        {activeTab === 'tournaments' && (
          <div className="space-y-4">
            {loading ? (
              <div className="text-zinc-500 text-center py-8">Loading...</div>
            ) : registrations.length === 0 ? (
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center text-zinc-500">
                <Trophy className="w-8 h-8 mx-auto mb-2 opacity-50" />
                No tournaments joined yet.
              </div>
            ) : (
              registrations.map(reg => (
                <div key={reg.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
                  <div className="space-y-1">
                    <h3 className="text-white font-bold text-sm">{reg.tournament?.title || 'Unknown Tournament'}</h3>
                    <div className="flex items-center gap-3 text-[10px] text-zinc-500 font-bold uppercase tracking-wide">
                      <span>{format(new Date(reg.registeredAt), 'MMM d, h:mm a')}</span>
                      <span className={cn(
                        "px-1.5 py-0.5 rounded",
                        reg.status === 'confirmed' ? "bg-emerald-500/10 text-emerald-500" : 
                        reg.status === 'rejected' ? "bg-red-500/10 text-red-500" : "bg-orange-500/10 text-orange-500"
                      )}>{reg.status}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {reg.status === 'pending' && (
                      <button 
                        onClick={() => handleDeleteRegistration(reg.id)}
                        className="p-2 bg-zinc-950 rounded-xl text-red-500 hover:text-red-400 border border-zinc-800"
                        title="Cancel Registration"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                    )}
                    {(reg.status === 'confirmed' || reg.status === 'rejected') && (
                      <button 
                        onClick={() => handleDeleteHistory('registrations', reg.id)}
                        className="p-2 bg-zinc-950 rounded-xl text-zinc-500 hover:text-red-500 border border-zinc-800"
                        title="Delete History"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    <Link to={`/tournament/${reg.tournamentId}`} className="p-2 bg-zinc-950 rounded-xl text-zinc-400 hover:text-white border border-zinc-800">
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'deposits' && (
          <div className="space-y-4">
            {loading ? (
              <div className="text-zinc-500 text-center py-8">Loading...</div>
            ) : deposits.length === 0 ? (
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center text-zinc-500">
                <Wallet className="w-8 h-8 mx-auto mb-2 opacity-50" />
                No deposit history found.
              </div>
            ) : (
              deposits.map(dep => (
                <div key={dep.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-white font-bold">{formatCurrency(dep.amount)}</span>
                      <span className="text-[10px] px-1.5 py-0.5 bg-zinc-800 rounded text-zinc-400 uppercase font-bold">{dep.method}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-bold uppercase tracking-wide">
                      <span>{format(new Date(dep.createdAt), 'MMM d, h:mm a')}</span>
                      <span className={cn(
                        dep.status === 'approved' ? "text-emerald-500" : 
                        dep.status === 'rejected' ? "text-red-500" : "text-orange-500"
                      )}>
                        • {dep.status}
                      </span>
                    </div>
                  </div>
                  <div className="text-right flex flex-col items-end gap-2">
                    <div>
                      <span className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest block mb-0.5">TRX ID</span>
                      <span className="text-xs text-zinc-400 font-mono bg-zinc-950 px-2 py-1 rounded border border-zinc-800">{dep.transactionId}</span>
                    </div>
                    {(dep.status === 'approved' || dep.status === 'rejected') && (
                      <button 
                        onClick={() => handleDeleteHistory('depositRequests', dep.id)}
                        className="text-[10px] text-zinc-500 hover:text-red-500 font-bold uppercase tracking-widest flex items-center gap-1"
                      >
                        <X className="w-3 h-3" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'withdrawals' && (
          <div className="space-y-4">
            {loading ? (
              <div className="text-zinc-500 text-center py-8">Loading...</div>
            ) : withdrawals.length === 0 ? (
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center text-zinc-500">
                <Wallet className="w-8 h-8 mx-auto mb-2 opacity-50" />
                No withdrawal history found.
              </div>
            ) : (
              withdrawals.map(wd => (
                <div key={wd.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-white font-bold">{formatCurrency(wd.amount)}</span>
                      <span className="text-[10px] px-1.5 py-0.5 bg-zinc-800 rounded text-zinc-400 uppercase font-bold">{wd.method}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-bold uppercase tracking-wide">
                      <span>{format(new Date(wd.createdAt), 'MMM d, h:mm a')}</span>
                      <span className={cn(
                        wd.status === 'approved' ? "text-emerald-500" : 
                        wd.status === 'rejected' ? "text-red-500" : "text-orange-500"
                      )}>
                        • {wd.status}
                      </span>
                    </div>
                  </div>
                  <div className="text-right flex flex-col items-end gap-2">
                    <div>
                      <span className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest block mb-0.5">To</span>
                      <span className="text-xs text-zinc-400 font-mono bg-zinc-950 px-2 py-1 rounded border border-zinc-800">{wd.receiverNumber}</span>
                    </div>
                    {(wd.status === 'approved' || wd.status === 'rejected') && (
                      <button 
                        onClick={() => handleDeleteHistory('withdrawalRequests', wd.id)}
                        className="text-[10px] text-zinc-500 hover:text-red-500 font-bold uppercase tracking-widest flex items-center gap-1"
                      >
                        <X className="w-3 h-3" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <button 
        onClick={handleLogout}
        className="w-full bg-zinc-900 hover:bg-red-500/10 hover:border-red-500/50 border border-zinc-800 text-zinc-400 hover:text-red-500 py-4 rounded-2xl font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 group"
      >
        <LogOut className="w-5 h-5 group-hover:stroke-2" />
        Log Out
      </button>
    </div>
  );
};

export default Profile;
