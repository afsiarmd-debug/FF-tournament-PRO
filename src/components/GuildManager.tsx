import React, { useState, useEffect } from 'react';
import { collection, addDoc, query, onSnapshot, updateDoc, doc, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { UserProfile, Guild } from '../types';
import { Users, Plus, Loader2 } from 'lucide-react';

interface Props {
  profile: UserProfile;
}

export const GuildManager: React.FC<Props> = ({ profile }) => {
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [loading, setLoading] = useState(true);
  const [newGuildName, setNewGuildName] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'guilds'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setGuilds(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Guild)));
      setLoading(false);
    }, (error) => {
      console.error("Guild snapshot error:", error);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const joinGuild = async (guildId: string) => {
    try {
      await updateDoc(doc(db, 'users', profile.uid), { guildId });
    } catch (error) {
      console.error("Error joining guild:", error);
    }
  };

  const createGuild = async () => {
    if (!newGuildName) return;
    setCreating(true);
    try {
      const docRef = await addDoc(collection(db, 'guilds'), {
        name: newGuildName,
        leaderId: profile.uid,
        description: 'New Guild',
        createdAt: new Date().toISOString()
      });
      await updateDoc(doc(db, 'users', profile.uid), { guildId: docRef.id });
      setNewGuildName('');
    } catch (error) {
      console.error("Error creating guild:", error);
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <div className="p-4 text-zinc-500">Loading guilds...</div>;

  return (
    <div className="space-y-4">
      <h3 className="text-xl font-bold text-white uppercase italic">Guilds</h3>
      {!profile.guildId && (
        <div className="flex gap-2">
          <input 
            value={newGuildName} onChange={e => setNewGuildName(e.target.value)}
            placeholder="New Guild Name"
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-white"
          />
          <button onClick={createGuild} disabled={creating} className="bg-orange-600 p-2 rounded-lg text-white">
            {creating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
          </button>
        </div>
      )}
      
      <div className="space-y-2">
        {guilds.map(guild => (
          <div key={guild.id} className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-zinc-800 p-2 rounded-lg"><Users className="w-5 h-5 text-zinc-400" /></div>
              <span className="font-bold text-white">{guild.name}</span>
            </div>
            {profile.guildId !== guild.id && (
              <button 
                onClick={() => joinGuild(guild.id)}
                className="bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold px-3 py-1 rounded-lg"
              >
                Join
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
