import { useState } from 'react';
import { ChevronDownIcon } from '@heroicons/react/24/outline';

interface CollapseProps {
  title: string;
  children: React.ReactNode;
}

export default function Collapse({ title, children }: CollapseProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-lg overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-800 transition-colors"
      >
        <span className="font-medium text-gray-100">{title}</span>
        <ChevronDownIcon
          className={`h-5 w-5 text-gray-400 transition-transform duration-300 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>
      {isOpen && (
        <div className="px-4 py-3 bg-gray-800 border-t border-gray-700 text-gray-300 overflow-hidden transition-all duration-300 ease-in-out max-h-96">
          {children}
        </div>
      )}
    </div>
  );
}