"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import MatchingGame from "../components/MatchingGame";
import { MdArrowBack, MdSchool } from "react-icons/md";
import { supabase } from "../utils/supabase/client";
import Link from "next/link";

export default function MatchingGameContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const examsParam = searchParams.get("exams");
    const singleExamId = searchParams.get("exam_id");
    const [examIds, setExamIds] = useState([]);
    const [examTitle, setExamTitle] = useState("");
    const [loading, setLoading] = useState(true);
    
    useEffect(() => {
        // Parse exam IDs from URL parameters
        if (examsParam) {
            // Multiple exams format: "exams=1,2,3"
            const ids = examsParam.split(",").map(id => id.trim()).filter(id => id);
            setExamIds(ids);
        } else if (singleExamId) {
            // Legacy single exam format: "exam_id=1"
            setExamIds([singleExamId]);
        } else {
            // No valid exam ID found, redirect to dashboard
            router.push("/dashboard");
            return;
        }
        
        const fetchExamTitles = async () => {
            setLoading(true);
            try {
                if (examIds.length === 0) return;
                
                if (examIds.length === 1) {
                    // If only one exam, fetch its title
                    const { data, error } = await supabase
                        .from("exams")
                        .select("title")
                        .eq("id", examIds[0])
                        .single();
                    
                    if (error) throw error;
                    
                    if (data && data.title) {
                        setExamTitle(data.title);
                    }
                } else {
                    // If multiple exams, set a generic title
                    setExamTitle(`Matching Game (${examIds.length} Exams)`);
                }
            } catch (err) {
                console.error("Error fetching exam title:", err);
            } finally {
                setLoading(false);
            }
        };
        
        fetchExamTitles();
    }, [examsParam, singleExamId, router]);
    
    const handleBack = () => {
        router.back();
    };
    
    return (
        <div className="bg-gray-50 h-screen overflow-hidden p-0 m-0">
            <MatchingGame 
                examIds={examIds} 
                onBack={handleBack}
            />
        </div>
    );
} 