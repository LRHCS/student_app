import { Suspense } from "react";
import LoadingSpinner from "../components/LoadingSpinner";
import MatchingGameContent from "./MatchingGameContent";

export default function MatchingGamePage() {
    return (
        <Suspense fallback={<LoadingSpinner />}>
            <MatchingGameContent />
        </Suspense>
    );
} 