"use client"
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import { FaFire } from 'react-icons/fa';
import { useEffect, useState } from 'react';

const StreakCelebration = ({ streak, show, onAnimationComplete }) => {
    const [isMounted, setIsMounted] = useState(false);
    
    // First useEffect - for mounting
    useEffect(() => {
        setIsMounted(true);
        return () => setIsMounted(false);
    }, []);
    
    // Second useEffect - for logging when show changes
    // This must be called unconditionally
    useEffect(() => {
        if (isMounted && show) {
            console.log("StreakCelebration is now visible with streak:", streak);
        }
    }, [show, streak, isMounted]);
    
    // Don't render anything on the server or if not mounted
    if (!isMounted) return null;

    return createPortal(
        <AnimatePresence>
            {show && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5 }}
                    onAnimationComplete={() => {
                        setTimeout(() => {
                            console.log("Animation complete, hiding celebration");
                            onAnimationComplete();
                        }, 2000);
                    }}
                    className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
                >
                    <div className="relative w-96">
                        {/* Fire background */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="absolute inset-0 bg-gradient-to-b from-orange-400 to-red-600 rounded-3xl"
                        />
                        
                        {/* Particle effects */}
                        <motion.div
                            className="absolute inset-0 overflow-hidden rounded-3xl"
                            style={{
                                background: "radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%)"
                            }}
                        >
                            {Array.from({ length: 20 }).map((_, i) => (
                                <motion.div
                                    key={i}
                                    className="absolute w-2 h-2 rounded-full bg-yellow-300"
                                    style={{
                                        left: `${Math.random() * 100}%`,
                                        top: `${70 + Math.random() * 30}%`
                                    }}
                                    initial={{ opacity: 0, y: 0 }}
                                    animate={{
                                        opacity: [0, 1, 0],
                                        y: [-20, -60 - (Math.random() * 40)],
                                        x: [(Math.random() - 0.5) * 20, (Math.random() - 0.5) * 40]
                                    }}
                                    transition={{
                                        duration: 1 + Math.random(),
                                        repeat: Infinity,
                                        delay: Math.random() * 2
                                    }}
                                />
                            ))}
                        </motion.div>

                        {/* Main celebration content */}
                        <motion.div
                            className="relative px-8 py-10 flex flex-col items-center"
                            initial={{ y: 50 }}
                            animate={{ y: 0 }}
                            transition={{ type: "spring", bounce: 0.5 }}
                        >
                            {/* Fire animation container */}
                            <motion.div 
                                className="relative h-32 w-full mb-4 flex justify-center items-center"
                            >
                                <motion.div
                                    className="relative"
                                    animate={{
                                        scale: [1, 1.1, 1],
                                    }}
                                    transition={{
                                        duration: 0.8,
                                        repeat: Infinity,
                                    }}
                                >
                                    <motion.div 
                                        className="text-7xl text-yellow-500"
                                        animate={{
                                            rotate: [-2, 2],
                                            y: [-3, 3]
                                        }}
                                        transition={{
                                            duration: 0.3,
                                            repeat: Infinity,
                                            repeatType: "reverse"
                                        }}
                                    >
                                        <FaFire />
                                    </motion.div>
                                    
                                    {/* Streak counter */}
                                    <motion.div
                                        className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white rounded-full w-10 h-10 flex items-center justify-center"
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        transition={{ delay: 0.5, type: "spring", bounce: 0.5 }}
                                    >
                                        <span className="text-orange-600 font-bold">{streak}</span>
                                    </motion.div>
                                </motion.div>
                            </motion.div>

                            <motion.h2 
                                className="text-3xl font-bold mb-2 text-white"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                            >
                                {streak || 0} Day Streak!
                            </motion.h2>
                            <motion.p
                                className="text-lg text-yellow-100 text-center"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.4 }}
                            >
                                Your focus is on fire! Keep up the great work! 🔥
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