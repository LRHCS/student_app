"use client";

import { useState, useEffect } from 'react';
import { supabase } from '../utils/supabase/client';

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
    const monthNames = [ 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan' ];
    let currentDate = new Date(yearAgo);
    
    while (currentDate <= today) {
        months.push(monthNames[currentDate.getMonth()]);
        currentDate.setMonth(currentDate.getMonth() + 1);
    }

    return (
        <div className="w-[50vw] p-4 bg-white rounded-lg shadow-sm h-fit">
            <h3 className="text-lg font-semibold mb-4">Pomodoro Sessions</h3>
            <div className="overflow-x-auto">
                <div className="min-w-[800px] flex flex-col">
                    <div className="flex items-center mb-2 w-full">
                        <div className="w-8"></div>
                        {months.map((month, i) => (
                            <div key={`${month}-${i}`} className="flex-1 text-xs text-gray-500">
                                {month}
                            </div>
                        ))}
                    </div>
                    <div className="">
                        {[0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => (
                            <div key={dayOfWeek} className="flex">
                                <div className="w-8 text-xs text-gray-500 h-4 flex items-center">
                                    {dayOfWeek === 1 ? 'Mon' : 
                                     dayOfWeek === 3 ? 'Wed' : 
                                     dayOfWeek === 5 ? 'Fri' : ''}
                                </div>
                                {yearData
                                    .filter(day => day.date.getDay() === dayOfWeek)
                                    .map((day, i) => (
                                        <div
                                            key={day.date.toISOString()}
                                            className={`w-4 h-4 m-0.5 rounded-sm transition-colors
                                                ${day.level === 0 ? 'bg-gray-100' :
                                                  day.level === 1 ? 'bg-green-200' :
                                                  day.level === 2 ? 'bg-green-300' :
                                                  day.level === 3 ? 'bg-green-400' :
                                                                  'bg-green-500'}
                                            `}
                                            title={`${day.date.toDateString()}: ${Math.round(day.timeSpent)} minutes (${day.count} sessions)`}
                                        />
                                    ))}
                            </div>
                        ))}
                    </div>
                    <div className="flex items-center justify-end mt-2 text-xs text-gray-500 gap-2">
                        <span>Less</span>
                        <div className="flex gap-1">
                            <div className="w-4 h-4 bg-gray-100 rounded-sm" title="0 minutes"></div>
                            <div className="w-4 h-4 bg-green-200 rounded-sm" title="Up to 1 hour"></div>
                            <div className="w-4 h-4 bg-green-300 rounded-sm" title="Up to 2 hours"></div>
                            <div className="w-4 h-4 bg-green-400 rounded-sm" title="Up to 3 hours"></div>
                            <div className="w-4 h-4 bg-green-500 rounded-sm" title="More than 3 hours"></div>
                        </div>
                        <span>More</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PomodoroHeatmap; 