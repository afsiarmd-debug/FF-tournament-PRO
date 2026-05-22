import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { 
  Trophy, 
  Calendar, 
  Users, 
  ChevronRight, 
  Map as MapIcon, 
  Gamepad2,
  Clock,
  Shield
} from 'lucide-react';
import { Tournament, AppSettings } from '../types';
import { format } from 'date-fns';
import { safeDate } from '../lib/sharedUtils';

interface TournamentCardProps {
  tournament: Tournament;
  formatCurrency: (amount: number) => string;
  onClick?: () => void;
  isRegistered?: boolean;
  settings?: AppSettings | null;
}

const TournamentCard = ({ tournament, formatCurrency, onClick, isRegistered, settings }: TournamentCardProps) => {
  const isFull = tournament.registeredCount >= tournament.maxPlayers;
  const [imageLoaded, setImageLoaded] = useState(false);
  const [timeLeft, setTimeLeft] = useState('');
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const calculateTimeLeft = () => {
      // Only mark as expired if status is 'completed'
      if (tournament.status === 'completed') {
        setIsExpired(true);
        setTimeLeft('Complete');
        return;
      }

      if (tournament.status === 'ongoing') {
        setIsExpired(false);
        setTimeLeft('Started');
        return;
      }

      const difference = safeDate(tournament.startTime).getTime() - new Date().getTime();
      
      if (difference <= 0) {
        setIsExpired(true);
        setTimeLeft('Complete');
        return;
      }

      setIsExpired(false);

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((difference / 1000 / 60) % 60);
      const seconds = Math.floor((difference / 1000) % 60);

      if (days > 0) {
        setTimeLeft(`${days}d ${hours}h ${minutes}m ${seconds}s`);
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

  const isDisabled = tournament.isActive === false;

  const CardContent = () => (
    <>
        <Link 
          to={isDisabled ? '#' : `/tournament/${tournament.id}`}
          className={`aspect-[16/9] relative overflow-hidden group block ${isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <div className={`absolute inset-0 bg-zinc-800 animate-pulse ${imageLoaded ? 'hidden' : 'block'}`} />
          <img 
            src={tournament.thumbnailUrl || `https://picsum.photos/seed/${tournament.id}/800/450`} 
            alt={tournament.title}
            onLoad={() => setImageLoaded(true)}
            className={`w-full h-full object-cover transition-transform duration-700 ${!isDisabled && 'group-hover:scale-110'} ${imageLoaded ? 'opacity-100' : 'opacity-0'} ${isDisabled ? 'grayscale' : ''}`}
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/20 to-transparent" />
          
          {/* FF Logo Overlay */}
          <div className="absolute top-2 right-2 sm:top-4 sm:right-4 w-10 h-10 sm:w-14 sm:h-14 opacity-40 group-hover:opacity-100 transition-opacity">
            <img src={settings?.categoryIconUrl || settings?.logoUrl || "https://i.ibb.co/VmqS3X3/ff-icon.png"} alt="" className="w-full h-full object-contain drop-shadow-[0_0_10px_rgba(234,88,12,0.8)]" />
          </div>
          
          {isDisabled && (
            <div className="absolute inset-0 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-6 text-center">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-red-600 rounded-full">
                  <Shield className="w-3 h-3 text-white" />
                  <span className="text-[10px] font-black text-white uppercase tracking-widest">Maintenance</span>
                </div>
                <p className="text-white font-black uppercase italic tracking-tight text-lg">Work in Progress</p>
                <p className="text-zinc-400 text-[10px] font-bold uppercase tracking-widest">এখন কাজ চলতেছে</p>
              </div>
            </div>
          )}

          <div className="absolute top-2 left-2 sm:top-4 sm:left-4 flex flex-wrap gap-1 sm:gap-2">
            <span className="px-2 py-0.5 sm:px-3 sm:py-1 bg-orange-600 text-white text-[8px] sm:text-[10px] font-black uppercase tracking-widest rounded-full shadow-lg">
              {tournament.mode}
            </span>
            <span className="px-2 py-0.5 sm:px-3 sm:py-1 bg-zinc-900/80 backdrop-blur-md text-zinc-300 text-[8px] sm:text-[10px] font-black uppercase tracking-widest rounded-full border border-zinc-700">
              {tournament.teamSize}
            </span>
            <span className="px-2 py-0.5 sm:px-3 sm:py-1 bg-zinc-900/80 backdrop-blur-md text-zinc-300 text-[8px] sm:text-[10px] font-black uppercase tracking-widest rounded-full border border-zinc-700">
              {tournament.map}
            </span>
          </div>

          <div className="absolute bottom-2 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 group-hover:translate-x-1 sm:group-hover:translate-x-2 transition-transform duration-300">
            <h3 className="text-base sm:text-xl font-black text-white uppercase italic tracking-tight group-hover:text-orange-500 transition-colors line-clamp-1">
              {tournament.title}
            </h3>
          </div>
        </Link>

      <div className="p-3 sm:p-5 space-y-4 sm:space-y-6">
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          <div className="space-y-0.5 sm:space-y-1">
            <span className="text-[8px] sm:text-[10px] text-zinc-500 font-bold uppercase tracking-widest block">Prize Pool</span>
            <span className="text-sm sm:text-lg text-white font-black tracking-tight">{formatCurrency(tournament.prizePool)}</span>
          </div>
          <div className="space-y-0.5 sm:space-y-1 text-center">
            <span className="text-[8px] sm:text-[10px] text-zinc-500 font-bold uppercase tracking-widest block">Time</span>
            <span className="text-sm sm:text-lg text-white font-black tracking-tight">{format(safeDate(tournament.startTime), 'h:mm a')}</span>
          </div>
          <div className="space-y-0.5 sm:space-y-1 text-right">
            <span className="text-[8px] sm:text-[10px] text-zinc-500 font-bold uppercase tracking-widest block">Entry Fee</span>
            <span className="text-sm sm:text-lg text-orange-500 font-black tracking-tight">{formatCurrency(tournament.entryFee)}</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
            <span className="text-zinc-500">Registration</span>
            <span className={isFull ? "text-red-500" : "text-emerald-500"}>
              {(tournament.registeredCount || 0)} / {(tournament.maxPlayers || 1)} Slots
            </span>
          </div>
          <div className="w-full h-1.5 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
            <motion.div 
              initial={{ width: 0 }}
              whileInView={{ width: `${(((tournament.registeredCount || 0) / (tournament.maxPlayers || 1)) * 100)}%` }}
              className={`h-full ${isFull ? 'bg-red-600' : 'bg-orange-600 shadow-[0_0_10px_rgba(234,88,12,0.5)]'}`}
            />
          </div>
        </div>

        {onClick ? (
          <button 
            onClick={onClick}
            className="w-full flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-white py-2.5 sm:py-4 rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-black uppercase tracking-widest transition-all group/btn shadow-lg active:scale-95"
          >
            VIEW RESULTS
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 transition-transform group-hover/btn:translate-x-1" />
          </button>
        ) : (
          <Link 
            to={isRegistered || isDisabled || isExpired || timeLeft === 'Complete' ? '#' : `/tournament/${tournament.id}`}
            className={`w-full flex items-center justify-center gap-2 py-2.5 sm:py-4 rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-black uppercase tracking-widest transition-all group/btn shadow-lg active:scale-95 ${
              isRegistered || isDisabled || isExpired || timeLeft === 'Complete'
                ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                : 'bg-orange-600 hover:bg-orange-700 text-white shadow-orange-600/20'
            }`}
          >
            {isDisabled 
              ? 'DISABLED' 
              : (isRegistered 
                ? 'JOINED' 
                : (isExpired || timeLeft === 'Complete' 
                  ? 'COMPLETE' 
                  : (timeLeft === 'Started' 
                    ? 'LIVE' 
                    : 'APPLY NOW')))}
            {!isRegistered && !isDisabled && !isExpired && timeLeft !== 'Complete' && <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 transition-transform group-hover/btn:translate-x-1" />}
          </Link>
        )}

        {tournament.status === 'completed' ? (
          <div className="flex items-center justify-center gap-2 text-zinc-500 text-[10px] font-bold uppercase tracking-widest pt-2">
            <Clock className="w-3 h-3 text-red-500" />
            <span className="text-red-500 font-black">Complete</span>
          </div>
        ) : timeLeft === 'Started' ? (
          <div className="flex items-center justify-center gap-2 text-zinc-500 text-[10px] font-bold uppercase tracking-widest pt-2">
            <Clock className="w-3 h-3 text-emerald-500 animate-pulse" />
            <span className="text-emerald-500 font-black animate-pulse">Started / Live</span>
          </div>
        ) : timeLeft ? (
          <div className="flex items-center justify-center gap-2 text-zinc-500 text-[10px] sm:text-xs font-bold uppercase tracking-widest pt-2">
            <Clock className="w-3.5 h-3.5 text-orange-500 animate-pulse" />
            <span>Starts in / শুরু হতে বাকি: <span className="text-orange-500 font-mono font-black ml-1 bg-orange-500/10 px-2 py-0.5 rounded-md border border-orange-500/20">{timeLeft}</span></span>
          </div>
        ) : null}
      </div>
    </>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      whileHover={{ y: -8, scale: 1.01 }}
      viewport={{ once: true }}
      className="group relative bg-zinc-900 border border-zinc-800 rounded-2xl sm:rounded-[2rem] overflow-hidden hover:border-orange-600/50 transition-all duration-300"
    >
      <CardContent />
    </motion.div>
  );
};

export default TournamentCard;
