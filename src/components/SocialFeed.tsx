import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, addDoc, query, onSnapshot, orderBy } from 'firebase/firestore';
import { Post } from '../types';
import { Heart, Share2 } from 'lucide-react';

const SocialFeed: React.FC = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [content, setContent] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snapshot) => {
      setPosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post)));
    }, (error) => {
      console.error("Posts snapshot error:", error);
    });
  }, []);

  const handlePost = async () => {
    if (!content || !auth.currentUser) return;
    try {
      await addDoc(collection(db, 'posts'), {
        userId: auth.currentUser.uid,
        userName: auth.currentUser.displayName || 'Player',
        content,
        likes: [],
        createdAt: new Date().toISOString()
      });
      setContent('');
    } catch (error) {
      console.error("Error creating post:", error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-zinc-900 p-4 rounded-lg">
        <textarea 
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Share your epic winning moment!"
          className="w-full p-2 bg-zinc-800 text-white rounded mb-2"
        />
        <button onClick={handlePost} className="bg-orange-600 text-white px-4 py-2 rounded">Post</button>
      </div>
      {posts.map(post => (
        <div key={post.id} className="bg-zinc-900 p-4 rounded-lg">
          <p className="font-bold">{post.userName}</p>
          <p>{post.content}</p>
          <div className="flex gap-4 mt-2">
            <button><Heart className="w-5 h-5 text-red-500" /></button>
            <button><Share2 className="w-5 h-5 text-blue-500" /></button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default SocialFeed;
