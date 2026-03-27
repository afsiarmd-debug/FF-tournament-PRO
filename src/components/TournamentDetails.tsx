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
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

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
      navigate('/');
    }
  }, [user, navigate]);

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [ffId, setFfId] = useState(profile?.freeFireId || '');
  const [ign, setIgn] = useState('');
  const [teamName, setTeamName] = useState('');
  const [showPlayersModal, setShowPlayersModal] = useState(false);
  const [registeredPlayers, setRegisteredPlayers] = useState<Registration[]>([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [realTimeCount, setRealTimeCount] = useState<number | null>(null);
  const [slotInfo, setSlotInfo] = useState<Record<number, string>>({});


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
    
    // Real-time count and slots listener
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
    });

    const unsubT = onSnapshot(doc(db, 'tournaments', id), (doc) => {
      if (doc.exists()) setTournament({ id: doc.id, ...doc.data() } as Tournament);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `tournaments/${id}`);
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
        handleFirestoreError(error, OperationType.LIST, 'registrations');
      });
    }

    return () => { unsubT(); unsubR(); unsubCount(); };
  }, [id, user, profile]); 

  const handleRegister = async () => {
    if (!user || !tournament || !profile) return;
    
    // Double check slot availability
    if (isFull) {
      alert("This tournament is already full!");
      return;
    }

    if (profile.balance < tournament.entryFee) {
      alert("Insufficient balance!");
      return;
    }
    if (!ign.trim()) {
      alert("Please enter your In-Game Name");
      return;
    }

    setRegistering(true);
    try {
      await runTransaction(db, async (transaction) => {
        const tournamentRef = doc(db, 'tournaments', tournament.id);
        const userRef = doc(db, 'users', user.uid);
        const registrationId = `${tournament.id}_${user.uid}`;
        const registrationRef = doc(db, 'registrations', registrationId);

        // Read all documents first
        const tournamentDoc = await transaction.get(tournamentRef);
        const userDoc = await transaction.get(userRef);
        const registrationDoc = await transaction.get(registrationRef);

        if (!tournamentDoc.exists()) {
          throw new Error("Tournament does not exist!");
        }
        if (!userDoc.exists()) {
          throw new Error("User profile does not exist!");
        }
        if (registrationDoc.exists()) {
          throw new Error("You are already registered for this tournament!");
        }

        const tData = tournamentDoc.data() as Tournament;
        const uData = userDoc.data() as UserProfile;

        if (tData.registeredCount >= tData.maxPlayers) {
          throw new Error("This tournament is already full!");
        }

        if (uData.balance < tData.entryFee) {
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
          teamName: tournament.mode === 'CS Rank' ? teamName : '',
          status: 'confirmed',
          winnerStatus: 'pending',
          registeredAt: new Date().toISOString(),
          slot: newSlot
        });

        transaction.update(userRef, {
          balance: uData.balance - tData.entryFee,
          totalPlayed: (uData.totalPlayed || 0) + tData.entryFee,
          matchesPlayed: (uData.matchesPlayed || 0) + 1
        });

        transaction.update(tournamentRef, {
          registeredCount: tData.registeredCount + 1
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

  if (loading) return <div className="p-12 text-center text-zinc-500">Loading Tournament...</div>;
  if (!tournament) return <div className="p-12 text-center text-zinc-500">Tournament not found.</div>;

  const currentCount = realTimeCount ?? tournament.registeredCount;
  const isFull = realTimeCount !== null ? realTimeCount >= tournament.maxPlayers : false;
  const isOngoing = tournament.status === 'ongoing';
  const isCompleted = tournament.status === 'completed';
  const hasStarted = new Date(tournament.startTime).getTime() <= new Date().getTime();

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-24 space-y-8">
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-zinc-500 hover:text-white transition-colors mb-4"
      >
        <ChevronLeft className="w-4 h-4" />
        Back
      </button>

      {profile?.role === 'admin' && (
        <button 
          onClick={async () => {
            if (confirm("Are you sure you want to delete this tournament?")) {
              try {
                await deleteDoc(doc(db, 'tournaments', tournament.id));
                navigate('/admin');
              } catch (error) {
                console.error(error);
                alert("Failed to delete tournament");
              }
            }
          }}
          className="bg-red-900/20 hover:bg-red-900/40 text-red-400 px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all border border-red-500/20 mb-4"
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
          className="bg-blue-900/20 hover:bg-blue-900/40 text-blue-400 px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all border border-blue-500/20 mb-4 ml-2"
        >
          Sync Count
        </button>
      )}

      <div className="relative aspect-video rounded-3xl overflow-hidden border border-zinc-800">
        <img 
          src={`https://picsum.photos/seed/${tournament.id}/1200/675`} 
          alt={tournament.title}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-transparent" />
        <div className="absolute bottom-8 left-8 right-8">
          <div className="flex items-center gap-3 mb-4">
            <span className="px-3 py-1 bg-orange-600 text-white text-[10px] font-black uppercase tracking-widest rounded-full">
              {tournament.mode}
            </span>
            <span className="px-3 py-1 bg-zinc-900/80 backdrop-blur-md text-zinc-300 text-[10px] font-black uppercase tracking-widest rounded-full border border-zinc-700">
              {tournament.teamSize}
            </span>
            <span className="px-3 py-1 bg-zinc-900/80 backdrop-blur-md text-zinc-300 text-[10px] font-black uppercase tracking-widest rounded-full border border-zinc-700">
              {tournament.map}
            </span>
            {tournament.perKill && tournament.perKill > 0 && (
              <span className="px-3 py-1 bg-red-600/80 backdrop-blur-md text-white text-[10px] font-black uppercase tracking-widest rounded-full shadow-lg">
                Per Kill: {tournament.perKill}
              </span>
            )}
          </div>
          <h1 className="text-4xl md:text-6xl font-black text-white uppercase italic tracking-tighter leading-none">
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
        <div className="md:col-span-2 space-y-8">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 space-y-6">
            <h2 className="text-xl font-bold text-white uppercase tracking-widest flex items-center gap-2">
              <FileText className="w-5 h-5 text-orange-500" />
              Description
            </h2>
            <p className="text-zinc-400 leading-relaxed">{tournament.description}</p>
            
            <div className="pt-4 space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-widest">Rules & Regulations</h3>
              <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6">
                <pre className="text-zinc-500 font-mono text-sm whitespace-pre-wrap leading-relaxed">
                  {tournament.rules}
                </pre>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 space-y-6 sticky top-24">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs text-zinc-500 font-bold uppercase">Prize Pool</span>
                <span className="text-xl text-white font-black">{formatCurrency(tournament.prizePool)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-zinc-500 font-bold uppercase">Entry Fee</span>
                <span className="text-xl text-orange-500 font-black">{formatCurrency(tournament.entryFee)}</span>
              </div>
              <div className="h-px bg-zinc-800" />
              <div className="space-y-2">
                <button 
                  onClick={() => setShowPlayersModal(true)}
                  className="w-full flex justify-between text-xs hover:bg-zinc-800/50 p-1 rounded-lg transition-colors"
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
                  <span className="text-zinc-200">{format(new Date(tournament.startTime), 'h:mm a')}</span>
                </div>
              </div>
            </div>

            {registration ? (
              <div className="space-y-4 pt-4">
                <button 
                  disabled
                  className="w-full bg-blue-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest shadow-lg shadow-blue-600/20 cursor-default flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Joined Completed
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
            ) : isCompleted || hasStarted ? (
              <div className="w-full py-4 bg-zinc-800 text-zinc-500 rounded-2xl font-black text-center uppercase tracking-widest">
                {isCompleted ? 'Tournament Ended' : 'Tournament Started'}
              </div>
            ) : isFull && currentCount >= tournament.maxPlayers ? (
              <div className="w-full py-4 bg-zinc-800 text-zinc-500 rounded-2xl font-black text-center uppercase tracking-widest">
                Slots Full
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

                    {/* Common Field: IGN */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">In-Game Name</label>
                      <div className="relative">
                        <Users className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                        <input 
                          type="text" 
                          placeholder="Enter IGN"
                          value={ign}
                          onChange={(e) => setIgn(e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-11 pr-4 py-3 text-white font-bold focus:outline-none focus:border-orange-500 transition-all text-sm"
                        />
                      </div>
                    </div>

                    {/* Mode Specific: Team Name (Hidden for CS Rank per request) */}
                    {tournament.mode !== 'CS Rank' && tournament.teamSize !== 'Solo' && (
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Team Name</label>
                        <div className="relative">
                          <Trophy className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                          <input 
                            type="text" 
                            placeholder="Enter Team Name"
                            value={teamName}
                            onChange={(e) => setTeamName(e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-11 pr-4 py-3 text-white font-bold focus:outline-none focus:border-orange-500 transition-all text-sm"
                          />
                        </div>
                      </div>
                    )}

                    {/* Mode Specific Note */}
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

                {profile && profile.balance < tournament.entryFee ? (
                  <div className="space-y-3">
                    <button 
                      disabled
                      className="w-full bg-zinc-800 text-zinc-500 py-4 rounded-2xl font-black uppercase tracking-widest cursor-not-allowed"
                    >
                      Insufficient Balance
                    </button>
                    <p className="text-[10px] text-red-500 text-center uppercase font-bold">
                      You need {formatCurrency(tournament.entryFee - profile.balance)} more to join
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
                      {registering ? 'Registering...' : 'Join Tournament'}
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
                
                {tournament.mode === 'BR Rank' && (tournament.prize1 || tournament.prize2 || tournament.prize3) && (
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
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TournamentDetails;
