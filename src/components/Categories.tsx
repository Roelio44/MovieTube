import React, { useState } from 'react';
import { Folder, Plus, Trash, HelpCircle } from 'lucide-react';
import { Category } from '../types';

interface CategoriesProps {
  categories: Category[];
  onAddCategory: (name: string) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
}

export const Categories: React.FC<CategoriesProps> = ({
  categories,
  onAddCategory,
  onDeleteCategory,
}) => {
  const [newCatName, setNewCatName] = useState('');

  const handleAdd = async () => {
    if (!newCatName.trim()) return;
    await onAddCategory(newCatName.trim());
    setNewCatName('');
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Add Box */}
      <div className="md:col-span-1">
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-neutral-200">
            <Plus className="w-4 h-4 text-red-500" />
            <span>Create New Category</span>
          </div>

          <div className="space-y-1.5 text-xs">
            <label className="text-neutral-400 font-semibold">Category Name</label>
            <input
              type="text"
              placeholder="e.g. Action"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
              className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600"
            />
          </div>

          <button
            onClick={handleAdd}
            className="w-full h-11 bg-red-600 hover:bg-red-500 text-white font-semibold rounded-xl text-xs transition cursor-pointer"
          >
            Create Category
          </button>
        </div>
      </div>

      {/* List Box */}
      <div className="md:col-span-2">
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6">
          <div className="flex items-center gap-3 border-b border-neutral-800 pb-3 mb-4">
            <Folder className="w-5 h-5 text-red-500" />
            <h3 className="text-base font-bold text-white">All Active Categories</h3>
          </div>

          <div className="space-y-2">
            {categories.length === 0 ? (
              <div className="text-center py-16 text-neutral-500">
                <HelpCircle className="w-12 h-12 mx-auto mb-3 opacity-30 text-neutral-500" />
                <p className="text-sm">No classifications formulated yet</p>
              </div>
            ) : (
              categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between p-3.5 bg-neutral-950/70 border border-neutral-800/80 rounded-xl transition hover:border-neutral-700"
                >
                  <span className="font-semibold text-sm text-neutral-200">{c.name}</span>
                  <button
                    onClick={() => onDeleteCategory(c.id!)}
                    className="w-8 h-8 rounded-lg bg-red-650/15 text-red-500 hover:bg-red-650/25 flex items-center justify-center transition border border-red-500/10 cursor-pointer"
                  >
                    <Trash className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
