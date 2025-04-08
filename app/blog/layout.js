export const metadata = {
  title: 'Learnindoo Blog - Student Productivity and AI Learning Resources',
  description: 'Explore articles on student productivity, AI study tools, and gamified learning to enhance your educational experience.',
  openGraph: {
    title: 'Learnindoo Blog',
    description: 'Insights, tips, and updates on student productivity, AI study tools, and gamified learning.',
    url: 'https://learnindoo.com/blog',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function BlogLayout({ children }) {
  return <>{children}</>;
} 