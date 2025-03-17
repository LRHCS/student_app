"use client";

import { useState, useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "../utils/supabase/client";
import Link from "next/link";
import { FaArrowLeft, FaClock, FaCheck, FaTimes } from "react-icons/fa";
import { MdTimer, MdTimerOff, MdPlayArrow, MdPause, MdSettings } from "react-icons/md";
import { FaRegLightbulb, FaLightbulb } from "react-icons/fa";
import { trackFlashcardAchievements } from "../utils/achievementTracker";
import { useAchievement } from "../components/AchievementService";
import { useUser } from "../contexts/UserContext";
import TimedChallengeSetup from "./TimedChallengeSetup";
import TimedChallengeGame from "./TimedChallengeGame";
import TimedChallengeResults from "./TimedChallengeResults";
import { Suspense } from "react";
import TimedChallengeContent from "./TimedChallengeContent";
import LoadingSpinner from "../components/LoadingSpinner";

export default function TimedChallengePage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <TimedChallengeContent />
    </Suspense>
  );
} 