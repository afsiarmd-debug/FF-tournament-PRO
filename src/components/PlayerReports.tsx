import React, { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, updateDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { PlayerReport } from '../types';
import { AlertCircle, Check, Clock } from 'lucide-react';

const PlayerReports = () => {
  const [reports, setReports] = useState<PlayerReport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'playerReports'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PlayerReport)));
      setLoading(false);
    }, (error) => {
      console.error("PlayerReports snapshot error:", error);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleResolve = async (id: string) => {
    try {
      await updateDoc(doc(db, 'playerReports', id), { status: 'resolved' });
    } catch (error) {
      console.error("Failed to resolve report", error);
    }
  };

  if (loading) return <div className="text-zinc-500 font-bold uppercase tracking-widest text-sm text-center py-12">Loading Reports...</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-black text-white uppercase italic tracking-tight">Player Reports</h2>
      {reports.length === 0 ? (
        <div className="text-zinc-500 text-center py-12">No reports found.</div>
      ) : (
        <div className="grid gap-4">
          {reports.map(report => (
            <div key={report.id} className={`bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3 ${report.status === 'resolved' ? 'opacity-60' : ''}`}>
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-white font-bold">{report.userDisplayName}</h3>
                  <p className="text-[10px] text-zinc-500 font-mono">ID: {report.freeFireId}</p>
                </div>
                {report.status === 'pending' ? (
                  <button 
                    onClick={() => handleResolve(report.id)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase flex items-center gap-1.5"
                  >
                    <Check className="w-3 h-3" /> Resolve
                  </button>
                ) : (
                  <span className="text-emerald-500 text-[10px] font-bold uppercase flex items-center gap-1">
                    <Check className="w-3 h-3" /> Resolved
                  </span>
                )}
              </div>
              <p className="text-sm text-zinc-300 bg-zinc-950 p-3 rounded-xl border border-zinc-800">{report.reportDetails}</p>
              <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-bold uppercase">
                <Clock className="w-3 h-3" />
                {new Date(report.createdAt).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PlayerReports;
