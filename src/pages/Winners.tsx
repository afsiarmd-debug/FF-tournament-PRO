import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Trophy, ChevronLeft, Calendar, Search, Filter } from 'lucide-react';
import { collection, query, orderBy, limit, onSnapshot, where, updateDoc, doc, increment, addDoc, deleteDoc, runTransaction, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { formatCurrency } from '../lib/sharedUtils';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { Registration, UserProfile } from '../types';
import Toast from '../components/Toast';

interface ExtendedRegistration extends Registration {
  tournamentTitle?: string;
}

const Winners = ({ profile }: { profile: UserProfile | null }) => {
  const [registrations, setRegistrations] = useState<ExtendedRegistration[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<'all' | 'win' | 'loss' | 'pending'>('all');
  const navigate = useNavigate();

  const isAdmin = profile?.role === 'admin';

  // Toast State
  const [toast, setToast] = useState<{ show: boolean; message: string; type: 'success' | 'error' }>({
    show: false,
    message: '',
    type: 'success'
  });

  const showSuccess = (msg: string) => setToast({ show: true, message: msg, type: 'success' });
  const showError = (msg: string) => setToast({ show: true, message: msg, type: 'error' });

  useEffect(() => {
    // Fetch all registrations
    const q = query(collection(db, 'registrations'), orderBy('registeredAt', 'desc'), limit(100));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      try {
        const regs = await Promise.all(snapshot.docs.map(async (docSnap) => {
          const data = docSnap.data() as Registration;
          // Fetch tournament title
          let tournamentTitle = 'Unknown Tournament';
          try {
            const tDoc = await getDoc(doc(db, 'tournaments', data.tournamentId));
            if (tDoc.exists()) {
              tournamentTitle = tDoc.data().title;
            }
          } catch (e) {
            console.error("Error fetching tournament title", e);
          }
          return { id: docSnap.id, ...data, tournamentTitle };
        }));
        setRegistrations(regs);
      } catch (err) {
        console.error("Error processing registrations in listener:", err);
      }
    }, (error) => {
      console.error("Error fetching registrations:", error);
      showError("Failed to fetch registrations");
    });
    return unsubscribe;
  }, []);

  const handleUpdateStatus = async (regId: string, status: 'win' | 'loss') => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'registrations', regId), { winnerStatus: status });
      showSuccess(`Status updated to ${status.toUpperCase()}`);
    } catch (error) {
      console.error("Failed to update status", error);
      showError("Failed to update status");
    }
  };

  const [showPrizeModal, setShowPrizeModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedReg, setSelectedReg] = useState<ExtendedRegistration | null>(null);
  const [prizeAmount, setPrizeAmount] = useState<number | ''>('');

  const handleAddPrizeClick = (reg: ExtendedRegistration) => {
    setSelectedReg(reg);
    setPrizeAmount('');
    setShowPrizeModal(true);
  };

  const handleDeleteClick = (reg: ExtendedRegistration) => {
    setSelectedReg(reg);
    setShowDeleteModal(true);
  };

  const handleConfirmPrize = async () => {
    if (!selectedReg || !prizeAmount || Number(prizeAmount) <= 0) return;

    const teammateNames = selectedReg.teammates && selectedReg.teammates.length > 0
      ? selectedReg.teammates.map(tm => tm.ign || tm.displayName).join(', ')
      : '';
    const fullDisplayName = teammateNames
      ? `${selectedReg.inGameName || selectedReg.userDisplayName}, ${teammateNames}`
      : (selectedReg.inGameName || selectedReg.userDisplayName);

    try {
      await runTransaction(db, async (transaction) => {
        const regRef = doc(db, 'registrations', selectedReg.id);
        const regDoc = await transaction.get(regRef);

        if (!regDoc.exists()) {
          throw new Error("Registration not found");
        }

        if (regDoc.data().isPaid) {
          throw new Error("Prize already distributed for this player in this match!");
        }

        const userRef = doc(db, 'users', selectedReg.userId);
        const userDoc = await transaction.get(userRef);

        if (!userDoc.exists()) {
          throw new Error("User not found");
        }

        // 1. Add balance to user
        transaction.update(userRef, {
          balance: increment(Number(prizeAmount)),
          totalWon: increment(Number(prizeAmount))
        });

        // 2. Create winner record
        const winnerRef = doc(collection(db, 'winners'));
        transaction.set(winnerRef, {
          tournamentId: selectedReg.tournamentId,
          tournamentTitle: selectedReg.tournamentTitle,
          userId: selectedReg.userId,
          userDisplayName: fullDisplayName,
          amount: Number(prizeAmount),
          createdAt: new Date().toISOString()
        });

        // 3. Mark registration as paid
        transaction.update(regRef, {
          isPaid: true
        });
      });

      showSuccess(`Successfully added ${formatCurrency(Number(prizeAmount))} to ${fullDisplayName}'s account!`);
      setShowPrizeModal(false);
      setSelectedReg(null);
      setPrizeAmount('');
    } catch (error: any) {
      console.error("Failed to add prize", error);
      showError(error.message || "Failed to add prize");
    }
  };

  const handleDeleteRegistration = async () => {
    if (!isAdmin || !selectedReg) return;
    setIsDeleting(true);

    try {
      await deleteDoc(doc(db, 'registrations', selectedReg.id));
      
      // Try to decrement registeredCount
      try {
        await updateDoc(doc(db, 'tournaments', selectedReg.tournamentId), {
          registeredCount: increment(-1)
        });
      } catch (e) {
        console.warn("Could not update tournament count (tournament might be deleted)");
      }
      showSuccess("Registration deleted successfully");
      setShowDeleteModal(false);
      setSelectedReg(null);
    } catch (error) {
      console.error("Failed to delete registration", error);
      showError("Failed to delete registration");
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredRegistrations = registrations.filter(reg => {
    const matchesSearch = reg.userDisplayName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          reg.tournamentTitle?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filter === 'all' || (reg.winnerStatus || 'pending') === filter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-24 space-y-8">
      <Toast 
        message={toast.message}
        type={toast.type}
        isVisible={toast.show}
        onClose={() => setToast(prev => ({ ...prev, show: false }))}
      />

      {/* Delete Confirmation Modal */}
      {showDeleteModal && selectedReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setShowDeleteModal(false)}>
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl p-6 space-y-6" onClick={e => e.stopPropagation()}>
            <div className="text-center space-y-2">
              <h3 className="text-xl font-black text-white uppercase italic tracking-tighter">Delete Registration?</h3>
              <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">For {selectedReg.userDisplayName}</p>
              <p className="text-sm text-zinc-400">This action cannot be undone.</p>
            </div>
            
            <div className="flex gap-3">
              <button 
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-3 rounded-xl text-xs font-bold uppercase transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={handleDeleteRegistration}
                disabled={isDeleting}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 rounded-xl text-xs font-bold uppercase transition-all shadow-lg shadow-red-600/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Prize Amount Modal */}
      {showPrizeModal && selectedReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setShowPrizeModal(false)}>
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl p-6 space-y-6" onClick={e => e.stopPropagation()}>
            <div className="text-center space-y-2">
              <h3 className="text-xl font-black text-white uppercase italic tracking-tighter">Add Prize Money</h3>
              <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">For {selectedReg.userDisplayName}</p>
            </div>
            
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {[10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(amount => (
                  <button
                    key={amount}
                    onClick={() => setPrizeAmount(amount)}
                    className={`py-2 rounded-xl text-xs font-bold uppercase transition-all ${
                      prizeAmount === amount 
                        ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20' 
                        : 'bg-zinc-950 text-zinc-500 hover:bg-zinc-800'
                    }`}
                  >
                    {amount}
                  </button>
                ))}
              </div>
              
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-bold text-xs">Custom</span>
                <input 
                  type="number" 
                  placeholder="Enter amount"
                  value={prizeAmount}
                  onChange={(e) => setPrizeAmount(Number(e.target.value))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-16 pr-4 py-3 text-white font-bold focus:outline-none focus:border-orange-500 text-sm"
                />
              </div>
            </div>

            <button 
              onClick={handleConfirmPrize}
              disabled={!prizeAmount || Number(prizeAmount) <= 0}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl text-xs font-bold uppercase transition-all shadow-lg shadow-emerald-600/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Confirm & Send
            </button>
          </div>
        </div>
      )}

      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-zinc-500 hover:text-white transition-colors mb-4"
      >
        <ChevronLeft className="w-4 h-4" />
        Back
      </button>

      <div className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 bg-orange-600/20 rounded-2xl flex items-center justify-center border border-orange-600/30">
          <Trophy className="w-6 h-6 text-orange-600" />
        </div>
        <div>
          <h1 className="text-3xl font-black text-white uppercase italic tracking-tighter">
            Live Tournament Results
          </h1>
          <p className="text-zinc-500 text-sm font-bold uppercase tracking-widest">
            Real-time Win/Loss Updates
          </p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input 
            type="text" 
            placeholder="Search player or tournament..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-4 py-3 text-white focus:outline-none focus:border-orange-500"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0">
          {(['all', 'win', 'loss', 'pending'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest whitespace-nowrap transition-all ${
                filter === f 
                  ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20' 
                  : 'bg-zinc-900 text-zinc-500 hover:bg-zinc-800'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {filteredRegistrations.length === 0 ? (
          <div className="text-center py-12 bg-zinc-900 border border-zinc-800 rounded-3xl">
            <Trophy className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
            <p className="text-zinc-500 font-bold uppercase tracking-widest">No results found</p>
          </div>
        ) : (
          filteredRegistrations.map((reg, index) => (
            <motion.div
              key={reg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 group hover:border-orange-600/30 transition-all"
            >
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-white ${
                  reg.winnerStatus === 'win' ? 'bg-emerald-600 shadow-lg shadow-emerald-600/20' :
                  reg.winnerStatus === 'loss' ? 'bg-red-600 shadow-lg shadow-red-600/20' :
                  'bg-zinc-800 text-zinc-500'
                }`}>
                  {reg.winnerStatus === 'win' ? 'W' : reg.winnerStatus === 'loss' ? 'L' : '?'}
                </div>
                <div>
                  <h3 className="text-white font-bold text-lg flex items-center gap-2">
                    {reg.userDisplayName}
                    {reg.teammates && reg.teammates.length > 0 && reg.teammates.map((tm, i) => (
                      <span key={i} className="text-zinc-500 font-normal ml-1"> + {tm.displayName}</span>
                    ))}
                    {reg.winnerStatus === 'win' && <span className="text-[10px] bg-emerald-500/20 text-emerald-500 px-2 py-0.5 rounded uppercase font-bold">Winner</span>}
                  </h3>
                  <p className="text-zinc-500 text-xs font-bold uppercase tracking-wide">
                    {reg.tournamentTitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <span className="text-[10px] text-zinc-600 font-mono bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                      IGN: {reg.inGameName}
                      {reg.teammates && reg.teammates.length > 0 && reg.teammates.map((tm, i) => tm.ign && (
                        <span key={i}>, {tm.ign}</span>
                      ))}
                    </span>
                    <span className="text-[10px] text-zinc-600 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {format(new Date(reg.registeredAt), 'MMM d, h:mm a')}
                    </span>
                  </div>
                </div>
              </div>

              {isAdmin ? (
                <div className="flex items-center gap-2 mt-2 md:mt-0">
                  <button 
                    onClick={() => handleUpdateStatus(reg.id, 'win')}
                    className={`px-3 py-2 rounded-lg text-[10px] font-bold uppercase transition-all ${
                      reg.winnerStatus === 'win' 
                        ? 'bg-emerald-600 text-white ring-2 ring-emerald-500/50' 
                        : 'bg-zinc-800 text-zinc-400 hover:bg-emerald-600/20 hover:text-emerald-500'
                    }`}
                  >
                    Win
                  </button>
                  <button 
                    onClick={() => handleUpdateStatus(reg.id, 'loss')}
                    className={`px-3 py-2 rounded-lg text-[10px] font-bold uppercase transition-all ${
                      reg.winnerStatus === 'loss' 
                        ? 'bg-red-600 text-white ring-2 ring-red-500/50' 
                        : 'bg-zinc-800 text-zinc-400 hover:bg-red-600/20 hover:text-red-500'
                    }`}
                  >
                    Loss
                  </button>
                  {reg.winnerStatus === 'win' && !reg.isPaid && (
                    <button 
                      onClick={() => handleAddPrizeClick(reg)}
                      className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg text-[10px] font-bold uppercase shadow-lg shadow-orange-600/20 transition-all ml-2"
                    >
                      Add Money
                    </button>
                  )}
                  {reg.winnerStatus === 'win' && reg.isPaid && (
                    <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 px-4 py-2 rounded-lg text-[10px] font-bold uppercase ml-2 flex items-center gap-1">
                      <Trophy className="w-3 h-3" />
                      Paid
                    </div>
                  )}
                  <button 
                    onClick={() => handleDeleteClick(reg)}
                    className="bg-red-900/20 hover:bg-red-900/40 text-red-500 px-3 py-2 rounded-lg text-[10px] font-bold uppercase transition-all ml-2 border border-red-500/20"
                  >
                    Delete
                  </button>
                </div>
              ) : (
                <div className="text-right">
                  <span className={`text-sm font-black uppercase tracking-widest ${
                    reg.winnerStatus === 'win' ? 'text-emerald-500' :
                    reg.winnerStatus === 'loss' ? 'text-red-500' :
                    'text-zinc-600'
                  }`}>
                    {reg.winnerStatus === 'win' ? 'Victory' :
                     reg.winnerStatus === 'loss' ? 'Defeated' :
                     'Pending'}
                  </span>
                </div>
              )}
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};

export default Winners;
