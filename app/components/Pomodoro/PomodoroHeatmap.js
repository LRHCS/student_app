"use client";

import { useState, useEffect } from 'react';
import { supabase } from '../../utils/supabase/client';

const PomodoroHeatmap = ({ userId }) => {
    const [sessions, setSessions] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchSessions();
    }, [userId]);

    const fetchSessions = async () => {
        try {
            const { data: profileData, error } = await supabase
                .from('profiles')
                .select('pomodoro_sessions')
                .eq('id', userId)
                .single();
            if (error) throw error;
            // Expecting pomodoro_sessions to be a JSON object where keys are date strings and values are objects with count and timeSpent
            const sessionsData = profileData?.pomodoro_sessions || {};
            // Convert the JSON object to an array of objects
            const sessionsArray = Object.keys(sessionsData).map(date => ({
                date,
                count: sessionsData[date].count || 0,
                timeSpent: sessionsData[date].timeSpent || 0
            }));
            setSessions(sessionsArray);
        } catch (error) {
            console.error('Error fetching sessions:', error);
        } finally {
            setLoading(false);
        }
    };

    const getContributionLevel = (timeSpent) => {
        if (!timeSpent) return 0;
        // Adjust these thresholds based on minutes spent
        if (timeSpent <= 60) return 1;      // Up to 1 hour
        if (timeSpent <= 120) return 2;     // Up to 2 hours
        if (timeSpent <= 180) return 3;     // Up to 3 hours
        return 4;                           // More than 3 hours
    };

    const generateYearData = () => {
        const today = new Date();
        const yearAgo = new Date(today);
        yearAgo.setFullYear(today.getFullYear() - 1);

        const days = [];
        for (let d = new Date(yearAgo); d <= today; d.setDate(d.getDate() + 1)) {
            const dateStr = d.toISOString().split('T')[0];
            const session = sessions.find(s => s.date.split('T')[0] === dateStr);
            days.push({
                date: new Date(d),
                count: session ? session.count : 0,
                timeSpent: session ? session.timeSpent : 0,
                level: getContributionLevel(session?.timeSpent || 0)
            });
        }
        return days;
    };

    if (loading) {
        return (
            <div className="animate-pulse">
                <div className="h-32 bg-gray-200 rounded"></div>
            </div>
        );
    }

    const yearData = generateYearData();
    
    // Get the list of months to display
    const today = new Date();
    const yearAgo = new Date(today);
    yearAgo.setFullYear(today.getFullYear() - 1);
    
    const months = [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    let currentDate = new Date(yearAgo);
    currentDate.setDate(1); // Start from the 1st of the month
    
    while (currentDate <= today) {
        months.push(monthNames[currentDate.getMonth()]);
        currentDate.setMonth(currentDate.getMonth() + 1);
    }

    // Convert day number to name
    const getDayName = (dayNumber) => {
        switch(dayNumber) {
            case 0: return 'Sun';
            case 1: return 'Mon';
            case 2: return 'Tue';
            case 3: return 'Wed';
            case 4: return 'Thu';
            case 5: return 'Fri';
            case 6: return 'Sat';
            default: return '';
        }
    };

    return (
        <div className="w-full p-4 rounded-lg">
            <h3 className="text-lg font-semibold mb-4">Pomodoro Sessions</h3>
            
            <div className="overflow-x-auto">
                <div className="min-w-full md:min-w-0 flex flex-col">
                    {/* Month labels */}
                    <div className="flex mb-2">
                        <div className="w-12"></div>
                        {months.map((month, i) => (
                            <div key={`${month}-${i}`} className="flex-1 text-xs text-gray-500 text-center">
                                {month}
                            </div>
                        ))}
                    </div>
                    
                    {/* Heatmap grid */}
                    <div className="flex flex-col gap-1">
                        {[0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => (
                            <div key={dayOfWeek} className="flex items-center">
                                <div className="w-12 text-xs text-gray-500 flex items-center">
                                    {getDayName(dayOfWeek)}
                                </div>
                                <div className="flex-1 flex flex-wrap">
                                    {yearData
                                        .filter(day => day.date.getDay() === dayOfWeek)
                                        .map((day) => (
                                            <div
                                                key={day.date.toISOString()}
                                                className={`w-3 h-3 m-[1px] rounded-sm ${
                                                    day.level === 0 ? 'bg-gray-100' :
                                                    day.level === 1 ? 'bg-green-200' :
                                                    day.level === 2 ? 'bg-green-300' :
                                                    day.level === 3 ? 'bg-green-400' :
                                                    'bg-green-500'
                                                }`}
                                                title={`${day.date.toDateString()}: ${Math.round(day.timeSpent)} minutes (${day.count} sessions)`}
                                            />
                                        ))}
                                </div>
                            </div>
                        ))}
                    </div>
                    
                    {/* Legend */}
                    <div className="flex items-center justify-end mt-4 text-xs text-gray-500 gap-2">
                        <span>Less</span>
                        <div className="flex gap-1">
                            <div className="w-3 h-3 bg-gray-100 rounded-sm" title="0 minutes"></div>
                            <div className="w-3 h-3 bg-green-200 rounded-sm" title="Up to 1 hour"></div>
                            <div className="w-3 h-3 bg-green-300 rounded-sm" title="Up to 2 hours"></div>
                            <div className="w-3 h-3 bg-green-400 rounded-sm" title="Up to 3 hours"></div>
                            <div className="w-3 h-3 bg-green-500 rounded-sm" title="More than 3 hours"></div>
                        </div>
                        <span>More</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PomodoroHeatmap; 