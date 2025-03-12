"use client"
import { motion } from 'framer-motion';
import { FaFire } from 'react-icons/fa';
import './PomodoroStreak.css';

const PomodoroStreak = ({ streak }) => {
    return (
        <motion.div
            whileHover={{ scale: 1.05 }}
            className="relative flex items-center space-x-4 bg-gradient-to-r from-orange-500 to-red-600 px-6 py-3 rounded-lg shadow-lg overflow-hidden"
        >
            {/* Animated fire background */}
            <div className="absolute inset-0 opacity-20">
                <div className="absolute inset-0 animate-flame" 
                    style={{
                        backgroundImage: "radial-gradient(circle, yellow 0%, transparent 70%)",
                        backgroundSize: "40px 40px",
                    }}
                />
            </div>
            
            {/* Fire icon */}
            <div className="relative flex items-center">
                <motion.span 
                    className="text-2xl text-yellow-500"
                    animate={{
                        scale: [1, 1.1, 1],
                    }}
                    transition={{
                        duration: 0.8,
                        repeat: Infinity,
                    }}
                >
                    <FaFire />
                </motion.span>
            </div>

            <div className="flex flex-col">
                <span className="text-sm font-medium text-orange-100">
                    Daily Streak
                </span>
                <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-white">
                        {streak}
                    </span>
                    <span className="text-sm text-orange-100">
                        days on fire
                    </span>
                </div>
            </div>
        </motion.div>
    );
};

export default PomodoroStreak; 