import Script from 'next/script';

export default function JsonLD() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": "Learnindoo",
    "url": "https://learnindoo.com",
    "description": "Transform your study experience with Learnindoo, featuring advanced note-taking methods, study routines, pomodoro timers, flashcards, and active recall techniques.",
    "applicationCategory": "EducationalApplication",
    "operatingSystem": "Any",
    "offers": {
      "@type": "Offer",
      "price": "0",
      "priceCurrency": "USD"
    },
    "aggregateRating": {
      "@type": "AggregateRating",
      "ratingValue": "4.8",
      "ratingCount": "250"
    },
    "author": {
      "@type": "Organization",
      "name": "Learnindoo",
      "url": "https://learnindoo.com"
    },
    "keywords": [
      "student app", 
      "note taking", 
      "study planner", 
      "pomodoro timer", 
      "flashcards", 
      "active recall", 
      "spaced repetition", 
      "exam preparation", 
      "study groups", 
      "education app"
    ]
  };

  return (
    <Script 
      id="json-ld"
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
} 