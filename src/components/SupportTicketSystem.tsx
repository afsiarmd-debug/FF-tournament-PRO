import React, { useState, useEffect } from 'react';
import { collection, addDoc, query, where, onSnapshot, orderBy, Timestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { UserProfile, SupportTicket } from '../types';
import { MessageSquare, Plus, Loader2, Send } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Props {
  profile: UserProfile;
}

export const SupportTicketSystem: React.FC<Props> = ({ profile }) => {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<'deposit' | 'registration' | 'tournament' | 'other'>('other');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, 'supportTickets'),
      where('userId', '==', profile.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setTickets(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SupportTicket)));
      setLoading(false);
    }, (error) => {
      console.error("Tickets snapshot error:", error);
      setLoading(false);
    });

    return unsubscribe;
  }, [profile.uid]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || !description) return;
    setSubmitting(true);

    try {
      await addDoc(collection(db, 'supportTickets'), {
        userId: profile.uid,
        userDisplayName: profile.displayName,
        category,
        subject,
        description,
        status: 'open',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      setSubject('');
      setDescription('');
      setIsOpen(false);
    } catch (error) {
      console.error("Error creating ticket:", error);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-4 text-center text-zinc-500">Loading tickets...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-white uppercase italic tracking-tight">Support Tickets</h3>
        <button 
          onClick={() => setIsOpen(true)}
          className="bg-orange-600 hover:bg-orange-700 text-white p-2 rounded-lg transition-all"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      <div className="space-y-2">
        {tickets.map(ticket => (
          <div key={ticket.id} className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl">
            <div className="flex justify-between items-start mb-2">
              <h4 className="font-bold text-white">{ticket.subject}</h4>
              <span className={`px-2 py-1 rounded text-xs font-bold ${
                ticket.status === 'open' ? 'bg-orange-900/50 text-orange-500' :
                ticket.status === 'resolved' ? 'bg-green-900/50 text-green-500' : 'bg-zinc-800 text-zinc-400'
              }`}>
                {ticket.status.toUpperCase()}
              </span>
            </div>
            <p className="text-sm text-zinc-400 mb-2">{ticket.description}</p>
            {ticket.adminResponse && (
              <div className="bg-zinc-800 p-2 rounded text-xs text-zinc-300">
                <strong>Admin:</strong> {ticket.adminResponse}
              </div>
            )}
          </div>
        ))}
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
          >
            <motion.form 
              initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              onSubmit={handleSubmit}
              className="bg-zinc-900 border border-zinc-800 p-6 rounded-3xl w-full max-w-md space-y-4"
            >
              <h3 className="text-2xl font-black text-white italic uppercase">New Ticket</h3>
              <input 
                value={subject} onChange={e => setSubject(e.target.value)}
                placeholder="Subject"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-white"
                required
              />
              <select 
                value={category} onChange={e => setCategory(e.target.value as any)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-white"
              >
                <option value="deposit">Deposit</option>
                <option value="registration">Registration</option>
                <option value="tournament">Tournament</option>
                <option value="other">Other</option>
              </select>
              <textarea 
                value={description} onChange={e => setDescription(e.target.value)}
                placeholder="Describe your issue..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-white h-32"
                required
              />
              <div className="flex gap-2">
                <button type="button" onClick={() => setIsOpen(false)} className="flex-1 py-3 text-zinc-400 font-bold hover:text-white">Cancel</button>
                <button type="submit" disabled={submitting} className="flex-1 bg-orange-600 hover:bg-orange-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2">
                  {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                  Submit
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
