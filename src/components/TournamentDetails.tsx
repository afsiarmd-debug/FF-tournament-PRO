import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  doc, 
  getDoc,
  getDocs,
  onSnapshot, 
  query, 
  collection, 
  where, 
  addDoc, 
  setDoc,
  updateDoc, 
  increment,
  deleteDoc,
  runTransaction
} from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile, Tournament, Registration, OperationType, AppSettings } from '../types';
import { User as FirebaseUser } from 'firebase/auth';
import { format } from 'date-fns';
import { safeDate } from '../lib/sharedUtils';
import { 
  Trophy, 
  Calendar, 
  Users, 
  ChevronRight, 
  Map as MapIcon, 
  Gamepad2, 
  FileText, 
  CheckCircle2, 
  Clock, 
  Wallet, 
  Smartphone,
  ChevronLeft,
  X,
  Shield,
  Plus,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface TournamentDetailsProps {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  settings: AppSettings | null;
  handleFirestoreError: (error: unknown, operationType: OperationType, path: string | null) => void;
  formatCurrency: (amount: number) => string;
}

const TournamentDetails = ({ user, profile, settings, handleFirestoreError, formatCurrency }: TournamentDetailsProps) => {
  const { id } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate('/auth');
    }
  }, [user, navigate]);

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [ign, setIgn] = useState('');
  const [teamName, setTeamName] = useState('');
    const [teammates, setTeammates] = useState<{ displayName: string; ign?: string }[]>([]);
    const [regPlayerCount, setRegPlayerCount] = useState<number>(1);
    const [showPlayersModal, setShowPlayersModal] = useState(false);
    
    // Set default player count based on team size
    useEffect(() => {
      if (tournament) {
        if (tournament.teamSize === 'Solo') {
          setRegPlayerCount(1);
        } else if (tournament.teamSize === 'Duo') {
          setRegPlayerCount(2);
        } else if (tournament.teamSize === 'Squad') {
          setRegPlayerCount(4);
        }
      }
    }, [tournament]);

    // Update teammates array when player count changes
    useEffect(() => {
      const neededTeammates = regPlayerCount - 1;
      if (teammates.length < neededTeammates) {
        const toAdd = neededTeammates - teammates.length;
        setTeammates([...teammates, ...Array(toAdd).fill({ displayName: '', ign: '' })]);
      } else if (teammates.length > neededTeammates) {
        setTeammates(teammates.slice(0, neededTeammates));
      }
    }, [regPlayerCount]);
  const [registeredPlayers, setRegisteredPlayers] = useState<Registration[]>([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [realTimeCount, setRealTimeCount] = useState<number | null>(null);
  const [slotInfo, setSlotInfo] = useState<Record<number, string>>({});
  
  // Generic Confirmation Modal State
  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
    isDestructive?: boolean;
  }>({ show: false, title: '', message: '', onConfirm: () => {}, isDestructive: false });

  const requestConfirm = (title: string, message: string, onConfirm: () => void | Promise<void>, isDestructive = false) => {
    setConfirmModal({ show: true, title, message, onConfirm, isDestructive });
  };

  const [detailTimeLeft, setDetailTimeLeft] = useState('');
  const [detailIsExpired, setDetailIsExpired] = useState(false);
  const [now, setNow] = useState(new Date().getTime());

  useEffect(() => {
    if (!tournament) return;

    const calculateTimeLeft = () => {
      const currentNow = new Date().getTime();
      setNow(currentNow);

      if (tournament.status === 'completed') {
        setDetailIsExpired(true);
        setDetailTimeLeft('Complete');
        return;
      }

      if (tournament.status === 'ongoing') {
        setDetailIsExpired(false);
        setDetailTimeLeft('Started');
        return;
      }

      const difference = safeDate(tournament.startTime).getTime() - currentNow;
      
      if (difference <= 0) {
        setDetailIsExpired(true);
        setDetailTimeLeft('Complete');
        return;
      }

      setDetailIsExpired(false);

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((difference / 1000 / 60) % 60);
      const seconds = Math.floor((difference / 1000) % 60);

      if (days > 0) {
        setDetailTimeLeft(`${days}d ${hours}h ${minutes}m ${seconds}s`);
      } else if (hours > 0) {
        setDetailTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      } else {
        setDetailTimeLeft(`${minutes}m ${seconds}s`);
      }
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [tournament?.startTime, tournament?.status]);

  // Derived state
  const currentCount = realTimeCount ?? tournament?.registeredCount ?? 0;
  const isFull = currentCount >= (tournament?.maxPlayers ?? 0);
  const isOngoing = tournament?.status === 'ongoing';
  const isCompleted = tournament?.status === 'completed';
  
  const startTimeVal = tournament ? safeDate(tournament.startTime)?.getTime() : null;
  const hasStarted = startTimeVal !== null ? startTimeVal <= now : false;
  
  useEffect(() => {
    if (tournament) {
      console.log("DEBUG: tournament.startTime:", tournament.startTime);
      console.log("DEBUG: startTime (parsed):", startTimeVal);
      console.log("DEBUG: now:", now);
      console.log("DEBUG: hasStarted:", hasStarted);
    }
  }, [tournament, startTimeVal, now, hasStarted]);

  const isDisabled = tournament?.isActive === false;


  useEffect(() => {
    if (showPlayersModal && id) {
      setLoadingPlayers(true);
      const q = query(collection(db, 'registrations'), where('tournamentId', '==', id));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const players = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Registration));
        setRegisteredPlayers(players);
        setLoadingPlayers(false);
      }, (error) => {
        console.error("Error fetching players:", error);
        setLoadingPlayers(false);
      });
      return () => unsubscribe();
    }
  }, [showPlayersModal, id]);

  useEffect(() => {
    if (!id) return;
    
      try {
        const qCount = query(
          collection(db, 'registrations'), 
          where('tournamentId', '==', id),
          where('status', '==', 'confirmed')
        );
        const unsubCount = onSnapshot(qCount, (snapshot) => {
          const count = snapshot.size;
          setRealTimeCount(count);
          
          const info: Record<number, string> = {};
          snapshot.docs.forEach(doc => {
            const data = doc.data();
            if (typeof data.slot === 'number') {
              info[data.slot] = data.userDisplayName || 'Unknown Player';
            }
          });
          setSlotInfo(info);
        }, (error) => {
          console.error("Tournament count listener error:", error);
          if (handleFirestoreError) handleFirestoreError(error, OperationType.LIST, `registrations (count for ${id})`);
        });

        const unsubT = onSnapshot(doc(db, 'tournaments', id), (doc) => {
          if (doc.exists()) {
            setTournament({ id: doc.id, ...doc.data() } as Tournament);
          } else {
            setTournament(null);
          }
          setLoading(false);
        }, (error) => {
          if (handleFirestoreError) handleFirestoreError(error, OperationType.GET, `tournaments/${id}`);
          setLoading(false);
        });

        let unsubR = () => {};

        if (user) {
          const q = query(
            collection(db, 'registrations'), 
            where('tournamentId', '==', id),
            where('userId', '==', user.uid)
          );
          unsubR = onSnapshot(q, (snapshot) => {
            if (!snapshot.empty) {
              const reg = { id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Registration;
              setRegistration(reg);
            } else {
              setRegistration(null);
            }
          }, (error) => {
            if (handleFirestoreError) handleFirestoreError(error, OperationType.LIST, 'registrations');
          });
        }

        return () => { unsubT(); unsubR(); unsubCount(); };
      } catch (err) {
        console.error("Setup listeners failed", err);
        setLoading(false);
      }
  }, [id, user, profile]); 

  useEffect(() => {
    if (id && tournament && realTimeCount !== null && tournament.registeredCount !== realTimeCount) {
      updateDoc(doc(db, 'tournaments', id), {
        registeredCount: realTimeCount
      }).catch(err => console.error("Auto-sync failed", err));
    }
  }, [id, tournament, realTimeCount]);
  useEffect(() => {
    if (tournament && !hasStarted) {
      const startTime = safeDate(tournament.startTime)?.getTime() || 0;
      const now = new Date().getTime();
      const diff = startTime - now;
      
      if (diff > 0) {
        const timer = setTimeout(() => {
          // Force a re-render by updating any state or just letting it happen
          setLoading(l => l); 
        }, diff + 100);
        return () => clearTimeout(timer);
      }
    }
  }, [tournament, hasStarted]);

  const handleRegister = async () => {
    if (!user || !tournament || !profile) return;
    
    // Check if tournament has started or ended
    if (hasStarted || isCompleted || isOngoing || detailTimeLeft === 'Complete') {
      alert("This tournament has already started or ended. Registrations are closed!");
      return;
    }

    // Double check slot availability
    if (isFull) {
      alert("This tournament is already full!");
      return;
    }

    if (isDisabled) {
      alert("This tournament is currently under maintenance. Please try again later.");
      return;
    }

    const totalFee = (tournament?.entryFee || 0) * regPlayerCount;

    if (!profile) {
      alert("Please wait while your profile is loading...");
      return;
    }

    if (profile.balance < totalFee) {
      alert("Insufficient balance!");
      return;
    }
    if (!ign.trim()) {
      alert("Please enter your In-Game Name");
      return;
    }

    if (regPlayerCount > 1) {
      const incomplete = teammates.some(t => !t.ign?.trim());
      if (incomplete) {
        alert("Please enter In-Game Name for all teammates.");
        return;
      }
    }

    setRegistering(true);                
    const registrationRef = doc(collection(db, 'registrations'));
    
    try {
      // Check registration count limit
      const userRegsQ = query(collection(db, 'registrations'), where('tournamentId', '==', tournament.id), where('userId', '==', user.uid));
      const userRegsSnap = await getDocs(userRegsQ);
      if (!userRegsSnap.empty) {
        alert("You have already joined this tournament!");
        setRegistering(false);
        return;
      }
    } catch (error) {
      console.error("Checking existing registration failed:", error);
      setRegistering(false);
      return;
    }

    try {
      await runTransaction(db, async (transaction) => {
        const tournamentRef = doc(db, 'tournaments', tournament.id);
        const userRef = doc(db, 'users', user.uid);
        // Read all documents first
        const tournamentDoc = await transaction.get(tournamentRef);
        const userDoc = await transaction.get(userRef);

        if (!tournamentDoc.exists()) {
          throw new Error("Tournament does not exist!");
        }
        if (!userDoc.exists()) {
          throw new Error("User profile does not exist!");
        }

        const tData = tournamentDoc.data() as Tournament;
        const uData = userDoc.data() as UserProfile;
        const totalFee = tData.entryFee * regPlayerCount;

        const startTimeMs = safeDate(tData.startTime).getTime();
        if (startTimeMs <= new Date().getTime()) {
          throw new Error("This tournament has already started! Registrations are closed.");
        }

        if (tData.status === 'completed' || tData.status === 'ongoing') {
          throw new Error("This tournament has already started or ended. Registrations are closed!");
        }

        if (tData.registeredCount >= tData.maxPlayers) {
          throw new Error("This tournament is already full!");
        }

        if (tData.isActive === false) {
           throw new Error("This tournament is currently under maintenance.");
        }

        if (uData.balance < totalFee) {
          throw new Error("Insufficient balance!");
        }

        // Use sequential slot based on count in DB to avoid collisions
        const newSlot = tData.registeredCount + 1;

          transaction.set(registrationRef, {
            tournamentId: tournament.id,
            userId: user.uid,
            userDisplayName: user.displayName,
            freeFireId: '',
            inGameName: ign,
            teamName: '',
            teammates: teammates.map(t => ({
              ign: t.ign?.trim(),
              displayName: t.ign?.trim() // Using IGN as display name for teammates
            })),
            status: 'confirmed',
            winnerStatus: 'pending',
            registeredAt: new Date().toISOString(),
            slot: newSlot
          });

        transaction.update(userRef, {
          balance: uData.balance - totalFee,
          totalPlayed: (uData.totalPlayed || 0) + totalFee,
          matchesPlayed: (uData.matchesPlayed || 0) + 1
        });

        transaction.update(tournamentRef, {
          registeredCount: (tData.registeredCount || 0) + 1
        });
      });

      alert("Successfully registered!");
    } catch (error: any) {
      console.error("Registration failed", error);
      alert(error.message || "Registration failed. Please try again.");
    } finally {
      setRegistering(false);
    }
  };

  const handleDeleteTournament = async () => {
    if (!tournament) return;
    setLoading(true);
    try {
      // 1. Get associated registrations
      const q = query(collection(db, 'registrations'), where('tournamentId', '==', tournament.id));
      const snapshot = await getDocs(q);

      // 2. Refund each player using a transaction for consistency
      for (const docSnap of snapshot.docs) {
        const reg = { id: docSnap.id, ...docSnap.data() } as Registration;
        
        await runTransaction(db, async (transaction) => {
          const playerCount = (reg.teammates && reg.teammates.length > 0) ? reg.teammates.length + 1 : 1;
          const refundAmount = tournament.entryFee * playerCount;

          // Refund user
          const userRef = doc(db, 'users', reg.userId);
          const userDoc = await transaction.get(userRef);

          // Delete registration
          transaction.delete(doc(db, 'registrations', reg.id));

          if (userDoc.exists()) {
            transaction.update(userRef, {
              balance: increment(refundAmount)
            });
          }

          // Add notification
          const notificationRef = doc(collection(db, 'notifications'));
          transaction.set(notificationRef, {
            userId: reg.userId,
            title: 'Tournament Cancelled',
            message: `The tournament ${tournament.title} has been cancelled/deleted by admin. ${tournament.entryFee * playerCount} refunded.`,
            type: 'warning',
            isRead: false,
            createdAt: new Date().toISOString()
          });
        });
      }

      // 3. Finally delete the tournament
      await deleteDoc(doc(db, 'tournaments', tournament.id));
      
      alert("Tournament deleted and all players refunded successfully!");
      navigate('/admin');
    } catch (error: any) {
      console.error(error);
      alert(`Failed to delete tournament: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="p-12 text-center text-zinc-500">Loading Tournament...</div>;
  if (!tournament) return <div className="p-12 text-center text-zinc-500">Tournament not found.</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 sm:py-8 pb-24 space-y-4 sm:space-y-8">
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-zinc-500 hover:text-white transition-colors"
      >
        <ChevronLeft className="w-4 h-4" />
        Back
      </button>

      <div className="flex flex-wrap gap-2 mb-4">
        {profile?.role === 'admin' && (
          <button 
            onClick={() => requestConfirm(
              "Delete Tournament?", 
              "Are you sure you want to delete this tournament? All registered players will be automatically refunded.",
              handleDeleteTournament,
              true
            )}
            className="bg-red-900/20 hover:bg-red-900/40 text-red-400 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all border border-red-500/20"
          >
            Delete Tournament
          </button>
        )}

        {profile?.role === 'admin' && (
          <button 
            onClick={async () => {
               setLoading(true);
               try {
                 const q = query(
                   collection(db, 'registrations'), 
                   where('tournamentId', '==', tournament.id),
                   where('status', '==', 'confirmed')
                 );
                 const snapshot = await getDocs(q);
                 const count = snapshot.size;
                 
                 await updateDoc(doc(db, 'tournaments', tournament.id), {
                   registeredCount: count
                 });
                 
                 alert(`Synced! Actual count: ${count}`);
               } catch (error) {
                 console.error(error);
                 alert("Sync failed");
               } finally {
                 setLoading(false);
               }
            }}
            className="bg-blue-900/20 hover:bg-blue-900/40 text-blue-400 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all border border-blue-500/20"
          >
            Sync Count
          </button>
        )}
      </div>

      <div className="relative aspect-video rounded-2xl sm:rounded-3xl overflow-hidden border border-zinc-800">
        <img 
          src={tournament.thumbnailUrl || `https://picsum.photos/seed/${tournament.id}/1200/675`} 
          alt={tournament.title}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-transparent" />
        <div className="absolute bottom-4 left-4 right-4 sm:bottom-8 sm:left-8 sm:right-8">
          <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-4 flex-wrap">
            <span className="px-2 py-0.5 sm:px-3 sm:py-1 bg-orange-600 text-white text-[8px] sm:text-[10px] font-black uppercase tracking-widest rounded-full">
              {tournament.mode}
            </span>
            <span className="px-2 py-0.5 sm:px-3 sm:py-1 bg-zinc-900/80 backdrop-blur-md text-zinc-300 text-[8px] sm:text-[10px] font-black uppercase tracking-widest rounded-full border border-zinc-700">
              {tournament.teamSize}
            </span>
            <span className="px-2 py-0.5 sm:px-3 sm:py-1 bg-zinc-900/80 backdrop-blur-md text-zinc-300 text-[8px] sm:text-[10px] font-black uppercase tracking-widest rounded-full border border-zinc-700">
              {tournament.map}
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl md:text-6xl font-black text-white uppercase italic tracking-tighter leading-none line-clamp-2">
            {tournament.title}
          </h1>
        </div>
      </div>

      {/* Room Details Banner - Visible to everyone */}
      {tournament.roomId && (
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-600/20 rounded-xl flex items-center justify-center">
              <Gamepad2 className="w-5 h-5 text-orange-500" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wide">Room Details Available</h3>
              <p className="text-xs text-zinc-500">
                {registration ? 'Check the sidebar for ID & Password' : 'Join tournament to view ID & Password'}
              </p>
            </div>
          </div>
          {tournament.roomExpiryTime && (
            <div className="flex items-center gap-2 bg-red-500/10 px-3 py-1.5 rounded-lg border border-red-500/20">
              <Clock className="w-4 h-4 text-red-500" />
              <span className="text-xs font-bold text-red-400 uppercase tracking-wide">
                Room Valid Until: {tournament.roomExpiryTime}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6 sm:space-y-8">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl sm:rounded-3xl p-5 sm:p-8 space-y-4 sm:space-y-6">
            <h2 className="text-lg font-bold text-white uppercase tracking-widest flex items-center gap-2">
              <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500" />
              Description
            </h2>
            <p className="text-zinc-400 text-sm sm:text-base leading-relaxed">{tournament.description}</p>
            
            <div className="pt-2 sm:pt-4 space-y-3 sm:space-y-4">
              <h3 className="text-xs sm:text-sm font-bold text-white uppercase tracking-widest">Rules & Regulations</h3>
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl sm:rounded-2xl p-4 sm:p-6">
                <pre className="text-zinc-500 font-mono text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">
                  {tournament.rules}
                </pre>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4 sm:space-y-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl sm:rounded-3xl p-5 sm:p-8 space-y-4 sm:space-y-6 sticky top-24">
            <div className="space-y-3 sm:space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-[10px] sm:text-xs text-zinc-500 font-bold uppercase">Prize Pool</span>
                <span className="text-base sm:text-xl text-white font-black">{formatCurrency(tournament.prizePool)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] sm:text-xs text-zinc-500 font-bold uppercase">Entry Fee</span>
                <span className="text-base sm:text-xl text-orange-500 font-black">{formatCurrency(tournament.entryFee)}</span>
              </div>
              <div className="h-px bg-zinc-800" />
              <div className="space-y-1.5 sm:space-y-2">
                <button 
                  onClick={() => setShowPlayersModal(true)}
                  className="w-full flex justify-between text-[10px] sm:text-xs hover:bg-zinc-800/50 p-1 rounded-lg transition-colors"
                >
                  <span className="text-zinc-500 font-bold uppercase">Slots (Click to view)</span>
                  <span className="text-white font-bold">{currentCount} / {tournament.maxPlayers}</span>
                </button>
                <div className="w-full h-2 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
                  <div 
                    className="h-full bg-orange-600 shadow-[0_0_10px_rgba(234,88,12,0.5)]" 
                    style={{ width: `${(currentCount / tournament.maxPlayers) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-4">
              <div className="flex items-center gap-3 text-zinc-400">
                <Calendar className="w-5 h-5 text-zinc-600" />
                <div className="text-xs">
                  <span className="block text-zinc-600 font-bold uppercase">Start Date</span>
                  <span className="text-zinc-200">{format(new Date(tournament.startTime), 'MMMM d, yyyy')}</span>
                </div>
              </div>
              <div className="flex items-center gap-3 text-zinc-400">
                <Clock className="w-5 h-5 text-zinc-600" />
                <div className="text-xs">
                  <span className="block text-zinc-600 font-bold uppercase">Start Time</span>
                  <span className="text-zinc-200">{format(safeDate(tournament.startTime) || new Date(), 'h:mm a')}</span>
                </div>
              </div>

              {/* Dynamic Countdown for TournamentDetails page */}
              <div className="border-t border-zinc-800/40 pt-4 mt-2 space-y-2">
                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest block">Tournament Status</span>
                {tournament.status === 'completed' ? (
                  <div className="flex items-center gap-2 text-red-500 font-black text-xs bg-red-950/20 px-3 py-2 rounded-xl border border-red-950/30">
                    <Clock className="w-4 h-4 text-red-500" />
                    <span>COMPLETE / CLOSED</span>
                  </div>
                ) : detailTimeLeft === 'Started' ? (
                  <div className="flex items-center gap-2 text-emerald-500 font-black text-xs bg-emerald-950/20 px-3 py-2 rounded-xl border border-emerald-950/30 animate-pulse">
                    <Clock className="w-4 h-4 text-emerald-500 animate-pulse" />
                    <span>STARTED / LIVE</span>
                  </div>
                ) : detailTimeLeft ? (
                  <div className="flex items-center gap-2 text-orange-500 font-black text-xs bg-orange-950/20 px-3 py-2 rounded-xl border border-orange-950/30">
                    <Clock className="w-4 h-4 text-orange-500 animate-bounce" />
                    <span>STARTS IN / শুরু হতে বাকি: <span className="text-white font-mono bg-zinc-950/50 px-2 py-0.5 rounded-md ml-1">{detailTimeLeft}</span></span>
                  </div>
                ) : null}
              </div>
            </div>

            {registration ? (
              <div className="space-y-4 pt-4">
                <button 
                  disabled
                  className="w-full bg-blue-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest shadow-lg shadow-blue-600/20 cursor-default flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  জয়েন করা হয়েছে
                </button>

                {tournament.roomId && (
                  <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-4">
                    <h3 className="text-xs font-bold text-orange-500 uppercase tracking-widest flex items-center gap-2">
                      <Gamepad2 className="w-4 h-4" />
                      Room Details
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] text-zinc-500 font-bold uppercase">Room ID</span>
                        <span className="text-white font-mono font-bold select-all">{tournament.roomId}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] text-zinc-500 font-bold uppercase">Password</span>
                        <span className="text-white font-mono font-bold select-all">{tournament.roomPassword}</span>
                      </div>
                      {tournament.roomExpiryTime && (
                        <div className="flex justify-between items-center pt-2 border-t border-zinc-800/50">
                          <span className="text-[10px] text-red-500 font-bold uppercase flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Valid Until
                          </span>
                          <span className="text-red-400 font-mono font-bold text-xs">{tournament.roomExpiryTime}</span>
                        </div>
                      )}
                    </div>
                    <p className="text-[10px] text-zinc-600 italic">
                      * Room details are only visible to registered players.
                    </p>
                  </div>
                )}
              </div>
            ) : isDisabled ? (
              <div className="space-y-4 pt-4">
                <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center space-y-4">
                  <div className="w-16 h-16 bg-red-900/20 rounded-2xl flex items-center justify-center mx-auto border border-red-900/30">
                    <Shield className="w-8 h-8 text-red-500" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-white uppercase italic tracking-tight">Under Maintenance</h3>
                    <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest mt-1">এখন কাজ চলতেছে</p>
                  </div>
                  <p className="text-zinc-400 text-sm">This tournament is temporarily disabled by the admin for maintenance or updates. Please check back later.</p>
                  <Link to="/" className="inline-block bg-zinc-800 hover:bg-zinc-700 text-white px-8 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all">
                    Back to Home
                  </Link>
                </div>
              </div>
            ) : (isCompleted || hasStarted || detailTimeLeft === 'Complete') ? (
              <div className="w-full py-4 bg-zinc-800 text-zinc-500 rounded-2xl font-black text-center uppercase tracking-widest border border-zinc-700/50">
                Complete
              </div>
            ) : (isOngoing || detailTimeLeft === 'Started') ? (
              <div className="w-full py-4 bg-emerald-600/20 text-emerald-500 rounded-2xl font-black text-center uppercase tracking-widest border border-emerald-500/20">
                Match Live / Started
              </div>
            ) : isFull ? (
              <div className="w-full py-4 bg-zinc-800 text-zinc-500 rounded-2xl font-black text-center uppercase tracking-widest border border-zinc-700/50">
                Registration Full
              </div>
            ) : (
              <div className="space-y-4 pt-4">
                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 mb-4">
                  <h3 className="text-[10px] font-black text-orange-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <CheckCircle2 className="w-3 h-3" />
                    Registration Form: {tournament.mode}
                  </h3>
                  
                  <div className="space-y-4">
                    {/* Slot Selection Removed - Auto Assigned */}


                    {/* Display Name (Read-only) */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Player Name</label>
                      <div className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-zinc-400 font-bold text-sm">
                        {profile?.displayName}
                      </div>
                    </div>

                    {/* Player Count Selection */}
                    {tournament.teamSize !== 'Solo' && tournament.allowSoloEntry && (
                      <div className="space-y-3 pt-2">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Number of Players (প্লেয়ার সংখ্যা নির্বাচন করুন)</label>
                        <div className="grid grid-cols-3 gap-2">
                          {[1, 2, 3, 4].filter(num => {
                            if (tournament.teamSize === 'Duo') return num <= 2;
                            if (tournament.teamSize === 'Squad') return num <= 4;
                            return false;
                          }).map(num => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => setRegPlayerCount(num)}
                              className={cn(
                                "py-2 px-3 rounded-lg border text-xs font-bold transition-all",
                                regPlayerCount === num 
                                  ? "bg-orange-600 border-orange-500 text-white shadow-lg shadow-orange-900/20" 
                                  : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700"
                              )}
                            >
                              {num} {num === 1 ? 'Player' : 'Players'}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Team Size Badge if selection is hidden */}
                    {tournament.teamSize !== 'Solo' && !tournament.allowSoloEntry && (
                      <div className="bg-orange-600/10 border border-orange-600/20 rounded-xl p-3 flex items-center justify-between">
                        <span className="text-[10px] font-black text-white uppercase tracking-widest">Team Size Required</span>
                        <span className="bg-orange-600 text-white text-[10px] font-black px-3 py-1 rounded-lg uppercase italic">
                          {tournament.teamSize} ( {regPlayerCount} Players )
                        </span>
                      </div>
                    )}

                    {/* Leader IGN */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Your In-Game Name (সহলে আপনার ইন গেম নেম লিখুন)</label>
                      <div className="relative">
                        <Users className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                        <input 
                          type="text" 
                          placeholder="আপনার সুঠীক ইন গেম নেম দিন"
                          value={ign}
                          onChange={(e) => setIgn(e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-11 pr-4 py-3 text-white font-bold focus:outline-none focus:border-orange-500 transition-all text-sm"
                        />
                      </div>
                    </div>

                    {/* Dynamic Teammate Fields */}
                    {regPlayerCount > 1 && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300 pt-2">
                        <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] border-b border-zinc-900 pb-2">Teammates Information (মেম্বারদের তথ্য দিন)</h4>
                        {teammates.map((tm, idx) => (
                          <div key={idx} className="space-y-3 p-4 bg-zinc-950/50 rounded-2xl border border-zinc-800/50 relative overflow-hidden group">
                            <div className="absolute top-0 left-0 w-1 h-full bg-orange-600/30 group-focus-within:bg-orange-600 transition-colors" />
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[9px] font-black text-orange-500 uppercase tracking-tighter">Teammate #{idx + 2}</span>
                            </div>
                            <div className="grid grid-cols-1 gap-3">
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-tighter">In-Game Name</label>
                                <input 
                                  type="text" 
                                  placeholder={`Player ${idx + 2} IGN দিন`}
                                  value={tm.ign}
                                  onChange={(e) => {
                                    const newTm = [...teammates];
                                    newTm[idx] = { ...newTm[idx], ign: e.target.value };
                                    setTeammates(newTm);
                                  }}
                                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white font-bold focus:outline-none focus:border-orange-500 text-sm transition-all"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Mode Specific Note */}
                    <div className="p-4 bg-orange-600/5 rounded-2xl border border-orange-600/10 space-y-3">
                      <div className="flex justify-between items-center text-xs font-black uppercase tracking-widest">
                        <span className="text-zinc-500">Entry Fee (Per Player)</span>
                        <span className="text-white">{formatCurrency(tournament.entryFee)}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm font-black uppercase tracking-widest">
                        <span className="text-zinc-400">Total Entry Fee</span>
                        <span className="text-orange-500">{formatCurrency(tournament.entryFee * regPlayerCount)}</span>
                      </div>
                    </div>

                    <div className="p-3 bg-zinc-900/50 rounded-xl border border-zinc-800/50">
                      <p className="text-[9px] text-zinc-500 italic leading-relaxed">
                        {tournament.mode === 'BR Rank' && "* Ensure your BR Rank details are correct for point calculation."}
                        {tournament.mode === 'CS Rank' && "* CS Rank requires accurate team information for bracket placement."}
                        {tournament.mode === 'Lone Wolf' && "* Lone Wolf is a 1v1 mode. Ensure your FF ID matches your device."}
                        {tournament.mode === 'Classic' && "* Classic mode registration is open to all levels."}
                      </p>
                    </div>
                  </div>
                </div>

                {profile && profile.balance < (tournament.entryFee * regPlayerCount) ? (
                  <div className="space-y-3">
                    <button 
                      disabled
                      className="w-full bg-zinc-800 text-zinc-500 py-4 rounded-2xl font-black uppercase tracking-widest cursor-not-allowed"
                    >
                      Insufficient Balance
                    </button>
                    <p className="text-[10px] text-red-500 text-center uppercase font-bold">
                      You need {formatCurrency((tournament.entryFee * regPlayerCount) - profile.balance)} more to join
                    </p>
                    <Link 
                      to="/profile"
                      className="block w-full text-center text-xs text-orange-500 hover:text-orange-400 font-bold uppercase tracking-widest"
                    >
                      Add Balance
                    </Link>
                  </div>
                ) : !registration ? (
                  <div className="space-y-3">
                    <button 
                      onClick={handleRegister}
                      disabled={registering}
                      className={`w-full text-white py-4 rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${
                        registering ? 'bg-blue-600 shadow-blue-600/20' : 'bg-orange-600 hover:bg-orange-700 shadow-orange-600/20'
                      }`}
                    >
                      {registering ? 'Processing...' : 'Apply Now'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <button 
                      disabled
                      className="w-full bg-emerald-600/20 text-emerald-500 py-4 rounded-2xl font-black uppercase tracking-widest cursor-not-allowed border border-emerald-500/20"
                    >
                      Joined Completed
                    </button>
                  </div>
                )}
                
                {tournament.mode === 'BR RANK' && (tournament.prize1 || tournament.prize2 || tournament.prize3 || tournament.prize4 || tournament.prize5 || tournament.prize6 || tournament.prize7) && (
                  <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center gap-2 text-orange-500 mb-2">
                      <Trophy className="w-4 h-4" />
                      <span className="text-[10px] font-black uppercase tracking-widest">Prize Distribution</span>
                    </div>
                    <div className="space-y-3">
                      {tournament.prize1 && (
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-zinc-500 font-bold uppercase">1st Prize</span>
                          <span className="text-sm font-black text-white">{formatCurrency(tournament.prize1)}</span>
                        </div>
                      )}
                      {tournament.prize2 && (
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-zinc-500 font-bold uppercase">2nd Prize</span>
                          <span className="text-sm font-black text-zinc-300">{formatCurrency(tournament.prize2)}</span>
                        </div>
                      )}
                      {tournament.prize3 && (
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-zinc-500 font-bold uppercase">3rd Prize</span>
                          <span className="text-sm font-black text-zinc-400">{formatCurrency(tournament.prize3)}</span>
                        </div>
                      )}
                      {tournament.prize4 && (
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-zinc-500 font-bold uppercase">4th Prize</span>
                          <span className="text-sm font-black text-zinc-400">{formatCurrency(tournament.prize4)}</span>
                        </div>
                      )}
                      {tournament.prize5 && (
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-zinc-500 font-bold uppercase">5th Prize</span>
                          <span className="text-sm font-black text-zinc-400">{formatCurrency(tournament.prize5)}</span>
                        </div>
                      )}
                      {tournament.prize6 && (
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-zinc-500 font-bold uppercase">6th Prize</span>
                          <span className="text-sm font-black text-zinc-400">{formatCurrency(tournament.prize6)}</span>
                        </div>
                      )}
                      {tournament.prize7 && (
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-zinc-500 font-bold uppercase">7th Prize</span>
                          <span className="text-sm font-black text-zinc-400">{formatCurrency(tournament.prize7)}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {!registration && (
                  <p className="text-[10px] text-zinc-600 text-center uppercase font-bold">
                    Entry fee will be deducted from your balance
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showPlayersModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            onClick={() => setShowPlayersModal(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
                <h3 className="text-xl font-black text-white uppercase italic tracking-tighter">Registered Players</h3>
                <button 
                  onClick={() => setShowPlayersModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-full transition-colors"
                >
                  <X className="w-5 h-5 text-zinc-400" />
                </button>
              </div>
              
              <div className="p-6 max-h-[60vh] overflow-y-auto space-y-3 custom-scrollbar">
                {loadingPlayers ? (
                  <div className="text-center py-8 text-zinc-500">Loading players...</div>
                ) : registeredPlayers.length === 0 ? (
                  <div className="text-center py-8 text-zinc-500">No players registered yet.</div>
                ) : (
                  registeredPlayers.map((player, index) => (
                    <div key={player.id} className="flex items-center gap-4 p-3 bg-zinc-950/50 rounded-xl border border-zinc-800/50">
                      <div className="w-8 h-8 rounded-full bg-orange-600/20 flex items-center justify-center text-orange-500 font-black text-sm">
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <div className="text-white font-bold text-sm">
                          {player.userDisplayName}
                        </div>
                        <div className="text-zinc-500 text-[10px] font-mono">
                          {player.inGameName && `IGN: ${player.inGameName}`}
                          {player.teamName && ` • Team: ${player.teamName}`}
                        </div>
                        {player.teammates && player.teammates.length > 0 && (
                          <div className="mt-1 space-y-0.5">
                            {player.teammates.map((tm, tIdx) => (
                              <div key={tIdx} className="text-[9px] text-zinc-600 font-bold uppercase">
                                Teammate {tIdx + 1}: {tm.ign}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmModal.show && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" 
            onClick={() => setConfirmModal(prev => ({ ...prev, show: false }))}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl p-6 space-y-6" 
              onClick={e => e.stopPropagation()}
            >
              <div className="text-center space-y-2">
                <h3 className="text-xl font-black text-white uppercase italic tracking-tighter">{confirmModal.title}</h3>
                <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">{confirmModal.message}</p>
              </div>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => setConfirmModal(prev => ({ ...prev, show: false }))}
                  className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-3 rounded-xl text-xs font-bold uppercase transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={async () => {
                    try {
                      await confirmModal.onConfirm();
                    } catch (err) {
                      console.error("Confirmation action failed:", err);
                    }
                    setConfirmModal(prev => ({ ...prev, show: false }));
                  }}
                  className={`flex-1 py-3 rounded-xl text-xs font-bold uppercase transition-all shadow-lg ${
                    confirmModal.isDestructive 
                      ? "bg-red-600 hover:bg-red-700 text-white shadow-red-600/20" 
                      : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20"
                  }`}
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TournamentDetails;
