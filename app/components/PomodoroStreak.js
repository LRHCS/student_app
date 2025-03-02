"use client"
import { motion } from 'framer-motion';
import './PomodoroStreak.css';

const PomodoroStreak = ({ streak }) => {
    return (
        <motion.div
            whileHover={{ scale: 1.05 }}
            className="relative flex items-center space-x-4 bg-gradient-to-r from-blue-400 to-blue-500 px-6 py-3 rounded-lg shadow-lg overflow-hidden"
        >
            {/* Animated water background */}
            <div className="absolute inset-0 opacity-20">
                <div className="absolute inset-0 animate-wave bg-white" 
                    style={{
                        backgroundImage: "linear-gradient(45deg, transparent 45%, white 45%, white 55%, transparent 55%)",
                        backgroundSize: "20px 20px",
                    }}
                />
            </div>
            
            {/* Wood logs icon */}
            <div className="relative flex items-center">
                <span className="text-2xl">🪵</span>
                <span className="absolute -bottom-1 -right-1 text-lg">💧</span>
            </div>

            <div className="flex flex-col">
                <span className="text-sm font-medium text-blue-50">
                    Logs in River
                </span>
                <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-white">
                        {streak}
                    </span>
                    <span className="text-sm text-blue-100">
                        logs floating
                    </span>
                </div>
            </div>
        </motion.div>
    );
};

export default PomodoroStreak; 