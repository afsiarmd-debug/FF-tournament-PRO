import React from 'react';
import { motion } from 'motion/react';

interface Category {
  id: string;
  title: string;
  image: string;
  matchCount: number;
}

interface TournamentCategorySelectorProps {
  categories: Category[];
  onSelect: (id: string) => void;
}

const TournamentCategorySelector: React.FC<TournamentCategorySelectorProps> = ({ categories, onSelect }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {categories.map((category) => (
        <motion.div
          key={category.id}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden cursor-pointer shadow-lg hover:shadow-orange-500/10 transition-all border-b-4 border-b-zinc-700 hover:border-b-orange-600"
          onClick={() => onSelect(category.id)}
        >
          <img src={category.image} alt={category.title} className="w-full h-48 object-cover" />
          <div className="p-5">
            <h3 className="text-xl font-black text-white uppercase italic">{category.title}</h3>
            <p className="text-zinc-500 font-medium">{category.matchCount} matches found</p>
          </div>
        </motion.div>
      ))}
    </div>
  );
};

export default TournamentCategorySelector;
