import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  documentId,
  orderBy
} from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile, Tournament, Registration, OperationType, AppSettings } from '../types';
import { User as FirebaseUser } from 'firebase/auth';
import { motion } from 'motion/react';
import { 
  Gamepad2, 
  Clock, 
  Copy, 
  CheckCircle2, 
  AlertCircle,
  Calendar,
  ChevronRight
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { handleFirestoreError } from '../lib/sharedUtils';

interface MyMatchesProps {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  settings: AppSettings | null;
}

const MyMatches = ({ user, profile, settings }: MyMatchesProps) => {
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    let unsubTournaments: (() => void) | null = null;

    // 1. Get user's registrations
    const q = query(
      collection(db, 'registrations'), 
      where('userId', '==', user.uid),
      orderBy('registeredAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      try {
        const regs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Registration));
        setRegistrations(regs);

        if (regs.length === 0) {
          setTournaments([]);
          setLoading(false);
          return;
        }

        // Clean up previous tournaments listener
        if (unsubTournaments) unsubTournaments();

        // 2. Get corresponding tournaments
        // We fetch all tournaments for simplicity in this app context, but we listen to them
        const tQ = query(collection(db, 'tournaments'), orderBy('startTime', 'desc'));
        unsubTournaments = onSnapshot(tQ, (tSnap) => {
          const tournamentIds = regs.map(r => r.tournamentId);
          const allTournaments = tSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Tournament));
          const myTournaments = allTournaments.filter(t => tournamentIds.includes(t.id));
          setTournaments(myTournaments);
          setLoading(false);
        }, (error) => {
          handleFirestoreError(error, OperationType.LIST, 'tournaments');
          setLoading(false);
        });
      } catch (err) {
        console.error("MyMatches sync error:", err);
        setLoading(false);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'registrations');
      setLoading(false);
    });

    return () => {
      unsubscribe();
      if (unsubTournaments) unsubTournaments();
    };
  }, [user]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    alert('Copied to clipboard!');
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-4">
        {[1, 2].map(i => (
          <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-3xl h-48 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-4 text-center space-y-4">
        <div className="w-16 h-16 bg-zinc-900 rounded-2xl flex items-center justify-center border border-zinc-800">
          <Gamepad2 className="w-8 h-8 text-zinc-500" />
        </div>
        <h2 className="text-xl font-black text-white uppercase italic">Login Required</h2>
        <p className="text-zinc-500">Please login to view your matches.</p>
      </div>
    );
  }

  if (tournaments.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-4 text-center space-y-6">
        <div className="w-20 h-20 bg-zinc-900 rounded-3xl flex items-center justify-center border border-zinc-800">
          <Gamepad2 className="w-10 h-10 text-zinc-700" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-white uppercase italic">No Matches Found</h2>
          <p className="text-zinc-500">You haven't joined any tournaments yet.</p>
        </div>
        <Link 
          to="/"
          className="bg-orange-600 hover:bg-orange-700 text-white px-8 py-3 rounded-xl font-black uppercase tracking-widest text-xs transition-all shadow-lg shadow-orange-600/20"
        >
          Browse Tournaments
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-black text-white uppercase italic tracking-tight">Room <span className="text-orange-600">Details</span></h1>
        <p className="text-zinc-500 font-medium">Access ID & Password for your joined matches.</p>
      </div>

      <div className="space-y-4">
        {tournaments.map(tournament => {
          const isCompleted = tournament.status === 'completed';
          const hasRoomDetails = tournament.roomId && tournament.roomPassword;
          
          return (
            <motion.div
              key={tournament.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className={`bg-zinc-900 border ${hasRoomDetails ? 'border-orange-600/50' : 'border-zinc-800'} rounded-3xl overflow-hidden`}
            >
              <div className="p-6 space-y-6">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        tournament.status === 'completed' ? 'bg-emerald-500/20 text-emerald-500' :
                        tournament.status === 'ongoing' ? 'bg-blue-500/20 text-blue-500' :
                        'bg-orange-500/20 text-orange-500'
                      }`}>
                        {tournament.status}
                      </span>
                      <span className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest">
                        {tournament.mode} • {tournament.map}
                      </span>
                    </div>
                    <h3 className="text-xl font-black text-white uppercase italic tracking-tight">
                      {tournament.title}
                    </h3>
                    <div className="flex items-center gap-2 text-zinc-500 text-xs mt-1 font-medium">
                      <Calendar className="w-3 h-3" />
                      {new Date(tournament.startTime).toLocaleString()}
                    </div>
                  </div>
                  
                  <Link 
                    to={`/tournament/${tournament.id}`}
                    className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-zinc-400 hover:text-white transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </Link>
                </div>

                {hasRoomDetails ? (
                  <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center gap-2 text-orange-500 mb-2">
                      <Gamepad2 className="w-4 h-4" />
                      <span className="text-xs font-black uppercase tracking-widest">Room Access Credentials</span>
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Room ID</label>
                        <button 
                          onClick={() => copyToClipboard(tournament.roomId!)}
                          className="w-full bg-zinc-900 border border-zinc-800 hover:border-orange-500/50 rounded-xl px-4 py-3 flex items-center justify-between group transition-all"
                        >
                          <span className="text-white font-mono font-bold text-lg tracking-wider">{tournament.roomId}</span>
                          <Copy className="w-4 h-4 text-zinc-600 group-hover:text-orange-500 transition-colors" />
                        </button>
                      </div>
                      
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Password</label>
                        <button 
                          onClick={() => copyToClipboard(tournament.roomPassword!)}
                          className="w-full bg-zinc-900 border border-zinc-800 hover:border-orange-500/50 rounded-xl px-4 py-3 flex items-center justify-between group transition-all"
                        >
                          <span className="text-white font-mono font-bold text-lg tracking-wider">{tournament.roomPassword}</span>
                          <Copy className="w-4 h-4 text-zinc-600 group-hover:text-orange-500 transition-colors" />
                        </button>
                      </div>
                    </div>

                    {tournament.roomExpiryTime && (
                      <div className="flex items-center gap-2 text-red-500 bg-red-500/5 px-3 py-2 rounded-lg border border-red-500/10">
                        <Clock className="w-3 h-3" />
                        <span className="text-[10px] font-bold uppercase tracking-wide">
                          Valid Until: {tournament.roomExpiryTime}
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-zinc-800/30 border border-zinc-800 rounded-2xl p-6 text-center space-y-2">
                    <div className="w-10 h-10 bg-zinc-800 rounded-full flex items-center justify-center mx-auto">
                      <Clock className="w-5 h-5 text-zinc-500" />
                    </div>
                    <p className="text-zinc-400 font-bold text-sm">Room details not available yet</p>
                    <p className="text-zinc-600 text-xs">
                      Please wait for the tournament admin to update the room credentials.
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default MyMatches;
