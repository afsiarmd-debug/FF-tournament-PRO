import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  updateDoc, 
  addDoc, 
  doc, 
  increment,
  getDocs,
  getDoc,
  runTransaction
} from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile, Tournament, Registration } from '../types';
import { format } from 'date-fns';
import { safeDate } from '../lib/sharedUtils';
import { 
  Shield, 
  Sparkles, 
  Smartphone,
  ChevronRight,
  Globe,
  Wallet,
  X,
  Copy,
  ExternalLink,
  Trash2,
  Camera,
  Loader2
} from 'lucide-react';
import { GoogleGenAI, Type } from '@google/genai';
import { cn } from '../lib/utils';
import { analyzeMatchScreenshot } from '../services/geminiService';

export const RegistrationRow = ({ 
  reg, 
  isSelected,
  onSelect,
  onUpdateKills, 
  onUpdateWinnerStatus, 
  onDelete, 
  onUpdateWinnings, 
  onDistributePrize, 
  showError,
  formatCurrency,
  requestConfirm
}: { 
  reg: Registration, 
  isSelected: boolean,
  onSelect: (id: string, selected: boolean) => void,
  onUpdateKills: (id: string, kills: number) => void,
  onUpdateWinnerStatus: (id: string, status: 'win' | 'loss') => void,
  onDelete: (reg: Registration) => void,
  onUpdateWinnings: (id: string, winnings: number) => void,
  onDistributePrize: (reg: Registration, amount: number) => void,
  showError: (msg: string) => void,
  formatCurrency: (amount: number) => string,
  requestConfirm: (title: string, message: string, onConfirm: () => void, isDestructive?: boolean) => void
}) => {
  const [killsInput, setKillsInput] = useState(reg.kills?.toString() || '0');
  const [winningsInput, setWinningsInput] = useState(reg.winnings?.toString() || '0');

  const handleBlur = () => {
    onUpdateKills(reg.id, Number(killsInput));
    onUpdateWinnings(reg.id, Number(winningsInput));
  };

  return (
    <div className={cn(
      "bg-zinc-950 border rounded-2xl p-4 flex flex-col md:flex-row items-center gap-4 group transition-all",
      isSelected ? "border-orange-500/50 bg-orange-500/[0.02]" : "border-zinc-800/50"
    )}>
      <div className="flex items-center gap-3 w-full md:w-auto">
        <input 
          type="checkbox"
          checked={isSelected}
          onChange={(e) => onSelect(reg.id, e.target.checked)}
          className="w-4 h-4 rounded border-zinc-800 bg-zinc-900 text-orange-600 focus:ring-orange-500"
        />
        <div className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center border border-zinc-800 text-xs font-black text-zinc-500">
          {reg.userDisplayName?.charAt(0) || 'P'}
        </div>
        <div>
          <h4 className="text-white font-bold text-sm flex items-center gap-2">
            {reg.userDisplayName}
            {reg.freeFireId && <span className="text-[10px] text-zinc-500 font-mono font-normal">ID: {reg.freeFireId}</span>}
          </h4>
          <p className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">IGN: {reg.inGameName}</p>
          {reg.teammates && reg.teammates.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {reg.teammates.map((tm, tIdx) => (
                <span key={tIdx} className="text-[8px] bg-zinc-900 text-zinc-500 px-1.5 py-0.5 rounded border border-zinc-800">
                  P{tIdx + 2}: {tm.ign}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 w-full md:w-auto">
        <div className="flex-1 space-y-1">
          <label className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Kills</label>
          <input 
            type="number"
            value={killsInput}
            onChange={(e) => setKillsInput(e.target.value)}
            onBlur={handleBlur}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-white text-xs focus:outline-none focus:border-orange-500 font-mono"
          />
        </div>
        <div className="flex-1 space-y-1">
          <label className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Status</label>
          <div className="flex gap-1">
            <button 
              onClick={() => onUpdateWinnerStatus(reg.id, 'win')}
              className={cn(
                "flex-1 py-1.5 px-2 rounded-lg text-[9px] font-black uppercase transition-all border",
                reg.winnerStatus === 'win' 
                  ? "bg-emerald-600 border-emerald-500 text-white" 
                  : "bg-zinc-900 border-zinc-800 text-zinc-600 hover:text-zinc-400"
              )}
            >
              Win
            </button>
            <button 
              onClick={() => onUpdateWinnerStatus(reg.id, 'loss')}
              className={cn(
                "flex-1 py-1.5 px-2 rounded-lg text-[9px] font-black uppercase transition-all border",
                reg.winnerStatus === 'loss' 
                  ? "bg-red-600 border-red-500 text-white" 
                  : "bg-zinc-900 border-zinc-800 text-zinc-600 hover:text-zinc-400"
              )}
            >
              Loss
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 w-full md:w-auto">
        <div className="flex-1 space-y-1">
          <label className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Winnings (BDT)</label>
          <input 
            type="number"
            value={winningsInput}
            onChange={(e) => setWinningsInput(e.target.value)}
            onBlur={handleBlur}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-white text-xs focus:outline-none focus:border-orange-500"
          />
        </div>
        <button 
          onClick={() => requestConfirm("Cancel Registration?", `Are you sure you want to cancel ${reg.userDisplayName}'s registration and refund fee?`, () => onDelete(reg), true)}
          className="flex items-center gap-2 px-3 py-1.5 bg-red-600/10 hover:bg-red-600 text-red-500 hover:text-white rounded-lg transition-all border border-red-500/20 group"
          title="Cancel Registration & Refund"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span className="text-[10px] font-black uppercase">Cancel Registration</span>
        </button>
      </div>

      <div className="flex items-center gap-3 w-full md:w-auto mt-4 md:mt-0">
        {!reg.isPaid ? (
          <button 
            onClick={() => {
              const amount = Number(winningsInput);
              if (amount >= 0) {
                onDistributePrize(reg, amount);
              } else {
                showError(`Please set valid winnings amount for ${reg.userDisplayName}!`);
              }
            }}
            className="flex-1 bg-orange-600 hover:bg-orange-700 text-white py-2 px-4 rounded-xl text-[10px] font-bold uppercase shadow-lg shadow-orange-600/20 transition-all font-mono flex items-center justify-center gap-2"
          >
            <Wallet className="w-3.5 h-3.5" />
            Add Money
          </button>
        ) : (
          <div className="flex-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 py-2 px-4 rounded-xl text-[10px] font-bold uppercase flex items-center justify-center gap-2">
            <Shield className="w-3.5 h-3.5" />
            Paid
          </div>
        )}
      </div>
    </div>
  );
};

export const TournamentManagementCard = ({ tournament, onUpdate, onDelete, formatCurrency, apiKey, showError, showSuccess, requestConfirm }: { 
  tournament: Tournament, 
  onUpdate: (id: string, rid: string, rpass: string, rexpiry: string) => void,
  onDelete: (id: string) => void,
  formatCurrency: (amount: number) => string,
  apiKey?: string,
  showError: (msg: string) => void,
  showSuccess: (msg: string) => void,
  requestConfirm: (title: string, message: string, onConfirm: () => void, isDestructive?: boolean) => void
}) => {
  const [rid, setRid] = useState(tournament.roomId || '');
  const [rpass, setRpass] = useState(tournament.roomPassword || '');
  const [rexpiry, setRexpiry] = useState(tournament.roomExpiryTime || '');
  const [showAI, setShowAI] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [distributing, setDistributing] = useState(false);
  const [processingScreenshot, setProcessingScreenshot] = useState(false);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [selectedRegIds, setSelectedRegIds] = useState<Set<string>>(new Set());
  const [isUpdatingActive, setIsUpdatingActive] = useState(false);
  const [batchActionLoading, setBatchActionLoading] = useState(false);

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

    requestConfirm(
      "Batch Distribute Prize?",
      `Are you sure you want to distribute prizes to ${selectedList.length} selected players? Total: ${formatCurrency(selectedList.reduce((acc, curr) => acc + (curr.winnings || 0), 0))}`,
      async () => {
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
      }
    );
  };

  const toggleActive = async () => {
    setIsUpdatingActive(true);
    try {
      await updateDoc(doc(db, 'tournaments', tournament.id), {
        isActive: !tournament.isActive
      });
      showSuccess(`Tournament ${!tournament.isActive ? 'activated' : 'deactivated'} successfully!`);
    } catch (error) {
      console.error(error);
      showError("Failed to update status");
    } finally {
      setIsUpdatingActive(false);
    }
  };

  useEffect(() => {
    console.log("Fetching registrations for tournament:", tournament.id);
    const q = query(collection(db, 'registrations'), where('tournamentId', '==', tournament.id));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      console.log("Registrations snapshot size:", snapshot.size);
      setRegistrations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Registration)));
    }, (error) => {
      console.error("TournamentManagementCard snapshot error:", error);
      if (showError) showError("Failed to list registrations");
    });
    return unsubscribe;
  }, [tournament.id]);

  const handleUpdateWinnerStatus = async (regId: string, status: 'win' | 'loss') => {
    try {
      await updateDoc(doc(db, 'registrations', regId), { winnerStatus: status });
      showSuccess(`Player marked as ${status.toUpperCase()}!`);
    } catch (error) {
      console.error(error);
      showError("Failed to update status");
    }
  };

  const handleUpdateKills = async (regId: string, kills: number) => {
    try {
      await updateDoc(doc(db, 'registrations', regId), { kills });
      showSuccess("Kills updated!");
    } catch (error) {
      console.error(error);
      showError("Failed to update kills");
    }
  };

  const handleUpdateWinnings = async (regId: string, winnings: number) => {
    try {
      await updateDoc(doc(db, 'registrations', regId), { winnings });
      showSuccess("Winnings updated!");
    } catch (error) {
      console.error(error);
      showError("Failed to update winnings");
    }
  };

  const handleCompleteTournament = async () => {
    requestConfirm(
      "Complete Tournament?",
      "Are you sure you want to mark this tournament as completed? This will move it to the Results section.",
      async () => {
        try {
          await updateDoc(doc(db, 'tournaments', tournament.id), { status: 'completed', completedAt: new Date().toISOString() });
          showSuccess("Tournament marked as completed!");
        } catch (error) {
          console.error(error);
          showError("Failed to complete tournament");
        }
      }
    );
  };

  const handleDeleteRegistration = async (reg: Registration) => {
    try {
      await runTransaction(db, async (transaction) => {
        const regDoc = await transaction.get(doc(db, 'registrations', reg.id));
        if (!regDoc.exists()) throw new Error("Registration not found");

        const playerCount = reg.teammates && reg.teammates.length > 0 ? reg.teammates.length + 1 : 1;
        const refundAmount = tournament.entryFee * playerCount;

        const userRef = doc(db, 'users', reg.userId);
        const userDoc = await transaction.get(userRef);
        
        transaction.delete(doc(db, 'registrations', reg.id));

        if (userDoc.exists()) {
          transaction.update(userRef, {
            balance: increment(refundAmount)
          });
        }

        transaction.update(doc(db, 'tournaments', tournament.id), {
          registeredCount: increment(-1)
        });
        
        // Add notification for the user
        const notificationRef = doc(collection(db, 'notifications'));
        transaction.set(notificationRef, {
          userId: reg.userId,
          title: 'Registration Cancelled',
          message: `Your registration for ${tournament.title} has been cancelled by admin. ${formatCurrency(refundAmount)} has been refunded to your wallet.`,
          type: 'warning',
          isRead: false,
          createdAt: new Date().toISOString()
        });
      });
      showSuccess("Registration deleted and fee refunded!");
    } catch (error) {
      console.error(error);
      showError("Failed to delete registration");
    }
  };

  const handleDistributePrize = async (reg: Registration, amount: number) => {
    const teammateNames = reg.teammates && reg.teammates.length > 0
      ? reg.teammates.map(tm => tm.ign || tm.displayName).join(', ')
      : '';
    const fullDisplayName = teammateNames
      ? `${reg.inGameName || reg.userDisplayName}, ${teammateNames}`
      : (reg.inGameName || reg.userDisplayName);

    try {
      await runTransaction(db, async (transaction) => {
        const userRef = doc(db, 'users', reg.userId);
        const userDoc = await transaction.get(userRef);
        const regRef = doc(db, 'registrations', reg.id);
        const regDocSnap = await transaction.get(regRef);
        
        if (!regDocSnap.exists()) throw new Error("Registration not found");
        if (regDocSnap.data().isPaid) throw new Error("Already paid");

        transaction.update(userRef, {
          balance: increment(amount),
          totalWon: increment(amount)
        });
        
        transaction.set(doc(collection(db, 'winners')), {
          tournamentId: tournament.id,
          tournamentTitle: tournament.title,
          userId: reg.userId,
          userDisplayName: fullDisplayName,
          amount: amount,
          createdAt: new Date().toISOString()
        });

        transaction.update(regRef, { isPaid: true });
      });
      showSuccess(`Prize of ${formatCurrency(amount)} distributed to ${fullDisplayName}!`);
    } catch (error: any) {
      console.error(error);
      showError(error.message || "Failed to distribute prize");
    }
  };

  const handleSendRoomSMS = async () => {
    if (!rid || !rpass) {
      showError("Please set Room ID and Password first.");
      return;
    }
    
    requestConfirm(
      "Send Room Details via SMS?",
      `This will send the Room ID and Password to all ${registrations.length} registered players. Continue?`,
      async () => {
        try {
          const phoneNumbers: string[] = [];
          for (const reg of registrations) {
            const userDoc = await getDoc(doc(db, 'users', reg.userId));
            if (userDoc.exists()) {
              const userData = userDoc.data() as UserProfile;
              if (userData.phoneNumber) {
                phoneNumbers.push(userData.phoneNumber);
              }
            }
          }

          if (phoneNumbers.length > 0) {
            const message = `Match Room ID: ${rid}, Password: ${rpass}. Valid until: ${rexpiry || 'Match Start'}`;
            await fetch('/api/send-sms', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ phoneNumbers, message }),
            });
            showSuccess(`SMS sent to ${phoneNumbers.length} players!`);
          } else {
            showError("No valid phone numbers found for registered players.");
          }
        } catch (error) {
          console.error(error);
          showError("Failed to send SMS.");
        }
      }
    );
  };

  const handleAIDistribution = async () => {
    if (!apiKey) {
      showError("Please set Gemini API Key in Settings first.");
      return;
    }
    if (!aiPrompt.trim()) {
      showError("Please enter the distribution instructions.");
      return;
    }

    setDistributing(true);
    try {
      const q = query(collection(db, 'registrations'), where('tournamentId', '==', tournament.id));
      const snapshot = await getDocs(q);
      const regs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Registration));

      if (regs.length === 0) {
        showError("No players registered for this tournament.");
        setDistributing(false);
        return;
      }

      const ai = new GoogleGenAI({ apiKey });
      const prompt = `
        You are an AI assistant for a gaming tournament app. 
        The admin wants to distribute prizes based on the following instruction: "${aiPrompt}"
        
        Here is the list of registered players (In-Game Names):
        ${regs.map(r => r.inGameName).join(', ')}

        Match the In-Game Names from the admin's instruction to the registered players.
        Return a JSON array of objects, where each object has:
        - "ign": the exact In-Game Name of the winner.
        - "amount": the amount of money to reward them (number).
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                ign: { type: Type.STRING },
                amount: { type: Type.NUMBER }
              },
              required: ["ign", "amount"]
            }
          }
        }
      });

      const resultText = response.text;
      if (!resultText) throw new Error("Empty response from AI");
      
      const distributionPlan: { ign: string, amount: number }[] = JSON.parse(resultText);

      if (distributionPlan.length === 0) {
        showError("AI could not find any matching players or amounts from your instruction.");
        setDistributing(false);
        return;
      }

      let successCount = 0;
      for (const plan of distributionPlan) {
        const reg = regs.find(r => r.inGameName?.toLowerCase() === plan.ign.toLowerCase());
        if (reg) {
          const teammateNames = reg.teammates && reg.teammates.length > 0
            ? reg.teammates.map(tm => tm.ign || tm.displayName).join(', ')
            : '';
          const fullDisplayName = teammateNames
            ? `${reg.inGameName || reg.userDisplayName}, ${teammateNames}`
            : (reg.inGameName || reg.userDisplayName);

          await updateDoc(doc(db, 'users', reg.userId), {
            balance: increment(plan.amount),
            totalWon: increment(plan.amount)
          });
          await addDoc(collection(db, 'winners'), {
            tournamentId: tournament.id,
            tournamentTitle: tournament.title,
            userId: reg.userId,
            userDisplayName: fullDisplayName,
            amount: plan.amount,
            createdAt: new Date().toISOString()
          });
          successCount++;
        }
      }

      await updateDoc(doc(db, 'tournaments', tournament.id), {
        status: 'completed'
      });

      showSuccess(`Successfully distributed prizes to ${successCount} players! Tournament marked as completed.`);
      setShowAI(false);
      setAiPrompt('');
    } catch (error) {
      console.error("AI Distribution failed:", error);
      showError("Failed to distribute prizes. Please check the instruction and try again.");
    } finally {
      setDistributing(false);
    }
  };

  const handleScreenshotProcess = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProcessingScreenshot(true);
    try {
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve) => {
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      
      const base64WithHeader = await base64Promise;
      const base64 = base64WithHeader.split(',')[1];

      const extractedResults = await analyzeMatchScreenshot(base64);
      
      if (extractedResults.length === 0) {
        showError("AI could not find any readable names or scores in the image.");
        return;
      }

      let matchCount = 0;
      const batchUpdates: Promise<void>[] = [];

      for (const result of extractedResults) {
        const matchedReg = registrations.find(reg => {
          const leaderMatch = reg.inGameName?.toLowerCase().trim() === result.ign.toLowerCase().trim();
          const teammateMatch = reg.teammates?.some(tm => tm.ign?.toLowerCase().trim() === result.ign.toLowerCase().trim());
          return leaderMatch || teammateMatch;
        });

        if (matchedReg) {
          // Calculate Prize
          let posPrize = 0;
          if (result.position === 1) posPrize = tournament.prize1 || 0;
          else if (result.position === 2) posPrize = tournament.prize2 || 0;
          else if (result.position === 3) posPrize = tournament.prize3 || 0;
          else if (result.position === 4) posPrize = tournament.prize4 || 0;
          else if (result.position === 5) posPrize = tournament.prize5 || 0;
          else if (result.position === 6) posPrize = tournament.prize6 || 0;
          else if (result.position === 7) posPrize = tournament.prize7 || 0;
          
          if (tournament.rankPrizes && tournament.rankPrizes[result.position]) {
            posPrize = tournament.rankPrizes[result.position];
          }

          const killPrize = result.kills * (tournament.perKill || 0);
          const totalWinnings = posPrize + killPrize;

          batchUpdates.push(
            updateDoc(doc(db, 'registrations', matchedReg.id), {
              kills: result.kills,
              winnings: totalWinnings,
              winnerStatus: result.position === 1 ? 'win' : 'loss'
            })
          );
          matchCount++;
        }
      }

      await Promise.all(batchUpdates);
      showSuccess(`Processed screenshot! Matched ${matchCount} players and updated their scores.`);
    } catch (error) {
      console.error("Screenshot processing error:", error);
      showError("Failed to process screenshot. Please try again with a clearer image.");
    } finally {
      setProcessingScreenshot(false);
      if (e.target) e.target.value = '';
    }
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-4">
      <div className="mb-4 pb-4 border-b border-zinc-800">
        <div className="flex items-center justify-between gap-4 mb-2">
          <h3 className="text-2xl font-black text-white italic tracking-tighter uppercase">{tournament.title}</h3>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
              tournament.status === 'completed' ? 'bg-emerald-500/20 text-emerald-500' :
              tournament.status === 'ongoing' ? 'bg-blue-500/20 text-blue-500' :
              'bg-orange-500/20 text-orange-500'
            }`}>
              {tournament.status}
            </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-zinc-400 font-bold tracking-widest uppercase">
          <span className="bg-zinc-800 px-3 py-1 rounded-lg text-orange-500">{tournament.mode}</span>
          <span className="bg-zinc-800 px-3 py-1 rounded-lg">{tournament.map}</span>
          <span className="bg-zinc-800 px-3 py-1 rounded-lg">{format(safeDate(tournament.startTime) || new Date(), 'MMM d, h:mm a')}</span>
        </div>
      </div>
      
      <div className="flex justify-between items-start mb-4">
        <div className="space-y-1">
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase flex items-center gap-1 w-fit ${
            tournament.isActive !== false ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'
          }`}>
            {tournament.isActive !== false ? <Globe className="w-2.5 h-2.5" /> : <Shield className="w-2.5 h-2.5" />}
            {tournament.isActive !== false ? 'Active' : 'Disabled'}
          </span>
          <p className="text-xs text-zinc-500 uppercase font-bold tracking-widest">
            {registrations.length} / {tournament.maxPlayers} Joined
          </p>
        </div>
        <div className="text-right">
          <div className="text-orange-500 font-mono font-bold text-sm">{formatCurrency(tournament.entryFee)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Room ID</label>
          <input 
            type="text" 
            value={rid}
            onChange={(e) => setRid(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Room Password</label>
          <input 
            type="text" 
            value={rpass}
            onChange={(e) => setRpass(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Room Expiry Time</label>
          <input 
            type="text" 
            value={rexpiry}
            onChange={(e) => setRexpiry(e.target.value)}
            placeholder="e.g., 2:30 PM"
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => onUpdate(tournament.id, rid, rpass, rexpiry)} className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white py-2 rounded-xl text-xs font-bold uppercase transition-all border border-zinc-700">Save Details</button>
        <button onClick={handleSendRoomSMS} className="flex-1 bg-orange-600 hover:bg-orange-700 text-white py-2 rounded-xl text-xs font-bold uppercase transition-all shadow-lg shadow-orange-600/20 flex items-center justify-center gap-2">
          <Smartphone className="w-3 h-3" /> Send SMS
        </button>
        <div className="flex-1 relative">
          <input 
            type="file" 
            accept="image/*" 
            onChange={handleScreenshotProcess} 
            className="hidden" 
            id={`screenshot-upload-${tournament.id}`}
            disabled={processingScreenshot}
          />
          <button 
            onClick={() => document.getElementById(`screenshot-upload-${tournament.id}`)?.click()}
            disabled={processingScreenshot}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-900 text-white py-2 rounded-xl text-xs font-bold uppercase transition-all shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2"
          >
            {processingScreenshot ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" /> Processing...
              </>
            ) : (
              <>
                <Camera className="w-3 h-3" /> Scan Screenshot
              </>
            )}
          </button>
        </div>
        <button 
          onClick={toggleActive} 
          disabled={isUpdatingActive}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all border",
            tournament.isActive !== false ? "text-red-500 border-red-500/20 bg-red-500/5" : "text-emerald-500 border-emerald-500/20 bg-emerald-500/5"
          )}
        >
          {isUpdatingActive ? '...' : (tournament.isActive !== false ? 'Disable' : 'Enable')}
        </button>
        <button 
          onClick={() => requestConfirm(
            "Delete Tournament?", 
            `Are you sure you want to delete "${tournament.title}"? All registered players will be automatically refunded.`, 
            () => onDelete(tournament.id), 
            true
          )} 
          className="bg-red-900/20 hover:bg-red-900/40 text-red-400 px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all border border-red-500/20"
        >
          Delete
        </button>
        {tournament.status !== 'completed' && (
          <button onClick={handleCompleteTournament} className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all border border-emerald-500/20">Complete</button>
        )}
      </div>

      <div className="mt-6 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Registrations ({registrations.length})</h4>
          {registrations.length > 0 && (
            <div className="flex items-center gap-3">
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
        </div>
        {registrations.length === 0 ? (
          <div className="text-[10px] text-zinc-600 uppercase font-bold p-4 bg-zinc-950/50 rounded-2xl border border-zinc-800/50 text-center">No players registered yet.</div>
        ) : (
          registrations.map(reg => (
            <RegistrationRow
              key={reg.id}
              reg={reg}
              isSelected={selectedRegIds.has(reg.id)}
              onSelect={handleSelectReg}
              onUpdateKills={handleUpdateKills}
              onUpdateWinnerStatus={handleUpdateWinnerStatus}
              onDelete={handleDeleteRegistration}
              onUpdateWinnings={handleUpdateWinnings}
              onDistributePrize={handleDistributePrize}
              showError={showError}
              formatCurrency={formatCurrency}
              requestConfirm={requestConfirm}
            />
          ))
        )}
      </div>
    </div>
  );
};
