import { ImageResponse } from 'next/server';

export const runtime = 'edge';

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          fontSize: 128,
          background: 'linear-gradient(to bottom, #1e3a8a, #3b82f6)',
          width: '100%',
          height: '100%',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          color: 'white',
          padding: '40px',
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 64,
            fontWeight: 'bold',
            marginBottom: '20px',
          }}
        >
          Learnindoo
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 32,
            textAlign: 'center',
            maxWidth: '80%',
          }}
        >
          Learnindoo - The Everything App with AI, For Students
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
} 