"use client"
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';

const StreakCelebration = ({ streak, show, onAnimationComplete }) => {
    if (typeof window === 'undefined') return null;

    return createPortal(
        <AnimatePresence>
            {show && (
                <motion.div
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.5 }}
                    transition={{ duration: 0.7, type: "spring", stiffness: 300 }}
                    onAnimationComplete={() => {
                        setTimeout(onAnimationComplete, 500);
                    }}
                    className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
                >
                    <div className="relative">
                        {/* Background glow effect */}
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1.5 }}
                            transition={{ duration: 0.5 }}
                            className="absolute inset-0 bg-orange-500 rounded-full blur-3xl opacity-20"
                        />
                        
                        {/* Main celebration content */}
                        <motion.div
                            className="bg-gradient-to-r from-orange-500 to-yellow-500 text-white px-8 py-6 rounded-2xl shadow-2xl flex flex-col items-center relative"
                            initial={{ y: 50 }}
                            animate={{ y: 0 }}
                            transition={{ type: "spring", bounce: 0.5 }}
                        >
                            <motion.span
                                initial={{ scale: 0.5 }}
                                animate={{ scale: 1.2 }}
                                transition={{ 
                                    duration: 0.5,
                                    repeat: 1,
                                    repeatType: "reverse"
                                }}
                                className="text-5xl mb-2"
                            >
                                🔥
                            </motion.span>
                            <motion.h2 
                                className="text-4xl font-bold mb-2"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                            >
                                {streak} Day Streak!
                            </motion.h2>
                            <motion.p
                                className="text-lg opacity-90"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.4 }}
                            >
                                Keep up the great work! 🎉
                            </motion.p>
                        </motion.div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
};

export default StreakCelebration; 