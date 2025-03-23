import { loadDashboardData } from "../utils/loadDashboardData";
import ClientLearningSession from "../components/ClientLearningSession";

// Mark this route as dynamic since it uses cookies
export const dynamic = 'force-dynamic';

// Server Component
async function LearningSession() {
    // Fetch data on the server
    const initialData = await loadDashboardData();

    return (
        <ClientLearningSession initialData={initialData} />
    );
}

export default LearningSession;
