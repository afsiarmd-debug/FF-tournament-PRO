import React, { useState, useEffect } from 'react';
import { 
  query, 
  collection, 
  where, 
  onSnapshot
} from 'firebase/firestore';
import { db } from '../firebase';
import { Registration } from '../types';

import { X } from 'lucide-react';

export const PlayerList = ({ 
  tournamentId, 
  onCancelRegistration 
}: { 
  tournamentId: string;
  onCancelRegistration?: (reg: Registration) => void;
}) => {
  const [players, setPlayers] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'registrations'), where('tournamentId', '==', tournamentId));
    const unsub = onSnapshot(q, (snap) => {
      setPlayers(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Registration)));
      setLoading(false);
    }, (error) => {
      console.error("PlayerList snapshot error:", error);
      setLoading(false);
    });
    return unsub;
  }, [tournamentId]);

  if (loading) return <div className="text-[10px] text-zinc-700 uppercase font-bold animate-pulse">Loading players...</div>;
  if (players.length === 0) return <div className="text-[10px] text-zinc-700 uppercase font-bold">No players registered.</div>;

  return (
    <div className="grid grid-cols-1 gap-2">
      {players.map((p, i) => (
        <div key={p.id} className="flex items-center justify-between bg-zinc-950/50 p-3 rounded-xl border border-zinc-800/50">
          <div className="flex items-center gap-3 overflow-hidden">
            <span className="text-[10px] font-black text-zinc-700 w-4 flex-shrink-0">{i + 1}.</span>
            <div className="truncate">
              <span className="text-xs font-bold text-zinc-300 block truncate">{p.userDisplayName}</span>
              <span className="text-[9px] text-zinc-600 font-mono uppercase truncate block">FF ID: {p.freeFireId} | IGN: {p.inGameName}</span>
            </div>
          </div>
          <div className="flex items-center gap-3 ml-2 flex-shrink-0">
            <div className="text-right flex flex-col items-end gap-1">
              <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded ${
                p.winnerStatus === 'win' ? 'bg-emerald-500/10 text-emerald-500' :
                p.winnerStatus === 'loss' ? 'bg-red-500/10 text-red-500' :
                'bg-zinc-800 text-zinc-600'
              }`}>
                {p.winnerStatus || 'Pending'}
              </span>
              {(p.kills !== undefined || p.winnings !== undefined) && (
                <div className="flex gap-2 text-[9px] font-bold">
                  <span className="text-zinc-500">K: <span className="text-white">{p.kills || 0}</span></span>
                  <span className="text-zinc-500">W: <span className="text-orange-500">{p.winnings || 0}</span></span>
                </div>
              )}
            </div>
            
            {onCancelRegistration && (
              <button
                onClick={() => onCancelRegistration(p)}
                className="p-2 bg-red-600/10 hover:bg-red-600 text-red-500 hover:text-white rounded-lg transition-all border border-red-500/20"
                title="Cancel Registration"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
