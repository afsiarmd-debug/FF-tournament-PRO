import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Gamepad2, User, Share2, Trophy } from 'lucide-react';
import { motion } from 'motion/react';

const BottomNav = () => {
  const location = useLocation();
  const path = location.pathname;

  const navItems = [
    {
      name: 'Home',
      icon: Home,
      path: '/',
      active: path === '/'
    },
    {
      name: 'Room',
      icon: Gamepad2,
      path: '/my-matches',
      active: path === '/my-matches'
    },
    {
      name: 'Results',
      icon: Trophy,
      path: '/results',
      active: path === '/results'
    },
    {
      name: 'Share',
      icon: Share2,
      path: '/share',
      active: path === '/share'
    },
    {
      name: 'Account',
      icon: User,
      path: '/profile',
      active: path === '/profile'
    }
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[100] bg-zinc-950/80 backdrop-blur-xl border-t border-zinc-900 pb-safe pt-2 md:hidden">
      <div className="flex justify-around items-center max-w-md mx-auto px-2">
        {navItems.map((item) => (
          <Link 
            key={item.name} 
            to={item.path}
            className="relative flex flex-col items-center justify-center p-2 w-full group"
          >
            {item.active && (
              <motion.div
                layoutId="nav-pill"
                className="absolute inset-0 bg-orange-600/10 rounded-xl sm:rounded-2xl -z-10"
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              />
            )}
            
            <div className={`relative p-1 rounded-lg sm:p-1.5 sm:rounded-xl transition-all duration-300 ${
              item.active ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20' : 'text-zinc-500 group-hover:text-zinc-300'
            }`}>
              <item.icon className={`w-4 h-4 sm:w-5 sm:h-5 ${item.active ? 'stroke-[2.5px]' : 'stroke-2'}`} />
            </div>
            
            <span className={`text-[10px] font-bold uppercase tracking-wide mt-1 transition-colors duration-300 ${
              item.active ? 'text-orange-500' : 'text-zinc-600 group-hover:text-zinc-400'
            }`}>
              {item.name}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default BottomNav;
