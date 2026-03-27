import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot 
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Tournament, UserProfile, OperationType, AppSettings } from '../types';
import { User as FirebaseUser, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { motion } from 'framer-motion';
import { 
  Trophy, 
  LogIn, 
  Plus,
  Gamepad2,
  Users,
  ChevronRight,
  Wallet,
  Bell
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import TournamentCard from '../components/TournamentCard';
import NewsTicker from '../components/NewsTicker';
import Live from '../components/Live';
import { handleFirestoreError, formatCurrency } from '../App';

const Home = ({ user, profile, settings }: { user: FirebaseUser | null, profile: UserProfile | null, settings: AppSettings | null }) => {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<'All' | 'BR Rank' | 'CS Rank' | 'Lone Wolf'>('All');

  useEffect(() => {
    // Only fetch tournaments if user is logged in
    if (!user) {
      setLoading(false);
      return;
    }

    const q = query(collection(db, 'tournaments'), orderBy('startTime', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Tournament));
      setTournaments(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'tournaments');
      setLoading(false);
    });
    return unsubscribe;
  }, [user]);

  const filteredTournaments = tournaments.filter(t => {
    // Hide tournaments that have already started or are completed
    const hasStarted = new Date(t.startTime).getTime() <= new Date().getTime();
    if (hasStarted || t.status === 'completed') return false;

    if (activeFilter === 'All') return true;
    if (activeFilter === 'BR Rank') return t.mode === 'BR Rank';
    if (activeFilter === 'CS Rank') return t.mode === 'CS Rank';
    if (activeFilter === 'Lone Wolf') return t.mode === 'Lone Wolf';
    return true;
  });

  if (loading) return (
    <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
      {[1, 2, 3].map(i => (
        <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-[2rem] aspect-[16/9] animate-pulse" />
      ))}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-12">
      <NewsTicker />
      
      {settings?.notice && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-orange-600/10 border border-orange-600/20 p-4 rounded-2xl flex items-center gap-4"
        >
          <div className="w-10 h-10 bg-orange-600 rounded-xl flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5 text-white" />
          </div>
          <p className="text-sm text-zinc-300 font-medium">{settings.notice}</p>
        </motion.div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <h2 className="text-3xl font-black text-white uppercase italic tracking-tight">Active <span className="text-orange-600">Tournaments</span></h2>
          <p className="text-zinc-500 font-medium">Join a match and prove your skills.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-zinc-900 p-1 rounded-xl border border-zinc-800">
            {(['All', 'BR Rank', 'CS Rank', 'Lone Wolf'] as const).map(filter => (
              <button
                key={filter}
                onClick={() => setActiveFilter(filter)}
                className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  activeFilter === filter ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white"
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
          
          {profile?.role === 'admin' && (
            <Link 
              to="/admin"
              className="flex items-center gap-2 bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-xl font-bold transition-all shadow-lg shadow-orange-600/20"
            >
              <Plus className="w-4 h-4" />
              <span className="text-xs uppercase">Create</span>
            </Link>
          )}
        </div>
      </div>

      {filteredTournaments.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 rounded-[3rem] p-20 text-center space-y-6">
          <div className="w-20 h-20 bg-zinc-950 rounded-3xl flex items-center justify-center mx-auto border border-zinc-800">
            <Trophy className="w-10 h-10 text-zinc-800" />
          </div>
          <div className="space-y-2">
            <h3 className="text-2xl font-black text-white uppercase italic">No Tournaments Found</h3>
            <p className="text-zinc-500 max-w-xs mx-auto">বর্তমানে কোনো টুর্নামেন্ট নেই। নতুন টুর্নামেন্টের জন্য অপেক্ষা করুন।</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredTournaments.map(t => (
            <TournamentCard key={t.id} tournament={t} formatCurrency={formatCurrency} />
          ))}
        </div>
      )}
      <Live />
    </div>
  );
};

export default Home;
