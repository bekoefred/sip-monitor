import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { Activity, Plus, Server } from 'lucide-react';
import Dashboard from './components/Dashboard';
import AddTrunkModal from './components/AddTrunkModal';

// Connect to backend
const socket = io('http://localhost:3001');

function App() {
  const [trunks, setTrunks] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTrunk, setEditingTrunk] = useState(null);

  useEffect(() => {
    // Initial load
    socket.on('initial_state', (data) => {
      setTrunks(data);
    });

    // Live updates
    socket.on('status_update', (update) => {
      setTrunks(prev => prev.map(t =>
        t.id === update.trunkId ? { ...t, ...update } : t
      ));
    });

    socket.on('trunk_added', (newTrunk) => {
      setTrunks(prev => [...prev, newTrunk]);
    });

    socket.on('trunk_updated', (updatedTrunk) => {
      setTrunks(prev => prev.map(t => t.id === updatedTrunk.id ? updatedTrunk : t));
    });

    socket.on('trunk_deleted', (trunkId) => {
      setTrunks(prev => prev.filter(t => t.id !== trunkId));
    });

    return () => {
      socket.off('initial_state');
      socket.off('status_update');
      socket.off('trunk_added');
      socket.off('trunk_updated');
      socket.off('trunk_deleted');
    };
  }, []);

  const handleAddClick = () => {
    setEditingTrunk(null);
    setIsModalOpen(true);
  };

  const handleEditClick = (trunk) => {
    setEditingTrunk(trunk);
    setIsModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[--color-background] text-slate-200 font-sans selection:bg-[--color-primary] selection:text-white">
      {/* Header */}
      <header className="sticky top-0 z-50 backdrop-blur-lg bg-[--color-background]/80 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[--color-primary]/10 rounded-lg">
              <Activity className="w-6 h-6 text-[--color-primary]" />
            </div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
              SIP Monitor
            </h1>
          </div>
          <button
            onClick={handleAddClick}
            className="flex items-center gap-2 px-4 py-2 bg-[--color-primary] hover:bg-blue-600 text-white rounded-lg transition-all shadow-lg shadow-blue-500/20 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Trunk</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Dashboard
          trunks={trunks}
          onEdit={handleEditClick}
        />
      </main>

      {/* Modal */}
      {isModalOpen && (
        <AddTrunkModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          trunk={editingTrunk}
        />
      )}
    </div>
  );
}

export default App;
