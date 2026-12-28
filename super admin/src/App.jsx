import { useEffect, useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { NotificationProvider } from './context/NotificationContext';
import { AuthProvider } from './context/AuthContext';
import { AppDataProvider } from './context/AppDataContext';
import { ToastContainer } from './components/common/Toast';
import { ZhaWaterLoader } from './components/common/ZhaWaterLoader';
import { AppRoutes } from './routes/AppRoutes';

function RefreshSplash({ onFinish }) {
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('Initializing Super Admin console…');
  const [tamilStatusText, setTamilStatusText] = useState('நிர்வாக அமர்வு சரிபார்ப்பு…');
  const [fading, setFading] = useState(false);

  useEffect(() => {
    let current = 0;
    const timer = setInterval(() => {
      current += 1.6;
      if (current >= 100) {
        current = 100;
        clearInterval(timer);
        setProgress(100);
        setStatusText('Welcome to ZhanX Super Admin!');
        setTamilStatusText('நல்வரவு! ZhanX நிர்வாகப் பலகை…');
        setTimeout(() => {
          setFading(true);
          setTimeout(() => onFinish(), 420);
        }, 320);
      } else {
        setProgress(current);
        if (current >= 75) {
          setStatusText('Preparing SaaS analytics & tickets…');
          setTamilStatusText('புள்ளிவிவரங்கள் ஆயத்தப்படுத்துதல்…');
        } else if (current >= 45) {
          setStatusText('Connecting multi-clinic database…');
          setTamilStatusText('தரவுத்தள இணைப்பு…');
        } else if (current >= 20) {
          setStatusText('Verifying security & admin session…');
          setTamilStatusText('பாதுகாப்பு சரிபார்ப்பு…');
        }
      }
    }, 34);
    return () => clearInterval(timer);
  }, [onFinish]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center bg-[#020817] transition-opacity duration-500 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <ZhaWaterLoader
        progress={progress}
        statusText={statusText}
        tamilStatusText={tamilStatusText}
      />
    </div>
  );
}

export function App() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <BrowserRouter basename="/ZNS">
      <NotificationProvider>
        <AuthProvider>
          <AppDataProvider>
            <AppRoutes />
            <ToastContainer />
            {showSplash && <RefreshSplash onFinish={() => setShowSplash(false)} />}
          </AppDataProvider>
        </AuthProvider>
      </NotificationProvider>
    </BrowserRouter>
  );
}

export default App;
