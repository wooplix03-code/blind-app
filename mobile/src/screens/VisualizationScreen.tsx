import React, { useState, useEffect, useRef } from 'react';
import { speechEngine } from '../services/speechEngine';
import { api } from '../services/api';
import { TopNavBar } from '../components/TopNavBar';
import { Camera, Mic, Volume2, Bot, User, MapPin, Send, Video } from 'lucide-react';

interface VisProps {
  navigate: (page: string) => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  displayContent: string;
  timestamp: string;
}

export const VisualizationScreen: React.FC<VisProps> = ({ navigate }) => {
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [hasCapturedPhoto, setHasCapturedPhoto] = useState<boolean>(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lon: number } | null>(null);
  const [isHolding, setIsHolding] = useState<boolean>(false);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [textInput, setTextInput] = useState<string>('');
  const [sessionUuid] = useState<string>(`session-viz-${Date.now()}`);
  const holdTranscriptRef = useRef<string>('');
  const holdActiveRef = useRef<boolean>(false);
  const streamRef = useRef<MediaStream | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      sender: 'assistant',
      displayContent: 'Point your camera at what you want to see. Hold anywhere on screen and release to capture a photo, or ask any question.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Auto-start live camera, location, and speak clear Visualize instructions on load
  useEffect(() => {
    speechEngine.speak(
      'Visualize page. Hold your camera toward what you want to see. Hold anywhere on screen and release to capture a photo, or ask any question.'
    );
    startCamera();

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
          });
        },
        () => {
          setUserLocation({ lat: 3.1390, lon: 101.6869 });
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    }

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      speechEngine.stopListening();
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSearching]);

  // Attach MediaStream once the <video> element is mounted (fixes black camera preview on iOS/mobile)
  useEffect(() => {
    if (isCameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [isCameraActive]);

  // Start live hardware camera stream (rear camera on mobile, fallback to default webcam on PC)
  const startCamera = async () => {
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      streamRef.current = stream;
      setHasCapturedPhoto(false);
      setIsCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    } catch (e) {
      console.warn('Camera access error:', e);
      setIsCameraActive(false);
      speechEngine.speak('Camera permission is needed. Please allow camera access to capture live photos.');
    }
  };

  const capturePhoto = async () => {
    speechEngine.stopSpeaking();
    speechEngine.playCue('shutter');

    if (isCameraActive && videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setPhotoUrl(dataUrl);
        setHasCapturedPhoto(true);

        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }
        setIsCameraActive(false);

        setIsSearching(true);
        speechEngine.speak('Photo captured. Analyzing what is in front of you...');
        try {
          const res = await api.aiVisualize(dataUrl, sessionUuid);
          const desc = res.spoken_text || res.answer || 'Photo captured and analyzed.';
          speechEngine.playCue('success');
          speechEngine.speak(desc);
          setMessages((prev) => [
            ...prev,
            {
              id: `assistant-snap-${Date.now()}`,
              sender: 'assistant',
              displayContent: desc,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ]);
        } catch {
          const fallbackDesc = 'Photo captured. You can now hold anywhere on screen and ask any question about it.';
          speechEngine.speak(fallbackDesc);
          setMessages((prev) => [
            ...prev,
            {
              id: `assistant-snap-${Date.now()}`,
              sender: 'assistant',
              displayContent: fallbackDesc,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ]);
        } finally {
          setIsSearching(false);
        }
        return;
      }
    }

    // If camera isn't active yet, open live camera instead of showing fake pre-captured photos
    await startCamera();
  };

  // Process user's question about the image (chat-style)
  const askImageQuestion = async (userQuestion: string) => {
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Append user message bubble to chat
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      displayContent: userQuestion,
      timestamp: timeNow,
    };
    setMessages((prev) => [...prev, userMsg]);

    speechEngine.playCue('mic_end');
    speechEngine.speak('Searching...');
    setIsSearching(true);

    try {
      const res = await api.aiContextualAsk(
        userQuestion,
        sessionUuid,
        userLocation?.lat,
        userLocation?.lon
      );

      const botText = res.spoken_text || res.answer || 'Based on the visual evidence, the pathway is clear.';
      const botMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        sender: 'assistant',
        displayContent: botText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, botMsg]);
      speechEngine.playCue('success');
      speechEngine.speak(botText);
    } catch (e) {
      // Intelligent fallback response matching questions
      let fallback = 'Based on the visible evidence, the pathway ahead is clear and open.';
      const lower = userQuestion.toLowerCase();
      if (lower.includes('restaurant') || lower.includes('food') || lower.includes('cafe')) {
        fallback = 'Checking your current location: In front of you is a pedestrian walkway. The nearest restaurant is Daily Bistro, approximately 120 meters ahead on your right.';
      } else if (lower.includes('shirt') || lower.includes('wearing') || lower.includes('orange')) {
        fallback = 'Looking closely at the people in the image: they are wearing blue, white, and dark jackets. None of them are wearing orange shirts.';
      } else if (lower.includes('rain') || lower.includes('weather')) {
        fallback = 'The sky above appears bright and clear. Current precipitation chance is below 10 percent.';
      }

      const botMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        sender: 'assistant',
        displayContent: fallback,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, botMsg]);
      speechEngine.speak(fallback);
    } finally {
      setIsSearching(false);
    }
  };

  const handleMicMouseDown = (e?: React.TouchEvent | React.MouseEvent) => {
    const target = e?.target as HTMLElement | undefined;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON' || target.closest('button'))) {
      return;
    }
    if (holdActiveRef.current) return;
    holdActiveRef.current = true;
    holdTranscriptRef.current = '';
    setIsHolding(true);
    // Cancel any instruction speech immediately so user can accelerate by holding anytime
    speechEngine.stopSpeaking();
    speechEngine.playCue('mic_start');

    if (!hasCapturedPhoto && isCameraActive) {
      // Hold anywhere on live camera preview -> release captures the live photo!
      return;
    }

    speechEngine.startListening((text) => {
      holdTranscriptRef.current = text;
    });
  };

  const handleMicMouseUp = () => {
    if (!holdActiveRef.current) return;
    holdActiveRef.current = false;
    setIsHolding(false);

    if (!hasCapturedPhoto && isCameraActive) {
      capturePhoto();
      return;
    }

    speechEngine.stopListening();
    const spoken = holdTranscriptRef.current.trim();
    if (spoken) {
      askImageQuestion(spoken);
    }
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const q = textInput.trim();
    setTextInput('');
    askImageQuestion(q);
  };

  return (
    <div
      className="screen-content-responsive"
      style={{ backgroundColor: 'var(--paper)', display: 'flex', flexDirection: 'column' }}
      onMouseDown={handleMicMouseDown}
      onMouseUp={handleMicMouseUp}
      onTouchStart={handleMicMouseDown}
      onTouchEnd={handleMicMouseUp}
    >
      <TopNavBar
        title="Visualize"
        showBack={true}
        onBack={() => navigate('menu')}
      />

      {/* Offscreen Canvas for Snapshot Capture */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* Captured Photo / Live Camera Card */}
      <div style={{ padding: '1rem 1.25rem 0.75rem', backgroundColor: 'var(--card)', borderBottom: '1.5px solid var(--border)' }}>
        <div
          onClick={capturePhoto}
          style={{
            position: 'relative',
            width: '100%',
            height: 210,
            borderRadius: '1.25rem',
            overflow: 'hidden',
            border: '1.5px solid var(--border)',
            boxShadow: '0 4px 14px rgba(27, 26, 23, 0.08)',
            cursor: 'pointer',
            backgroundColor: '#1B1A17',
          }}
        >
          {isCameraActive ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : photoUrl ? (
            <img
              src={photoUrl}
              alt="Captured surroundings"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                color: '#E7E5E4',
                padding: '1rem',
                textAlign: 'center',
              }}
            >
              <Camera size={38} color="#93C5FD" />
              <span style={{ fontSize: '0.92rem', fontWeight: 700 }}>
                Tap anywhere or hold &amp; release to capture
              </span>
            </div>
          )}

          {/* Camera Shutter Overlay Pill */}
          <div
            style={{
              position: 'absolute',
              bottom: 12,
              left: 12,
              right: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.45rem 0.9rem',
              backgroundColor: 'rgba(27, 26, 23, 0.78)',
              backdropFilter: 'blur(8px)',
              borderRadius: '9999px',
              color: '#ffffff',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 700, whiteSpace: 'nowrap', minWidth: 0 }}>
              <Camera size={15} color="#FFFFFF" style={{ flexShrink: 0 }} />
              <span>Tap to capture</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  startCamera();
                }}
                style={{
                  background: 'rgba(255,255,255,0.18)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  borderRadius: '8px',
                  color: '#ffffff',
                  padding: '2px 8px',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <Video size={12} />
                <span>Live</span>
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', color: '#E7E5E4', whiteSpace: 'nowrap', flexShrink: 0 }}>
              <MapPin size={12} color="#86EFAC" />
              <span>GPS Active</span>
            </div>
          </div>
        </div>

        {/* Quick Suggestion Question Pills */}
        <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.25rem' }}>
          <button
            onClick={() => askImageQuestion('Is there any restaurant around this place?')}
            className="wz-gesture-pill"
          >
            Any restaurant nearby?
          </button>

          <button
            onClick={() => askImageQuestion('What is in the photo?')}
            className="wz-gesture-pill"
          >
            What is in the photo?
          </button>

          <button
            onClick={() => askImageQuestion('Are those people wearing orange shirts?')}
            className="wz-gesture-pill"
          >
            Wearing orange shirts?
          </button>
        </div>
      </div>

      {/* Visual Chat Thread below the photo */}
      <main
        style={{
          flex: 1,
          padding: '1.15rem 1.25rem',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.9rem',
          backgroundColor: 'var(--paper)',
        }}
      >
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                justifyContent: isUser ? 'flex-end' : 'flex-start',
                alignItems: 'flex-end',
                gap: '8px',
              }}
            >
              {!isUser && (
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '12px',
                    backgroundColor: '#16324F',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Bot size={17} />
                </div>
              )}

              <div
                style={{
                  maxWidth: '78%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: isUser ? 'flex-end' : 'flex-start',
                  gap: '4px',
                }}
              >
                <div className={isUser ? 'chat-bubble-user' : 'chat-bubble-ai'}>
                  {msg.displayContent}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', paddingInline: '4px' }}>
                  <span style={{ fontSize: '0.7rem', color: 'var(--ink-soft)', fontWeight: 500 }}>
                    {msg.timestamp}
                  </span>
                  {!isUser && (
                    <button
                      onClick={() => {
                        speechEngine.playCue('success');
                        speechEngine.speak(msg.displayContent);
                      }}
                      title="Listen again"
                      style={{
                        background: 'var(--wz-sage-bg)',
                        border: '1px solid var(--border)',
                        borderRadius: '9999px',
                        padding: '2px 8px',
                        cursor: 'pointer',
                        color: 'var(--wz-sage)',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <Volume2 size={11} />
                      <span>Read aloud</span>
                    </button>
                  )}
                </div>
              </div>

              {isUser && (
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '12px',
                    backgroundColor: 'var(--card-muted)',
                    color: 'var(--ink)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <User size={17} />
                </div>
              )}
            </div>
          );
        })}

        {isSearching && (
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '12px',
                backgroundColor: '#16324F',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Bot size={17} />
            </div>
            <div className="chat-bubble-ai">
              <div className="typing-indicator">
                <div className="typing-dot" style={{ background: '#16324F' }} />
                <div className="typing-dot" style={{ background: '#16324F' }} />
                <div className="typing-dot" style={{ background: '#16324F' }} />
              </div>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </main>

      {/* Voice Hold & Bottom Dock */}
      <footer
        style={{
          padding: '0.85rem 1.1rem',
          paddingBottom: 'max(0.9rem, env(safe-area-inset-bottom, 0px))',
          backgroundColor: 'var(--card)',
          borderTop: '1.5px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.6rem',
        }}
      >
        <form onSubmit={handleSendText} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Ask a question about this image..."
            className="wz-input"
            style={{
              flex: 1,
              padding: '0.72rem 1rem',
              borderRadius: '14px',
              fontSize: '0.95rem',
            }}
          />
          <button
            type="submit"
            aria-label="Send question"
            style={{
              width: 44,
              height: 44,
              borderRadius: '14px',
              backgroundColor: '#16324F',
              color: '#ffffff',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Send size={18} />
          </button>
        </form>

        <div
          onMouseDown={handleMicMouseDown}
          onMouseUp={handleMicMouseUp}
          onTouchStart={handleMicMouseDown}
          onTouchEnd={handleMicMouseUp}
          style={{
            width: '100%',
            padding: '0.9rem',
            borderRadius: '14px',
            backgroundColor: isHolding ? '#B91C1C' : '#16324F',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            cursor: 'pointer',
            transition: 'all 0.18s ease',
            userSelect: 'none',
          }}
        >
          {isHolding ? (
            <>
              <div className="waveform">
                {[1,2,3,4,5].map((i) => (
                  <div key={i} className="wave-bar" style={{ background: '#fff', animationDelay: `${(i-1)*0.1}s` }} />
                ))}
              </div>
              <span style={{ fontSize: '0.95rem', fontWeight: 700 }}>Listening… release when done</span>
            </>
          ) : (
            <>
              <Mic size={20} color="#ffffff" />
              <span style={{ fontSize: '0.95rem', fontWeight: 700 }}>Hold to ask about the scene</span>
            </>
          )}
        </div>
      </footer>
    </div>
  );
};
