
import React, { useState, useMemo } from 'react';
import { Tournament, Registration } from '../types';
import { RegistrationRow } from './TournamentManagementCard';
import { updateDoc, runTransaction, doc, increment, collection } from 'firebase/firestore';
import { db } from '../firebase';
import { cn } from '../lib/utils';
import { Trophy, ChevronRight, Zap, Target, DollarSign, Users } from 'lucide-react';

interface Props {
  tournaments: Tournament[];
  registrations: Registration[];
  formatCurrency: (amount: number) => string;
  showSuccess: (msg: string) => void;
  showError: (msg: string) => void;
  requestConfirm: (title: string, message: string, onConfirm: () => void, isDestructive?: boolean) => void;
}

export const TournamentResultsManager = ({ tournaments, registrations, formatCurrency, showSuccess, showError, requestConfirm }: Props) => {
  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(null);

  const handleUpdateKills = async (regId: string, kills: number) => {
    try {
      await updateDoc(doc(db, 'registrations', regId), { kills });
      showSuccess("Kills updated!");
    } catch (error) {
      console.error(error);
      showError("Failed to update kills");
    }
  };

  const handleUpdateWinnerStatus = async (regId: string, status: 'win' | 'loss') => {
    try {
      await updateDoc(doc(db, 'registrations', regId), { winnerStatus: status });
      showSuccess(`Player marked as ${status.toUpperCase()}!`);
    } catch (error) {
      console.error(error);
      showError("Failed to update status");
    }
  };

  const handleDeleteRegistration = async (reg: Registration) => {
    try {
      await runTransaction(db, async (transaction) => {
        const regDoc = await transaction.get(doc(db, 'registrations', reg.id));
        if (!regDoc.exists()) throw new Error("Registration not found");

        const tournamentDoc = await transaction.get(doc(db, 'tournaments', reg.tournamentId));
        const tournament = tournamentDoc.data() as Tournament;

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

        transaction.update(doc(db, 'tournaments', reg.tournamentId), {
          registeredCount: increment(-1)
        });
        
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

  const handleUpdateWinnings = async (regId: string, winnings: number) => {
    try {
      await updateDoc(doc(db, 'registrations', regId), { winnings });
      showSuccess("Winnings updated!");
    } catch (error) {
      console.error(error);
      showError("Failed to update winnings");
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
          tournamentId: reg.tournamentId,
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* Sidebar - Tournament List */}
      <div className="lg:col-span-1 space-y-4">
        <h2 className="text-sm font-black text-zinc-500 uppercase tracking-widest px-1">Active Matches</h2>
        <div className="space-y-2">
          {tournaments.map((t) => (
            <button 
              key={t.id}
              onClick={() => setSelectedTournament(t)}
              className={cn(
                "w-full p-4 rounded-2xl border transition-all text-left group",
                selectedTournament?.id === t.id 
                  ? "bg-zinc-800 border-purple-500 shadow-xl shadow-purple-900/10" 
                  : "bg-zinc-900 border-zinc-800 hover:border-zinc-700"
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <Trophy className={cn("w-4 h-4", selectedTournament?.id === t.id ? "text-purple-400" : "text-zinc-600")} />
                <ChevronRight className={cn("w-4 h-4 transition-transform", selectedTournament?.id === t.id ? "translate-x-1" : "")} />
              </div>
              <span className="font-bold text-white text-sm block truncate">{t.title}</span>
              <span className="text-[10px] text-zinc-500 font-mono mt-1 block">{t.mode} • {t.map}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Content - Results Manager */}
      <div className="lg:col-span-3">
        {selectedTournament ? (
          <div className="space-y-6">
            <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-6 opacity-10">
                <Trophy className="w-32 h-32" />
              </div>
              <h1 className="text-2xl font-black text-white italic tracking-tighter mb-1">{selectedTournament.title}</h1>
              <div className="flex items-center gap-6 text-zinc-500 text-xs font-bold uppercase tracking-widest mt-4">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-purple-500" />
                  {registrations.filter(r => r.tournamentId === selectedTournament.id).length} Players
                </div>
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-500" />
                  Prize Pool: {formatCurrency(selectedTournament.prizePool || 0)}
                </div>
              </div>
            </div>

            <div className="p-1">
              {registrations.filter(r => r.tournamentId === selectedTournament.id).length === 0 ? (
                <div className="text-center py-20 bg-zinc-900/50 border border-dashed border-zinc-800 rounded-3xl text-zinc-600 font-bold uppercase tracking-widest text-sm">
                  Waiting for players to join this match...
                </div>
              ) : (
                <div className="space-y-4">
                  {registrations.filter(r => r.tournamentId === selectedTournament.id).map(reg => (
                    <RegistrationRow
                      key={reg.id}
                      reg={reg}
                      isSelected={false}
                      onSelect={() => {}}
                      onUpdateKills={handleUpdateKills}
                      onUpdateWinnerStatus={handleUpdateWinnerStatus}
                      onDelete={handleDeleteRegistration}
                      onUpdateWinnings={handleUpdateWinnings}
                      onDistributePrize={handleDistributePrize}
                      showError={showError}
                      formatCurrency={formatCurrency}
                      requestConfirm={requestConfirm}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="h-full flex items-center justify-center border border-dashed border-zinc-800 rounded-3xl bg-zinc-900/50 text-zinc-600 font-bold uppercase tracking-widest">
            Select a match to manage results
          </div>
        )}
      </div>
    </div>
  );
};

