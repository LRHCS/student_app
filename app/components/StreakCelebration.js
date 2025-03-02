"use client"
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';

const StreakCelebration = ({ streak, show, onAnimationComplete }) => {
    if (typeof window === 'undefined') return null;

    return createPortal(
        <AnimatePresence>
            {show && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5 }}
                    onAnimationComplete={() => {
                        setTimeout(onAnimationComplete, 1000);
                    }}
                    className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
                >
                    <div className="relative w-96">
                        {/* River background */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="absolute inset-0 bg-gradient-to-b from-blue-300 to-blue-600 rounded-3xl"
                        />
                        
                        {/* Water ripples */}
                        <motion.div
                            className="absolute inset-0 overflow-hidden rounded-3xl"
                            style={{
                                background: "repeating-linear-gradient(45deg, rgba(255,255,255,0.1) 0px, rgba(255,255,255,0.1) 20px, transparent 20px, transparent 40px)"
                            }}
                            animate={{
                                backgroundPosition: ["0px 0px", "-40px -40px"]
                            }}
                            transition={{
                                duration: 2,
                                repeat: Infinity,
                                ease: "linear"
                            }}
                        />

                        {/* Main celebration content */}
                        <motion.div
                            className="relative px-8 py-6 flex flex-col items-center"
                            initial={{ y: 50 }}
                            animate={{ y: 0 }}
                            transition={{ type: "spring", bounce: 0.5 }}
                        >
                            {/* Beaver and log animation container */}
                            <motion.div 
                                className="relative h-32 w-full mb-4"
                                initial={{ x: -200 }}
                                animate={{ x: 0 }}
                                transition={{ type: "spring", bounce: 0.5 }}
                            >
                                {/* Beaver */}
                                <motion.span
                                    className="absolute text-5xl"
                                    style={{ top: "40%", left: "30%" }}
                                    animate={{
                                        rotate: [-5, 5],
                                        y: [-2, 2]
                                    }}
                                    transition={{
                                        duration: 0.5,
                                        repeat: Infinity,
                                        repeatType: "reverse"
                                    }}
                                >
                                    🦫
                                </motion.span>

                                {/* Log being dragged */}
                                <motion.span
                                    className="absolute text-5xl"
                                    style={{ top: "45%", left: "50%" }}
                                    animate={{
                                        rotate: [-3, 3],
                                        y: [-1, 1]
                                    }}
                                    transition={{
                                        duration: 0.5,
                                        repeat: Infinity,
                                        repeatType: "reverse"
                                    }}
                                >
                                    🪵
                                </motion.span>

                                {/* Water splashes */}
                                <motion.span
                                    className="absolute text-3xl"
                                    style={{ top: "60%", left: "40%" }}
                                    animate={{ opacity: [0, 1, 0], y: [-10, 0] }}
                                    transition={{
                                        duration: 1,
                                        repeat: Infinity
                                    }}
                                >
                                    💦
                                </motion.span>
                            </motion.div>

                            <motion.h2 
                                className="text-4xl font-bold mb-2 text-white"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                            >
                                {streak} Logs Collected!
                            </motion.h2>
                            <motion.p
                                className="text-lg text-blue-50 text-center"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.4 }}
                            >
                                Your beaver friend is building quite the dam! 🌊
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