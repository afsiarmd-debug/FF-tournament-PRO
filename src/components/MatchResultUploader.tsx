import React, { useState } from 'react';
import { db, auth } from '../firebase';
import { addDoc, collection } from 'firebase/firestore';
import { Tournament } from '../types';

interface MatchResultUploaderProps {
  tournament: Tournament;
}

const MatchResultUploader: React.FC<MatchResultUploaderProps> = ({ tournament }) => {
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  const handleSubmit = async () => {
    if (!screenshotUrl || !auth.currentUser) return;
    setUploading(true);
    try {
      await addDoc(collection(db, 'matchResults'), {
        tournamentId: tournament.id,
        userId: auth.currentUser.uid,
        screenshotUrl,
        status: 'pending',
        createdAt: new Date().toISOString()
      });
      setScreenshotUrl('');
      alert("Result submitted for AI verification!");
    } catch (error) {
      console.error("Error submitting result:", error);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-4 bg-zinc-900 rounded-lg space-y-4">
      <h3 className="text-white font-bold">Submit Match Result</h3>
      <input 
        type="text" 
        placeholder="Screenshot URL (e.g. from Imgur)"
        value={screenshotUrl}
        onChange={(e) => setScreenshotUrl(e.target.value)}
        className="w-full p-2 bg-zinc-800 text-white rounded"
      />
      <button 
        onClick={handleSubmit}
        disabled={uploading}
        className="bg-orange-600 text-white px-4 py-2 rounded font-bold"
      >
        {uploading ? 'Submitting...' : 'Submit to AI'}
      </button>
    </div>
  );
};

export default MatchResultUploader;
