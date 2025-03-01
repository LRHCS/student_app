"use client"
import { motion } from 'framer-motion';

const PomodoroStreak = ({ streak }) => {
    return (
        <motion.div
            whileHover={{ scale: 1.1 }}
            className="flex items-center space-x-2 bg-white dark:bg-gray-800 px-4 py-2 rounded-full shadow-md cursor-pointer"
        >
            <span className="text-orange-500 text-xl">🔥</span>
            <div className="flex flex-col">
                <span className="text-sm font-medium text-gray-600 dark:text-gray-300">
                    Current Streak
                </span>
                <span className="text-2xl font-bold text-gray-800 dark:text-white">
                    {streak} days
                </span>
            </div>
        </motion.div>
    );
};

export default PomodoroStreak; 