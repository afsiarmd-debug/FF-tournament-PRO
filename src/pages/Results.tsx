import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  orderBy,
  getDocs,
  updateDoc,
  doc,
  increment,
  addDoc,
  writeBatch,
  runTransaction
} from 'firebase/firestore';
import { db } from '../firebase';
import { Tournament, Registration, OperationType, UserProfile, AppSettings } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  Users, 
  ChevronRight,
  Search,
  Medal,
  Target,
  Wallet,
  X,
  Save
} from 'lucide-react';
import { handleFirestoreError, formatCurrency } from '../lib/sharedUtils';
import Toast from '../components/Toast';
import TournamentCard from '../components/TournamentCard';

const ResultRow = ({ 
  reg, 
  index, 
  isAdmin, 
  isSelected,
  onSelect,
  onUpdateKills, 
  onUpdateWinnings, 
  onUpdateWinnerStatus, 
  onDistributePrize,
  formatCurrency 
}: {
  reg: Registration,
  index: number,
  isAdmin: boolean,
  isSelected: boolean,
  onSelect: (id: string, selected: boolean) => void,
  onUpdateKills: (id: string, kills: number) => void,
  onUpdateWinnings: (id: string, winnings: number) => void,
  onUpdateWinnerStatus: (id: string, status: 'win' | 'loss') => void,
  onDistributePrize: (reg: Registration, amount: number) => void,
  formatCurrency: (amount: number) => string
}) => {
  const [kills, setKills] = useState(reg.kills || 0);
  const [winnings, setWinnings] = useState(reg.winnings || 0);

  useEffect(() => {
    setKills(reg.kills || 0);
  }, [reg.kills]);

  useEffect(() => {
    setWinnings(reg.winnings || 0);
  }, [reg.winnings]);

  const handleKillsBlur = () => {
    if (kills !== (reg.kills || 0)) {
      onUpdateKills(reg.id, kills);
    }
  };

  const handleWinningsBlur = () => {
    if (winnings !== (reg.winnings || 0)) {
      onUpdateWinnings(reg.id, winnings);
    }
  };

  if (!isAdmin) {
    return (
      <div 
        className={`flex items-center gap-4 p-4 rounded-2xl border transition-all ${
          reg.winnerStatus === 'win' 
            ? 'bg-emerald-500/5 border-emerald-500/20 shadow-[0_0_20px_rgba(16,185,129,0.05)]' 
            : 'bg-zinc-950/50 border-zinc-800/50'
        }`}
      >
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm ${
          reg.winnerStatus === 'win' ? 'bg-emerald-600 text-white' : 'bg-zinc-900 text-zinc-500'
        }`}>
          {index + 1}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex flex-col gap-0.5">
            <span className="text-white font-bold truncate">
              {reg.inGameName || reg.userDisplayName}
              {reg.teammates && reg.teammates.length > 0 && reg.teammates.map((tm, i) => (
                <span key={i}>, {tm.ign || tm.displayName}</span>
              ))}
            </span>
            {reg.winnerStatus === 'win' && (
              <span className="flex items-center gap-1 w-fit px-2 py-0.5 bg-emerald-500/20 text-emerald-500 text-[8px] font-black uppercase tracking-widest rounded-full border border-emerald-500/30">
                <Medal className="w-2 h-2" />
                Winner
              </span>
            )}
          </div>
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
            {reg.teamName && <span className="text-orange-500">Team: {reg.teamName}</span>}
            {reg.teamName && <span className="text-zinc-800">•</span>}
            <span>ID: {reg.freeFireId}</span>
            {reg.teammates && reg.teammates.length > 0 && reg.teammates.map((tm, i) => tm.freeFireId && (
              <React.Fragment key={i}>
                <span className="text-zinc-800">•</span>
                <span>ID: {tm.freeFireId}</span>
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="text-center">
            <div className="flex items-center gap-1 text-zinc-500 mb-0.5">
              <Target className="w-3 h-3" />
              <span className="text-[9px] font-bold uppercase">Kills</span>
            </div>
            <span className="text-white font-black">{reg.kills || 0}</span>
          </div>
          
          <div className="text-right min-w-[80px]">
            <div className="flex items-center justify-end gap-1 text-zinc-500 mb-0.5">
              <Wallet className="w-3 h-3" />
              <span className="text-[9px] font-bold uppercase">Won</span>
            </div>
            <span className="text-orange-500 font-black">{formatCurrency(reg.winnings || 0)}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-zinc-950 p-4 rounded-2xl border transition-all space-y-4 ${isSelected ? 'border-orange-500/50 bg-orange-500/[0.02]' : 'border-zinc-800'}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <input 
            type="checkbox"
            checked={isSelected}
            onChange={(e) => onSelect(reg.id, e.target.checked)}
            className="w-4 h-4 rounded border-zinc-800 bg-zinc-900 text-orange-600 focus:ring-orange-500"
          />
          <div className="flex-1">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-bold text-white block">
                {reg.userDisplayName}
                {reg.teammates && reg.teammates.length > 0 && reg.teammates.map((tm, i) => (
                  <span key={i} className="text-zinc-400"> + {tm.displayName}</span>
                ))}
                {reg.teamName && <span className="ml-2 px-2 py-0.5 bg-orange-500/10 text-orange-500 text-[8px] rounded uppercase font-black">Team: {reg.teamName}</span>}
              </span>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] text-zinc-600 font-bold uppercase tracking-tighter">IGN:</span>
                  <span className="text-[10px] text-zinc-400 font-mono uppercase">{reg.inGameName}</span>
                  {reg.teammates && reg.teammates.length > 0 && reg.teammates.map((tm, i) => tm.ign && (
                    <span key={i} className="text-[10px] text-zinc-500 font-mono uppercase">, {tm.ign}</span>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] text-zinc-600 font-bold uppercase tracking-tighter">ID:</span>
                  <span className="text-[10px] text-zinc-400 font-mono uppercase">{reg.freeFireId}</span>
                  {reg.teammates && reg.teammates.length > 0 && reg.teammates.map((tm, i) => tm.freeFireId && (
                    <span key={i} className="text-[10px] text-zinc-500 font-mono uppercase">, {tm.freeFireId}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => onUpdateWinnerStatus(reg.id, 'win')}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all ${reg.winnerStatus === 'win' ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'}`}
          >
            Win
          </button>
          <button 
            onClick={() => onUpdateWinnerStatus(reg.id, 'loss')}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all ${reg.winnerStatus === 'loss' ? 'bg-red-600 text-white' : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'}`}
          >
            Loss
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Kills</label>
          <input 
            type="number"
            value={kills}
            onChange={(e) => setKills(Number(e.target.value))}
            onBlur={handleKillsBlur}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-white text-xs focus:outline-none focus:border-orange-500"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Winnings (BDT)</label>
          <input 
            type="number"
            value={winnings}
            onChange={(e) => setWinnings(Number(e.target.value))}
            onBlur={handleWinningsBlur}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-white text-xs focus:outline-none focus:border-orange-500"
          />
        </div>
      </div>

      {!reg.isPaid && (
        <button 
          onClick={() => onDistributePrize(reg, winnings)}
          className="w-full bg-orange-600 hover:bg-orange-700 text-white py-2 rounded-xl text-[10px] font-bold uppercase shadow-lg shadow-orange-600/20 transition-all flex items-center justify-center gap-2"
        >
          <Wallet className="w-3 h-3" />
          Add Money ({formatCurrency(winnings)})
        </button>
      )}
      {reg.isPaid && (
        <div className="w-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 py-2 rounded-xl text-[10px] font-bold uppercase flex items-center justify-center gap-2">
          <Medal className="w-3 h-3" />
          Paid
        </div>
      )}
    </div>
  );
};

const Results = ({ profile, settings }: { profile: UserProfile | null, settings: AppSettings | null }) => {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [loadingRegs, setLoadingRegs] = useState(false);
  const [selectedRegIds, setSelectedRegIds] = useState<Set<string>>(new Set());
  const [batchActionLoading, setBatchActionLoading] = useState(false);
  const [toast, setToast] = useState<{ show: boolean; message: string; type: 'success' | 'error' }>({
    show: false,
    message: '',
    type: 'success'
  });

  const toggleSelectAll = () => {
    if (selectedRegIds.size === registrations.length) {
      setSelectedRegIds(new Set());
    } else {
      setSelectedRegIds(new Set(registrations.map(r => r.id)));
    }
  };

  const handleSelectReg = (id: string, selected: boolean) => {
    const next = new Set(selectedRegIds);
    if (selected) next.add(id);
    else next.delete(id);
    setSelectedRegIds(next);
  };

  const handleBatchDistribute = async () => {
    const selectedList = registrations.filter(r => selectedRegIds.has(r.id) && !r.isPaid && (r.winnings || 0) > 0);
    if (selectedList.length === 0) {
      showError("No unpaid players with winnings selected.");
      return;
    }

    if (!window.confirm(`Are you sure you want to add money to ${selectedList.length} selected players?`)) return;

    setBatchActionLoading(true);
    try {
      for (const reg of selectedList) {
        await handleDistributePrize(reg, reg.winnings || 0);
      }
      showSuccess(`Successfully paid ${selectedList.length} players!`);
      setSelectedRegIds(new Set());
    } catch (error) {
      console.error(error);
      showError("Some distributions failed.");
    } finally {
      setBatchActionLoading(false);
    }
  };

  const showSuccess = (msg: string) => setToast({ show: true, message: msg, type: 'success' });
  const showError = (msg: string) => setToast({ show: true, message: msg, type: 'error' });

  useEffect(() => {
    const now = new Date();
    // Show tournaments from the last 7 days now instead of 24h
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    
    const q = query(
      collection(db, 'tournaments'), 
      where('startTime', '>=', sevenDaysAgo),
      orderBy('startTime', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Tournament));
      setTournaments(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'tournaments');
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const fetchRegistrations = async (tournamentId: string) => {
    setLoadingRegs(true);
    try {
      const q = query(
        collection(db, 'registrations'),
        where('tournamentId', '==', tournamentId)
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Registration));
      
      // Sort by winnings then kills
      data.sort((a, b) => {
        if ((b.winnings || 0) !== (a.winnings || 0)) {
          return (b.winnings || 0) - (a.winnings || 0);
        }
        return (b.kills || 0) - (a.kills || 0);
      });
      setRegistrations(data);
    } catch (error) {
      console.error(error);
      showError("Failed to fetch registrations");
    } finally {
      setLoadingRegs(false);
    }
  };

  const handleUpdateKills = async (regId: string, kills: number) => {
    try {
      await updateDoc(doc(db, 'registrations', regId), { kills });
      showSuccess("Kills updated!");
      // Update local state to reflect change immediately without waiting for re-fetch if needed
      setRegistrations(prev => prev.map(r => r.id === regId ? { ...r, kills } : r));
    } catch (error) {
      console.error(error);
      showError("Failed to update kills");
    }
  };

  const handleUpdateWinnings = async (regId: string, winnings: number) => {
    try {
      await updateDoc(doc(db, 'registrations', regId), { winnings });
      showSuccess("Winnings updated!");
      setRegistrations(prev => prev.map(r => r.id === regId ? { ...r, winnings } : r));
    } catch (error) {
      console.error(error);
      showError("Failed to update winnings");
    }
  };

  const handleUpdateWinnerStatus = async (regId: string, status: 'win' | 'loss') => {
    try {
      await updateDoc(doc(db, 'registrations', regId), { winnerStatus: status });
      showSuccess(`Status updated to ${status}!`);
      setRegistrations(prev => prev.map(r => r.id === regId ? { ...r, winnerStatus: status } : r));
    } catch (error) {
      console.error(error);
      showError("Failed to update status");
    }
  };

  const handleDistributePrize = async (reg: Registration, amount: number) => {
    if (amount <= 0) {
      showError("Amount must be greater than 0");
      return;
    }
    if (!selectedTournament) return;

    const teammateNames = reg.teammates && reg.teammates.length > 0 
      ? reg.teammates.map(tm => tm.ign || tm.displayName).join(', ') 
      : '';
    const fullDisplayName = teammateNames 
      ? `${reg.inGameName || reg.userDisplayName}, ${teammateNames}` 
      : (reg.inGameName || reg.userDisplayName);

    if (!window.confirm(`Are you sure you want to add ${formatCurrency(amount)} to ${fullDisplayName}'s balance?`)) return;

    try {
      await runTransaction(db, async (transaction) => {
        const regRef = doc(db, 'registrations', reg.id);
        const regDoc = await transaction.get(regRef);
        
        if (!regDoc.exists()) {
          throw new Error("Registration not found");
        }
        
        if (regDoc.data().isPaid) {
          throw new Error("Prize already distributed for this player in this match!");
        }

        const userRef = doc(db, 'users', reg.userId);
        const userDoc = await transaction.get(userRef);
        
        if (!userDoc.exists()) {
           throw new Error("User not found");
        }

        // Update user balance
        transaction.update(userRef, {
          balance: increment(amount),
          totalWon: increment(amount)
        });
        
        // Record the win
        const winnerRef = doc(collection(db, 'winners'));
        transaction.set(winnerRef, {
          tournamentId: selectedTournament.id,
          tournamentTitle: selectedTournament.title,
          userId: reg.userId,
          userDisplayName: fullDisplayName, // Store composite name
          amount: amount,
          createdAt: new Date().toISOString()
        });

        // Mark registration as paid
        transaction.update(regRef, {
          isPaid: true
        });
      });

      showSuccess(`Added ${formatCurrency(amount)} to ${reg.userDisplayName}'s wallet!`);
      
      // Update local state to mark as paid instead of removing
      setRegistrations(prev => prev.map(r => r.id === reg.id ? { ...r, isPaid: true } : r));
    } catch (error: any) {
      console.error(error);
      showError(error.message || "Failed to distribute prize");
    }
  };

  const filteredTournaments = tournaments.filter(t => 
    t.status === 'completed' &&
    t.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {[1, 2, 3].map(i => (
          <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-[2rem] aspect-[16/9] animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8 pb-24">
      <div className="space-y-1">
        <h1 className="text-3xl font-black text-white uppercase italic tracking-tight">Match <span className="text-orange-600">Results</span></h1>
        <p className="text-zinc-500 font-medium">Check winners and player performance.</p>
      </div>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-600" />
        <input 
          type="text" 
          placeholder="Search matches..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl pl-12 pr-4 py-4 text-white font-bold focus:outline-none focus:border-orange-500 transition-all"
        />
      </div>

      {filteredTournaments.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 rounded-[3rem] p-20 text-center space-y-6">
          <div className="w-20 h-20 bg-zinc-950 rounded-3xl flex items-center justify-center mx-auto border border-zinc-800">
            <Trophy className="w-10 h-10 text-zinc-800" />
          </div>
          <div className="space-y-2">
            <h3 className="text-2xl font-black text-white uppercase italic">No Results Yet</h3>
            <p className="text-zinc-500 max-w-xs mx-auto">ম্যাচ শেষ হওয়ার ৫ মিনিটের মধ্যে এখানে রেজাল্ট দেখা যাবে।</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredTournaments.map(t => (
            <TournamentCard 
              key={t.id} 
              tournament={t} 
              formatCurrency={formatCurrency} 
              settings={settings}
              onClick={() => {
                setSelectedTournament(t);
                fetchRegistrations(t.id);
              }}
            />
          ))}
        </div>
      )}

      <AnimatePresence>
        {selectedTournament && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
            onClick={() => setSelectedTournament(null)}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-zinc-900 border border-zinc-800 rounded-[2.5rem] w-full max-w-2xl overflow-hidden shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-8 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50 backdrop-blur-xl">
                <div className="space-y-1">
                  <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter leading-none">{selectedTournament.title}</h3>
                  <div className="flex items-center gap-3 text-[10px] text-zinc-500 font-bold uppercase tracking-widest">
                    <span className="flex items-center gap-1"><Target className="w-3 h-3 text-orange-500" /> {selectedTournament.mode}</span>
                    <span className="text-zinc-800">•</span>
                    <span className="flex items-center gap-1"><Medal className="w-3 h-3 text-emerald-500" /> {selectedTournament.map}</span>
                    <span className="text-zinc-800">•</span>
                    <span className="flex items-center gap-1 opacity-60">{new Date(selectedTournament.startTime).toLocaleDateString()}</span>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedTournament(null)}
                  className="p-3 hover:bg-zinc-800 rounded-2xl transition-all active:scale-90"
                >
                  <X className="w-6 h-6 text-zinc-400" />
                </button>
              </div>
              
              <div className="p-8 max-h-[70vh] overflow-y-auto space-y-4 custom-scrollbar">
                {loadingRegs ? (
                  <div className="text-center py-12 text-zinc-500 font-bold uppercase tracking-widest animate-pulse">Loading Results...</div>
                ) : registrations.length === 0 ? (
                  <div className="text-center py-12 text-zinc-500">No player data available for this match.</div>
                ) : (
                  <div className="space-y-3">
                    {profile?.role === 'admin' && registrations.length > 0 && (
                      <div className="flex items-center justify-between mb-4 px-2">
                        <button 
                          onClick={toggleSelectAll}
                          className="text-[10px] font-bold text-zinc-500 hover:text-white uppercase tracking-widest transition-colors"
                        >
                          {selectedRegIds.size === registrations.length ? 'Deselect All' : 'Select All'}
                        </button>
                        {selectedRegIds.size > 0 && (
                          <button 
                            onClick={handleBatchDistribute}
                            disabled={batchActionLoading}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-[10px] font-black uppercase shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2"
                          >
                            {batchActionLoading ? '...' : (
                              <>
                                <Wallet className="w-3 h-3" />
                                Pay Selected ({selectedRegIds.size})
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}
                    {registrations.map((reg, index) => (
                      <ResultRow 
                        key={reg.id}
                        reg={reg}
                        index={index}
                        isAdmin={profile?.role === 'admin'}
                        isSelected={selectedRegIds.has(reg.id)}
                        onSelect={handleSelectReg}
                        onUpdateKills={handleUpdateKills}
                        onUpdateWinnings={handleUpdateWinnings}
                        onUpdateWinnerStatus={handleUpdateWinnerStatus}
                        onDistributePrize={handleDistributePrize}
                        formatCurrency={formatCurrency}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="p-6 bg-zinc-950/50 border-t border-zinc-800 text-center">
                <p className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">
                  Total Prize Distributed: {formatCurrency(registrations.reduce((acc, curr) => acc + (curr.winnings || 0), 0))}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      
      <Toast 
        isVisible={toast.show} 
        message={toast.message} 
        type={toast.type} 
        onClose={() => setToast(prev => ({ ...prev, show: false }))} 
      />
    </div>
  );
};

export default Results;
