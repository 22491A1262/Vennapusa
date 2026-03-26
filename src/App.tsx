/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Terminal } from 'lucide-react';

// --- SYSTEM CONSTANTS ---
const GRID_SIZE = 20;
const INITIAL_SNAKE = [{ x: 10, y: 10 }];
const INITIAL_DIRECTION = { x: 0, y: -1 };
const GAME_SPEED = 100; // ms per tick

const TRACKS = [
  { id: '0x01', title: "SYS.INIT_SEQ", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
  { id: '0x02', title: "MEM.LEAK_ERR", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
  { id: '0x03', title: "CORE.DUMP_OK", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" }
];

type Point = { x: number; y: number };

export default function App() {
  // --- SYSTEM STATE ---
  const [systemOnline, setSystemOnline] = useState(false);
  
  // --- SNAKE STATE ---
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [direction, setDirection] = useState<Point>(INITIAL_DIRECTION);
  const [food, setFood] = useState<Point>({ x: 5, y: 5 });
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isTearing, setIsTearing] = useState(false);
  
  const directionRef = useRef(INITIAL_DIRECTION);
  const gameContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!systemOnline) return;
    const triggerTear = () => {
      setIsTearing(true);
      setTimeout(() => setIsTearing(false), 150 + Math.random() * 200);
      setTimeout(triggerTear, 2000 + Math.random() * 5000);
    };
    const timer = setTimeout(triggerTear, 3000);
    return () => clearTimeout(timer);
  }, [systemOnline]);

  // --- AUDIO STATE ---
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentTrackIdx, setCurrentTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);

  // --- AUDIO SUBSYSTEM ---
  useEffect(() => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.play().catch(() => setIsPlaying(false));
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying, currentTrackIdx]);

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.muted = isMuted;
  }, [isMuted]);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setAudioProgress((audioRef.current.currentTime / audioRef.current.duration) * 100);
    }
  };

  const handleTrackEnd = () => {
    setCurrentTrackIdx((prev) => (prev + 1) % TRACKS.length);
  };

  const togglePlay = () => setIsPlaying(!isPlaying);
  const nextTrack = () => setCurrentTrackIdx((prev) => (prev + 1) % TRACKS.length);
  const prevTrack = () => setCurrentTrackIdx((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);

  // --- SNAKE SUBSYSTEM ---
  const generateFood = useCallback((currentSnake: Point[]): Point => {
    let newFood: Point;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
      // eslint-disable-next-line no-loop-func
      const collision = currentSnake.some(segment => segment.x === newFood.x && segment.y === newFood.y);
      if (!collision) break;
    }
    return newFood;
  }, []);

  const resetGame = () => {
    setSnake(INITIAL_SNAKE);
    setDirection(INITIAL_DIRECTION);
    directionRef.current = INITIAL_DIRECTION;
    setScore(0);
    setGameOver(false);
    setIsPaused(false);
    setFood(generateFood(INITIAL_SNAKE));
    if (gameContainerRef.current) gameContainerRef.current.focus();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!systemOnline) return;
      
      // Prevent default scrolling for arrow keys
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (e.key === ' ' && !gameOver) {
        setIsPaused(p => !p);
        return;
      }

      if (gameOver && e.key === 'Enter') {
        resetGame();
        return;
      }

      const { x, y } = directionRef.current;
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          if (y !== 1) directionRef.current = { x: 0, y: -1 };
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          if (y !== -1) directionRef.current = { x: 0, y: 1 };
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          if (x !== 1) directionRef.current = { x: -1, y: 0 };
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          if (x !== -1) directionRef.current = { x: 1, y: 0 };
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [systemOnline, gameOver]);

  useEffect(() => {
    if (!systemOnline || gameOver || isPaused) return;

    const moveSnake = () => {
      setSnake(prevSnake => {
        const head = prevSnake[0];
        const newHead = {
          x: head.x + directionRef.current.x,
          y: head.y + directionRef.current.y
        };

        // Check wall collision
        if (
          newHead.x < 0 ||
          newHead.x >= GRID_SIZE ||
          newHead.y < 0 ||
          newHead.y >= GRID_SIZE
        ) {
          setGameOver(true);
          return prevSnake;
        }

        // Check self collision
        if (prevSnake.some(segment => segment.x === newHead.x && segment.y === newHead.y)) {
          setGameOver(true);
          return prevSnake;
        }

        const newSnake = [newHead, ...prevSnake];

        // Check food collision
        if (newHead.x === food.x && newHead.y === food.y) {
          setScore(s => {
            const newScore = s + 10;
            if (newScore > highScore) setHighScore(newScore);
            return newScore;
          });
          setFood(generateFood(newSnake));
        } else {
          newSnake.pop();
        }

        setDirection(directionRef.current);
        return newSnake;
      });
    };

    const gameLoop = setInterval(moveSnake, GAME_SPEED);
    return () => clearInterval(gameLoop);
  }, [systemOnline, gameOver, isPaused, food, generateFood, highScore]);

  // --- BOOT SEQUENCE ---
  if (!systemOnline) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black text-[#00ffff] font-mono crt-flicker jarring-bg">
        <div className="scanlines"></div>
        <div className="static-noise"></div>
        <div className="text-center glitch-box p-12 bg-[#050505] border-4 border-[#ff00ff] shadow-[0_0_30px_#00ffff]">
          <Terminal className="w-16 h-16 mx-auto mb-6 text-[#00ffff] animate-bounce" />
          <h1 className="text-3xl md:text-5xl mb-8 glitch-text text-[#ff00ff]" data-text="PARASITE_OS_v0.9">PARASITE_OS_v0.9</h1>
          <p className="mb-8 text-xs md:text-sm opacity-90 text-[#00ffff] animate-pulse">WARNING: NEURAL LINK UNSTABLE. AWAITING FLESH_INPUT...</p>
          <button 
            onClick={() => {
              setSystemOnline(true);
              setIsPlaying(true);
              setTimeout(() => gameContainerRef.current?.focus(), 100);
            }}
            className="px-8 py-4 border-2 border-[#ff00ff] bg-[#ff00ff]/10 hover:bg-[#ff00ff] hover:text-black transition-all uppercase text-sm tracking-widest font-bold drop-shadow-[0_0_10px_#ff00ff]"
          >
            [ INJECT_CODE ]
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-[#050505] text-[#00ffff] font-mono flex flex-col items-center justify-center p-4 crt-flicker relative jarring-bg ${isTearing ? 'tear-active' : ''}`}>
      <div className="scanlines"></div>
      <div className="static-noise"></div>

      {/* BACKGROUND AUDIO */}
      <audio 
        ref={audioRef} 
        src={TRACKS[currentTrackIdx].url} 
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleTrackEnd}
      />

      {/* HEADER */}
      <header className="w-full max-w-4xl flex justify-between items-end mb-8 border-b-4 border-[#ff00ff] pb-4 relative z-10">
        <div>
          <h1 className="text-3xl glitch-text text-[#ff00ff] drop-shadow-[0_0_10px_#ff00ff]" data-text="PARASITE_OS">PARASITE_OS</h1>
          <p className="text-xs mt-2 opacity-90 tracking-widest text-[#00ffff] animate-pulse">v0.9 // HOST_COMPROMISED</p>
        </div>
        <div className="text-right flex flex-col items-end" style={{ fontFamily: "'VT323', monospace" }}>
          <div className="flex items-center gap-3 text-3xl md:text-5xl">
            <span className="text-[#00ffff] drop-shadow-[0_0_8px_#00ffff]">DATA_YIELD:</span>
            <span className="text-[#ff00ff] glitch-text drop-shadow-[0_0_8px_#ff00ff]" data-text={score.toString().padStart(4, '0')}>
              {score.toString().padStart(4, '0')}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xl md:text-3xl opacity-80 mt-1">
            <span className="text-[#00ffff] drop-shadow-[0_0_5px_#00ffff]">PEAK_EXTRACTION:</span>
            <span className="text-[#ff00ff] drop-shadow-[0_0_5px_#ff00ff]">{highScore.toString().padStart(4, '0')}</span>
          </div>
        </div>
      </header>

      <main className="flex flex-col md:flex-row gap-8 w-full max-w-4xl relative z-10">
        
        {/* GAME BOARD */}
        <div 
          className="flex-1 flex justify-center"
          ref={gameContainerRef}
          tabIndex={0}
        >
          <div className="glitch-box bg-black p-2 relative">
            <div 
              className="grid bg-[#0a0a0a]" 
              style={{ 
                gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
                width: 'min(100vw - 2rem, 400px)',
                height: 'min(100vw - 2rem, 400px)'
              }}
            >
              {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, i) => {
                const x = i % GRID_SIZE;
                const y = Math.floor(i / GRID_SIZE);
                const isHead = snake[0].x === x && snake[0].y === y;
                const bodyIndex = snake.findIndex((seg, idx) => idx !== 0 && seg.x === x && seg.y === y);
                const isBody = bodyIndex !== -1;
                const isFood = food.x === x && food.y === y;

                return (
                  <div 
                    key={i} 
                    className={`
                      w-full h-full border-[1px] border-[#ff00ff]/20
                      ${isHead ? 'bg-[#00ffff] shadow-[0_0_15px_#00ffff] z-10 scale-110' : ''}
                      ${isBody ? (bodyIndex % 2 === 0 ? 'bg-[#ff00ff] shadow-[0_0_8px_#ff00ff]' : 'bg-[#00ffff] shadow-[0_0_8px_#00ffff]') : ''}
                      ${isFood ? 'bg-[#ff00ff] shadow-[0_0_20px_#ff00ff] animate-ping' : ''}
                    `}
                  />
                );
              })}
            </div>

            {/* OVERLAYS */}
            {gameOver && (
              <div className="absolute inset-0 bg-[#ff00ff]/20 flex flex-col items-center justify-center z-20 backdrop-blur-md border-4 border-[#ff00ff] tear-active">
                <h2 className="text-4xl text-[#00ffff] mb-4 glitch-text drop-shadow-[0_0_10px_#00ffff]" data-text="CRITICAL_CORRUPTION">CRITICAL_CORRUPTION</h2>
                <p className="text-sm mb-8 text-[#ff00ff] font-bold bg-black px-2 py-1">PARASITE_SELF_TERMINATED</p>
                <button 
                  onClick={resetGame}
                  className="px-6 py-3 border-2 border-[#00ffff] bg-black hover:bg-[#00ffff] hover:text-black text-sm font-bold shadow-[0_0_15px_#00ffff] transition-all"
                >
                  [ PURGE_AND_RESTART ]
                </button>
              </div>
            )}
            
            {isPaused && !gameOver && (
              <div className="absolute inset-0 bg-[#00ffff]/10 flex items-center justify-center z-20 backdrop-blur-sm border-2 border-[#00ffff]">
                <h2 className="text-2xl tracking-widest animate-pulse text-[#ff00ff] drop-shadow-[0_0_10px_#ff00ff] bg-black px-4 py-2">TEMPORAL_STASIS_ENGAGED</h2>
              </div>
            )}
          </div>
        </div>

        {/* SIDE PANEL: AUDIO & CONTROLS */}
        <div className="w-full md:w-64 flex flex-col gap-6">
          
          {/* AUDIO PLAYER */}
          <div className="glitch-box p-4 bg-[#0a0a0a] border-2 border-[#ff00ff] shadow-[0_0_15px_#ff00ff]">
            <h3 className="text-xs text-[#00ffff] mb-4 border-b-2 border-[#00ffff] pb-2 font-bold drop-shadow-[0_0_5px_#00ffff]">ACOUSTIC_STIMULUS</h3>
            
            <div className="mb-4">
              <div className="text-[10px] text-[#ff00ff] mb-1">ACTIVE_INJECTION:</div>
              <div className="text-xs truncate animate-pulse text-white bg-[#ff00ff]/20 p-1 border border-[#ff00ff]">{TRACKS[currentTrackIdx].title}</div>
            </div>

            {/* PROGRESS BAR */}
            <div className="h-2 w-full bg-black border border-[#00ffff] mb-4 relative overflow-hidden">
              <div 
                className="absolute top-0 left-0 h-full bg-[#ff00ff] transition-all duration-100 shadow-[0_0_10px_#ff00ff]"
                style={{ width: `${audioProgress}%` }}
              />
            </div>

            {/* CONTROLS */}
            <div className="flex items-center justify-between mt-2">
              <button onClick={prevTrack} className="p-2 text-[#00ffff] hover:text-[#ff00ff] drop-shadow-[0_0_8px_#00ffff] hover:drop-shadow-[0_0_12px_#ff00ff] transition-all">
                <SkipBack size={24} />
              </button>
              <button onClick={togglePlay} className="p-3 text-[#ff00ff] border-2 border-[#ff00ff] drop-shadow-[0_0_10px_#ff00ff] hover:text-[#00ffff] hover:border-[#00ffff] hover:drop-shadow-[0_0_15px_#00ffff] transition-all rounded-sm bg-black">
                {isPlaying ? <Pause size={24} /> : <Play size={24} className="ml-1" />}
              </button>
              <button onClick={nextTrack} className="p-2 text-[#00ffff] hover:text-[#ff00ff] drop-shadow-[0_0_8px_#00ffff] hover:drop-shadow-[0_0_12px_#ff00ff] transition-all">
                <SkipForward size={24} />
              </button>
            </div>

            <div className="mt-4 flex justify-end">
              <button onClick={() => setIsMuted(!isMuted)} className="text-[#00ffff] hover:text-[#ff00ff] transition-colors drop-shadow-[0_0_5px_#00ffff]">
                {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
            </div>
          </div>

          {/* INSTRUCTIONS */}
          <div className="glitch-box p-4 bg-[#0a0a0a] text-[10px] leading-relaxed border-2 border-[#00ffff] shadow-[0_0_15px_#00ffff]">
            <h3 className="text-[#ff00ff] mb-2 border-b-2 border-[#ff00ff] pb-1 font-bold drop-shadow-[0_0_5px_#ff00ff]">NEURAL_PROTOCOLS</h3>
            <ul className="space-y-3 mt-3">
              <li className="flex gap-2"><span className="text-[#00ffff] font-bold">[W,A,S,D]</span> <span className="text-white/80">ALTER VECTOR</span></li>
              <li className="flex gap-2"><span className="text-[#00ffff] font-bold">[SPACE]</span> <span className="text-white/80">HALT SIMULATION</span></li>
              <li className="flex gap-2"><span className="text-[#00ffff] font-bold">[ENTER]</span> <span className="text-white/80">FORCE RESTART</span></li>
            </ul>
          </div>

        </div>
      </main>
    </div>
  );
}
