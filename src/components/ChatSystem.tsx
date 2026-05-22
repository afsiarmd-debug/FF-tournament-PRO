import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, addDoc, query, onSnapshot, orderBy, where } from 'firebase/firestore';
import { ChatMessage } from '../types';

interface ChatSystemProps {
  guildId: string;
}

const ChatSystem: React.FC<ChatSystemProps> = ({ guildId }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const q = query(
      collection(db, 'chatMessages'),
      where('guildId', '==', guildId),
      orderBy('createdAt', 'asc')
    );
    return onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ChatMessage)));
    }, (error) => {
      console.error("Chat snapshot error:", error);
    });
  }, [guildId]);

  const sendMessage = async () => {
    if (!message || !auth.currentUser) return;
    try {
      await addDoc(collection(db, 'chatMessages'), {
        guildId,
        userId: auth.currentUser.uid,
        userName: auth.currentUser.displayName || 'Player',
        message,
        createdAt: new Date().toISOString()
      });
      setMessage('');
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  return (
    <div className="flex flex-col h-64 bg-zinc-900 p-4 rounded-lg">
      <div className="flex-1 overflow-y-auto space-y-2 mb-2">
        {messages.map(m => (
          <p key={m.id} className="text-sm">
            <span className="font-bold text-orange-500">{m.userName}: </span>
            {m.message}
          </p>
        ))}
      </div>
      <input 
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
        placeholder="Type a message..."
        className="p-2 bg-zinc-800 text-white rounded"
      />
    </div>
  );
};

export default ChatSystem;
