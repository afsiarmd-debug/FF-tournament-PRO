import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Trophy, 
  Calendar, 
  Users, 
  ChevronRight, 
  Map as MapIcon, 
  Gamepad2,
  Clock
} from 'lucide-react';
import { Tournament } from '../types';
import { format } from 'date-fns';

interface TournamentCardProps {
  tournament: Tournament;
  formatCurrency: (amount: number) => string;
  onClick?: () => void;
}

const TournamentCard = ({ tournament, formatCurrency, onClick }: TournamentCardProps) => {
  const isFull = tournament.registeredCount >= tournament.maxPlayers;
  const [imageLoaded, setImageLoaded] = useState(false);
  const [timeLeft, setTimeLeft] = useState('');
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const calculateTimeLeft = () => {
      if (tournament.status === 'completed') {
        setIsExpired(true);
        return;
      }

      const difference = new Date(tournament.startTime).getTime() - new Date().getTime();
      
      if (difference <= 0) {
        setIsExpired(true);
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((difference / 1000 / 60) % 60);
      const seconds = Math.floor((difference / 1000) % 60);

      if (days > 0) {
        setTimeLeft(`${days}d ${hours}h ${minutes}m`);
      } else if (hours > 0) {
        setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      } else {
        setTimeLeft(`${minutes}m ${seconds}s`);
      }
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [tournament.startTime, tournament.status]);

  // Removed isExpired return null check to show card even if expired

  const CardContent = () => (
    <>
      <div className="aspect-[16/9] relative overflow-hidden">
        <div className={`absolute inset-0 bg-zinc-800 animate-pulse ${imageLoaded ? 'hidden' : 'block'}`} />
        <img 
          src={`https://picsum.photos/seed/${tournament.id}/800/450`} 
          alt={tournament.title}
          onLoad={() => setImageLoaded(true)}
          className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/20 to-transparent" />
        
        <div className="absolute top-4 left-4 flex gap-2">
          <span className="px-3 py-1 bg-orange-600 text-white text-[10px] font-black uppercase tracking-widest rounded-full shadow-lg">
            {tournament.mode}
          </span>
          <span className="px-3 py-1 bg-zinc-900/80 backdrop-blur-md text-zinc-300 text-[10px] font-black uppercase tracking-widest rounded-full border border-zinc-700">
            {tournament.teamSize}
          </span>
          <span className="px-3 py-1 bg-zinc-900/80 backdrop-blur-md text-zinc-300 text-[10px] font-black uppercase tracking-widest rounded-full border border-zinc-700">
            {tournament.map}
          </span>
          {tournament.perKill && tournament.perKill > 0 && (
            <span className="px-3 py-1 bg-red-600/80 backdrop-blur-md text-white text-[10px] font-black uppercase tracking-widest rounded-full shadow-lg">
              Per Kill: {tournament.perKill}
            </span>
          )}
        </div>

        <div className="absolute bottom-4 left-4 right-4">
          <h3 className="text-xl font-black text-white uppercase italic tracking-tight group-hover:text-orange-500 transition-colors">
            {tournament.title}
          </h3>
        </div>
      </div>

      <div className="p-6 space-y-6">
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-1">
            <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest block">Prize Pool</span>
            <span className="text-lg text-white font-black tracking-tight">{formatCurrency(tournament.prizePool)}</span>
          </div>
          <div className="space-y-1 text-center">
            <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest block">Time</span>
            <span className="text-lg text-white font-black tracking-tight">{format(new Date(tournament.startTime), 'h:mm a')}</span>
          </div>
          <div className="space-y-1 text-right">
            <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest block">Entry Fee</span>
            <span className="text-lg text-orange-500 font-black tracking-tight">{formatCurrency(tournament.entryFee)}</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
            <span className="text-zinc-500">Registration</span>
            <span className={isFull ? "text-red-500" : "text-emerald-500"}>
              {tournament.registeredCount} / {tournament.maxPlayers} Slots
            </span>
          </div>
          <div className="w-full h-1.5 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
            <motion.div 
              initial={{ width: 0 }}
              whileInView={{ width: `${(tournament.registeredCount / tournament.maxPlayers) * 100}%` }}
              className={`h-full ${isFull ? 'bg-red-600' : 'bg-orange-600 shadow-[0_0_10px_rgba(234,88,12,0.5)]'}`}
            />
          </div>
        </div>

        {onClick ? (
          <button 
            onClick={onClick}
            className="w-full flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-white py-4 rounded-2xl font-black uppercase tracking-widest transition-all group/btn shadow-lg active:scale-95"
          >
            VIEW RESULTS
            <ChevronRight className="w-5 h-5 transition-transform group-hover/btn:translate-x-1" />
          </button>
        ) : (
          <Link 
            to={`/tournament/${tournament.id}`}
            className="w-full flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-700 text-white py-4 rounded-2xl font-black uppercase tracking-widest transition-all group/btn shadow-lg shadow-orange-600/20 active:scale-95"
          >
            JOIN NOW
            <ChevronRight className="w-5 h-5 transition-transform group-hover/btn:translate-x-1" />
          </Link>
        )}

        {!isExpired && timeLeft && (
          <div className="flex items-center justify-center gap-2 text-zinc-500 text-[10px] font-bold uppercase tracking-widest pt-2">
            <Clock className="w-3 h-3 text-orange-500" />
            <span>Starts in: <span className="text-white">{timeLeft}</span></span>
          </div>
        )}
        {isExpired && (
          <div className="flex items-center justify-center gap-2 text-zinc-500 text-[10px] font-bold uppercase tracking-widest pt-2">
             <span className="text-red-500">Completed</span>
          </div>
        )}
      </div>
    </>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      whileHover={{ y: -8, scale: 1.01 }}
      viewport={{ once: true }}
      className="group relative bg-zinc-900 border border-zinc-800 rounded-[2rem] overflow-hidden hover:border-orange-600/50 transition-all duration-300"
    >
      <CardContent />
    </motion.div>
  );
};

export default TournamentCard;
