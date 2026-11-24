import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { Howl, Howler } from 'howler';

const AudioContext = createContext();

export const useAudio = () => {
  const context = useContext(AudioContext);
  // Using ternary operator instead of if-else
  return context ? context : (() => { throw new Error('useAudio must be used within an AudioProvider'); })();
};

export const AudioProvider = ({ children }) => {
  const location = useLocation();

  // Audio states
  const [isBackgroundPlaying, setIsBackgroundPlaying] = useState(false);
  const [isMeditationPlaying, setIsMeditationPlaying] = useState(false);
  const [isChantsPlaying, setIsChantsPlaying] = useState(false);
  const [meditationDuration, setMeditationDuration] = useState(10); // minutes
  const [timeRemaining, setTimeRemaining] = useState(0);
  
  // Audio refs
  const backgroundMusicRef = useRef(null);
  const meditationAudioRef = useRef(null);
  const chantsAudioRef = useRef(null);
  const timerIntervalRef = useRef(null);
  const userInteractedRef = useRef(false); // Track if user has interacted

  // Safe audio play helpers that never crash if play() doesn't return a Promise (Howler returns soundId number)
  const safePlayHowler = useCallback((howlRef) => {
    if (!howlRef || !howlRef.current) return;
    try {
      const res = howlRef.current.play();
      if (res && typeof res.then === 'function') {
        res.catch(err => console.log("Howler play prevented:", err));
      }
    } catch (err) {
      console.log("Howler play error:", err);
    }
  }, []);

  const safePlayHtml5 = useCallback((elementId) => {
    const el = document.getElementById(elementId);
    if (!el) return;
    try {
      const res = el.play();
      if (res && typeof res.then === 'function') {
        res.catch(err => console.log(`HTML5 ${elementId} play prevented:`, err));
      }
    } catch (err) {
      console.log(`HTML5 ${elementId} play error:`, err);
    }
  }, []);

  // Pre-load audio files to eliminate delay
  useEffect(() => {
    console.log("Pre-loading audio files");
    
    // Set up Howler.js to use only HTML5 audio to avoid pool exhaustion
    Howler.html5 = true;
    Howler.usingWebAudio = false;
    Howler.autoSuspend = false; // Prevent automatic suspension
    Howler.pool = 3; // Limit pool size to prevent exhaustion
    
    // Pre-create Howl instances but don't play them yet
    backgroundMusicRef.current = new Howl({
      src: ['/audio/flute music.mp3'],
      html5: true,
      loop: true,
      volume: 0.7,
      preload: true,
      onload: function() {
        console.log("Background music loaded successfully");
        // Ensure it's stopped by default
        backgroundMusicRef.current.stop();
      },
      onloaderror: function(id, err) {
        console.error('Background music load error:', err);
      },
      onplayerror: function(id, err) {
        console.error('Background music play error:', err);
      }
    });
    
    meditationAudioRef.current = new Howl({
      src: ['/audio/meditation om chants.mp3'],
      html5: true,
      loop: true, // Enable built-in looping for seamless looping
      volume: 0.4,
      preload: true,
      onload: function() {
        console.log("Meditation audio loaded successfully");
        // Ensure it's stopped by default
        meditationAudioRef.current.stop();
      },
      onplay: function() {
        console.log("Meditation audio is now playing");
      },
      onloaderror: function(id, err) {
        console.error('Meditation audio load error:', err);
      },
      onplayerror: function(id, err) {
        console.error('Meditation audio play error:', err);
      },
      onend: function() {
        // When the audio ends, only log it
        console.log("Meditation audio ended");
      }
    });
    
    chantsAudioRef.current = new Howl({
      src: ['/audio/chants.mp3'],
      html5: true,
      loop: true, // Enable built-in looping for seamless looping
      volume: 0.4,
      preload: true,
      onload: function() {
        console.log("Chants audio loaded successfully");
        console.log("Chants audio source:", chantsAudioRef.current._src); // Debug: log the source
        // Ensure it's stopped by default
        chantsAudioRef.current.stop();
      },
      onplay: function() {
        console.log("Chants audio is now playing");
        console.log("Chants audio source:", chantsAudioRef.current._src); // Debug: log the source
      },
      onloaderror: function(id, err) {
        console.error('Chants audio load error:', err);
      },
      onplayerror: function(id, err) {
        console.error('Chants audio play error:', err);
        // Try to unmute and play again
        if (chantsAudioRef.current) {
          chantsAudioRef.current.mute(false);
          setTimeout(() => {
            try {
              const playPromise = chantsAudioRef.current.play();
              // Check if play returns a promise
              if (playPromise && typeof playPromise.then === 'function') {
                playPromise.catch(e => {
                  console.error("Chants audio play retry failed:", e);
                });
              }
              console.log("Chants audio play retry after error");
            } catch (retryError) {
              console.error("Chants audio play retry failed:", retryError);
            }
          }, 100);
        }
      },
      onend: function() {
        // When the audio ends, only log it
        console.log("Chants audio ended");
      }
    });
    
    // Set up user interaction detection
    const handleUserInteraction = () => {
      userInteractedRef.current = true;
      console.log("User interaction detected");
      // Remove event listeners after first interaction
      document.removeEventListener('click', handleUserInteraction);
      document.removeEventListener('touchstart', handleUserInteraction);
      document.removeEventListener('keydown', handleUserInteraction);
    };
    
    // Add event listeners for user interaction
    document.addEventListener('click', handleUserInteraction);
    document.addEventListener('touchstart', handleUserInteraction);
    document.addEventListener('keydown', handleUserInteraction);
    
    return () => {
      console.log("Unloading audio files");
      if (backgroundMusicRef.current) {
        backgroundMusicRef.current.unload();
      }
      if (meditationAudioRef.current) {
        meditationAudioRef.current.unload();
      }
      if (chantsAudioRef.current) {
        chantsAudioRef.current.unload();
      }
      // Remove event listeners
      document.removeEventListener('click', handleUserInteraction);
      document.removeEventListener('touchstart', handleUserInteraction);
      document.removeEventListener('keydown', handleUserInteraction);
      // We don't clear the timer interval here because it should continue running
      // The timer will be cleared when stopMeditation is called
    };
  }, []); // Keep empty dependency array as we only want to initialize once

  // Stop meditation helper (created first to use in startMeditation)
  const stopMeditation = useCallback(() => {
    console.log("stopMeditation called");
    // Stop the meditation audio
    if (meditationAudioRef.current) {
      try {
        meditationAudioRef.current.stop();
        meditationAudioRef.current.seek(0);
      } catch (e) {
        console.log("Error stopping meditation audio:", e);
      }
    }
    
    // Clear any existing timer
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    
    // Reset all timer-related state
    setIsMeditationPlaying(false);
    setTimeRemaining(0); // Reset time remaining to 0
  }, []);

  // Start meditation - COMPLETELY NEW SIMPLIFIED IMPLEMENTATION
  const startMeditation = useCallback((duration) => {
    console.log("Starting meditation with duration:", duration);
    userInteractedRef.current = true;
    
    // Use the passed duration or fallback to meditationDuration
    const actualDuration = duration !== undefined ? duration : meditationDuration;
    
    // Pause all background music physically first
    if (backgroundMusicRef.current) {
      backgroundMusicRef.current.pause();
      backgroundMusicRef.current.stop();
    }
    
    const bgMusic = document.getElementById('bgMusic');
    if (bgMusic) {
      bgMusic.pause();
      bgMusic.currentTime = 0;
      bgMusic.muted = true;
    }
    
    // Start the meditation audio INSTANTLY
    if (meditationAudioRef.current) {
      try {
        meditationAudioRef.current.stop();
        meditationAudioRef.current.seek(0);
        meditationAudioRef.current.mute(false);
        safePlayHowler(meditationAudioRef);
      } catch (error) {
        console.error("Meditation audio play error:", error);
      }
    }
    
    // Set initial state
    setIsMeditationPlaying(true);
    const totalSeconds = actualDuration * 60;
    setTimeRemaining(totalSeconds);
    setMeditationDuration(actualDuration);
    
    // Clear any existing timer
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    
    // Store the start time
    const startTime = Date.now();
    const endTime = startTime + (totalSeconds * 1000);
    
    // Start a simple countdown timer using time calculation
    timerIntervalRef.current = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, Math.floor((endTime - now) / 1000));
      setTimeRemaining(remaining);
      
      // When timer reaches zero, stop everything
      if (remaining <= 0) {
        console.log("Timer finished");
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
        // Stop meditation
        if (meditationAudioRef.current) {
          try {
            meditationAudioRef.current.stop();
          } catch (e) {}
        }
        setIsMeditationPlaying(false);
        setTimeRemaining(0);
        
        // Resume background music only if it was playing previously
        const currentPath = window.location.pathname;
        const isMeditationPage = currentPath.includes('/meditation');
        const isChantsPage = currentPath.includes('/chants');
        
        if (!isMeditationPage && !isChantsPage && userInteractedRef.current && isBackgroundPlaying) {
          safePlayHowler(backgroundMusicRef);
          safePlayHtml5('bgMusic');
        }
      }
    }, 1000);
  }, [meditationDuration, isBackgroundPlaying, safePlayHowler, safePlayHtml5]);
 
  // Toggle for background music
  const toggleBackgroundMusic = useCallback(() => {
    userInteractedRef.current = true;
    
    if (isBackgroundPlaying) {
      // Turn OFF
      setIsBackgroundPlaying(false);
      if (backgroundMusicRef.current) {
        backgroundMusicRef.current.pause();
        backgroundMusicRef.current.stop();
      }
      const bgMusic = document.getElementById('bgMusic');
      if (bgMusic) {
        bgMusic.pause();
        bgMusic.currentTime = 0;
        bgMusic.muted = true;
      }
    } else {
      // Turn ON
      setIsBackgroundPlaying(true);
      const currentPath = window.location.pathname;
      const isMeditation = currentPath.includes('/meditation');
      const isChants = currentPath.includes('/chants');
      
      // Only physically start playback if not on meditation or chants
      if (!isMeditation && !isChants && !isMeditationPlaying && !isChantsPlaying) {
        safePlayHowler(backgroundMusicRef);
        safePlayHtml5('bgMusic');
      }
    }
  }, [isBackgroundPlaying, isMeditationPlaying, isChantsPlaying, safePlayHowler, safePlayHtml5]);

  // Stop chants
  const stopChants = useCallback(() => {
    console.log("stopChants called");
    if (chantsAudioRef.current) {
      try {
        chantsAudioRef.current.stop();
        chantsAudioRef.current.seek(0);
      } catch (e) {
        console.log("Error stopping chants audio:", e);
      }
      console.log("Chants audio stopped");
    }
    
    setIsChantsPlaying(false);
  }, []);

  // Start chants - IMMEDIATE start
  const startChants = useCallback(() => {
    console.log("startChants called");
    userInteractedRef.current = true;
    
    // Stop all background music (HTML5 and Howler.js)
    const bgMusic = document.getElementById('bgMusic');
    if (bgMusic) {
      bgMusic.pause();
      bgMusic.currentTime = 0;
      bgMusic.muted = true;
    }
    
    if (backgroundMusicRef.current) {
      backgroundMusicRef.current.pause();
      backgroundMusicRef.current.stop();
    }
    
    // Also pause any meditation audio that might be playing
    if (meditationAudioRef.current) {
      meditationAudioRef.current.pause();
      meditationAudioRef.current.stop();
    }
    
    // Start the chants audio INSTANTLY
    if (chantsAudioRef.current) {
      try {
        chantsAudioRef.current.stop();
        chantsAudioRef.current.seek(0);
        chantsAudioRef.current.mute(false);
        safePlayHowler(chantsAudioRef);
      } catch (error) {
        console.error("Chants audio play error:", error);
      }
      setIsChantsPlaying(true);
    }
  }, [safePlayHowler]);

  // Handle route changes directly via React Router location to manage all audio
  useEffect(() => {
    const currentPath = location.pathname;
    const isMeditation = currentPath.includes('/meditation');
    const isChants = currentPath.includes('/chants');
    
    console.log("React Router route changed to:", currentPath);

    // If navigated away from meditation page, immediately stop meditation & reset timer
    if (!isMeditation) {
      if (meditationAudioRef.current) {
        try {
          meditationAudioRef.current.stop();
        } catch (e) {
          console.log("Error stopping meditation audio on route change:", e);
        }
      }
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
      setIsMeditationPlaying(false);
      setTimeRemaining(0);
    } else {
      // On meditation page, pause background music physically
      if (backgroundMusicRef.current) {
        try {
          backgroundMusicRef.current.pause();
          backgroundMusicRef.current.stop();
        } catch (e) {}
      }
      const bgMusic = document.getElementById('bgMusic');
      if (bgMusic) {
        bgMusic.pause();
        bgMusic.currentTime = 0;
        bgMusic.muted = true;
      }
    }

    // If navigated away from chants page, immediately stop chants
    if (!isChants) {
      if (chantsAudioRef.current) {
        try {
          chantsAudioRef.current.stop();
          chantsAudioRef.current.seek(0);
        } catch (e) {}
      }
      setIsChantsPlaying(false);
    } else {
      // On chants page, pause background music physically
      if (backgroundMusicRef.current) {
        try {
          backgroundMusicRef.current.pause();
          backgroundMusicRef.current.stop();
        } catch (e) {}
      }
      const bgMusic = document.getElementById('bgMusic');
      if (bgMusic) {
        bgMusic.pause();
        bgMusic.currentTime = 0;
        bgMusic.muted = true;
      }
    }

    // Resume background music on other pages only if user has it enabled
    if (!isMeditation && !isChants && isBackgroundPlaying) {
      safePlayHowler(backgroundMusicRef);
      safePlayHtml5('bgMusic');
    }
  }, [location.pathname, isBackgroundPlaying, safePlayHowler, safePlayHtml5]);
  
  // Text-to-speech function - COMPLETELY REMOVED as per user request
  const speakText = useCallback(() => {
    // Empty function - text-to-speech completely removed
    console.log("Text-to-speech is disabled");
  }, []);

  return (
    <AudioContext.Provider value={{
      // Background music
      isBackgroundPlaying,
      toggleBackgroundMusic,
      
      // Meditation
      isMeditationPlaying,
      startMeditation,
      stopMeditation,
      meditationDuration,
      setMeditationDuration,
      timeRemaining,
      
      // Chants
      isChantsPlaying,
      startChants,
      stopChants,
      
      // Text-to-speech (DISABLED)
      speakText
    }}>
      {children}
    </AudioContext.Provider>
  );
};

export default AudioContext;