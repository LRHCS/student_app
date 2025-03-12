import { createServerComponentClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import PracticeExamClient from "./PracticeExamClient";

export const dynamic = "force-dynamic";

export default async function PracticeExamPage({ params }) {
  const supabase = createServerComponentClient({ cookies });
  
  // Check authentication
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    return redirect("/login");
  }

  // First get the course ID
  const { data: courseData, error: courseError } = await supabase
    .from("courses")
    .select("id, title")
    .eq("title", decodeURIComponent(params.title))
    .single();

  if (courseError || !courseData) {
    console.error("Error fetching course:", courseError);
    return redirect("/dashboard");
  }

  // Get topic ID from the topic title, filtering by course ID and user ID
  const { data: topicData, error: topicError } = await supabase
    .from("topics")
    .select("id, title")
    .eq("title", decodeURIComponent(params.topic))
    .eq("course_id", courseData.id)
    .eq("uid", session.user.id)
    .single();

  if (topicError || !topicData) {
    console.error("Error fetching topic:", topicError);
    return redirect(`/course/${params.title}`);
  }

  // Pass data to the client component
  const initialData = {
    topicId: topicData.id,
    topicTitle: topicData.title,
    courseTitle: courseData.title
  };

  return <PracticeExamClient initialData={initialData} />;
} 