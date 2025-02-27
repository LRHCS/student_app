"use client";

import { useState, useEffect } from "react";
import KanbanBoard from "./Kanban/KanbanBoard";
import PomodoroTimer from "./PomodoroTimer";
import Link from "next/link";
import { useTimerContext } from "../contexts/TimerContext";
import Header from "./Header";
const ClientLearningSession = ({ initialData }) => {
    const [sessionStarted, setSessionStarted] = useState(false);
    const [data] = useState(initialData);
    const timerContext = useTimerContext();
    const isTimerRunning = timerContext?.isActive || false;

    const handleTimerStart = () => {
        setSessionStarted(true);
    };

    return (
        <div className="p-4">
            <div className="absolute top-4 left-4">
                <Link href={"../"} className="font-bold hover:underline h-12 w-12">
                    Dashboard
                </Link>
                <span> / </span>
            </div>
            <Header />

            {/* Inline Pomodoro Timer at the top */}
            <div className="mt-16 mb-6">
                <PomodoroTimer 
                    initiallyMinimized={false}
                    inline={true}
                    onStart={handleTimerStart}
                />
            </div>

            <div className="rounded-lg h-full">
                <KanbanBoard data={data} />
            </div>
        </div>
    );
};

export default ClientLearningSession; 