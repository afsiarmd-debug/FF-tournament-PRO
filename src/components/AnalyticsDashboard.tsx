import React, { useState, useEffect } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { UserProfile, PlayerPerformance } from '../types';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { BarChart3 } from 'lucide-react';

interface Props {
  profile: UserProfile;
}

export const AnalyticsDashboard: React.FC<Props> = ({ profile }) => {
  const [data, setData] = useState<PlayerPerformance | null>(null);

  useEffect(() => {
    // For now, let's mock the snapshot since we don't have a performance collection yet
    // In a real app, this would be a collection 'playerPerformance'
    setData({
      userId: profile.uid,
      matches: profile.matchesPlayed || 0,
      wins: profile.totalWon || 0,
      totalKills: 150, // Mock
      averageKillsPerMatch: 5.2, // Mock - would be calculated
      lastUpdated: new Date().toISOString()
    });
  }, [profile]);

  if (!data) return <div className="p-4 text-zinc-500">Loading analytics...</div>;

  const chartData = [
    { name: 'Matches', value: data.matches },
    { name: 'Wins', value: data.wins },
    { name: 'Avg Kills', value: data.averageKillsPerMatch * 10 }, // scale for visibility
  ];

  return (
    <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl space-y-6">
      <div className="flex items-center gap-2">
        <BarChart3 className="w-6 h-6 text-orange-500" />
        <h3 className="text-xl font-bold text-white uppercase italic">Performance</h3>
      </div>
      
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis dataKey="name" stroke="#666" />
            <YAxis stroke="#666" />
            <Tooltip contentStyle={{ backgroundColor: '#111', border: '1px solid #333' }} />
            <Bar dataKey="value" fill="#f97316" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
