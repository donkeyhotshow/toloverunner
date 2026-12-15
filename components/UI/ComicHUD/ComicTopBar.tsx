import React from 'react';
import { useStore } from '../../../store';
import { motion } from 'framer-motion';
import { FEATURE_FLAGS, WIN_DISTANCE } from '../../../constants';
import { GameStatus } from '../../../types';

export const ComicTopBar: React.FC = () => {
    const score = useStore(s => typeof s.score === 'number' ? s.score : 0);
    const lives = useStore(s => typeof s.lives === 'number' ? s.lives : 0);
    const maxLives = useStore(s => (typeof s.maxLives === 'number' && s.maxLives > 0) ? s.maxLives : 3);
    const distance = useStore(s => typeof s.distance === 'number' ? s.distance : 0);
    const elapsed = useStore(s => Math.floor(s.gameClock || 0));
    const progress = Math.min(100, (distance / WIN_DISTANCE) * 100);
    const timeDisplay = `${Math.floor(elapsed / 60).toString().padStart(2, '0')}:${(elapsed % 60).toString().padStart(2, '0')}`;

    const handlePause = () => {
        const game = useStore.getState();
        if (game.status === GameStatus.PLAYING) game.setStatus(GameStatus.PAUSED);
    };

    const inset = FEATURE_FLAGS.HUD_COMPACT_MOBILE ? 8 : 16;
    return (
        <div className="absolute top-0 left-0 right-0 z-[100] pointer-events-none select-none" style={{
            padding: `max(${inset}px, env(safe-area-inset-top)) max(${inset}px, env(safe-area-inset-right)) 0 max(${inset}px, env(safe-area-inset-left))`,
        }}>
            <div className="flex justify-between items-start max-w-[1400px] mx-auto">
                {/* LEFT: Score + Distance (Glass Panels) */}
                <div className="flex flex-col gap-3">
                    {/* Score Panel */}
                    <motion.div 
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="relative min-w-0 sm:min-w-[132px] bg-slate-950/80 backdrop-blur-xl border border-cyan-200/20 px-2 py-2 sm:px-4 sm:py-3 flex items-center gap-3 rounded-2xl shadow-2xl ring-1 ring-white/10"
                    >
                        <span className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-300/15 text-xs font-black tracking-tight text-cyan-200">✦</span>
                        <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-white/60 uppercase tracking-widest leading-none">ОЧКИ</span>
                            <motion.span data-testid="score"
                                key={score}
                                initial={{ scale: 1.2, color: '#fff' }}
                                animate={{ scale: 1, color: '#e2e8f0' }}
                                transition={{ duration: 0.08, ease: "easeOut" }}
                                className="text-2xl font-bold text-slate-200 leading-none tabular-nums tracking-wide"
                            >
                                {score.toLocaleString()}
                            </motion.span>
                        </div>
                    </motion.div>
                    
                    {/* Distance Panel */}
                    <motion.div 
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.1 }}
                        className="relative bg-slate-950/65 backdrop-blur-xl border border-white/10 px-4 py-2 flex items-center gap-3 rounded-xl shadow-xl self-start"
                    >
                        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-200/70">МЕТРИ</span>
                        <motion.span 
                            data-testid="distance"
                            key={Math.floor(distance / 10)}
                            className="text-lg font-medium text-white tabular-nums tracking-wider"
                        >
                            {Math.floor(distance)} м
                        </motion.span>
                    </motion.div>
                </div>

                {/* CENTER: Lives and finish progress */}
                <div className="flex min-w-0 flex-col items-center gap-2">
                <motion.div 
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    data-testid="health"
                    aria-label={`Життя: ${lives} з ${maxLives}`}
                    className="flex items-center gap-1 sm:gap-2 bg-slate-950/80 backdrop-blur-xl border border-rose-200/20 px-2 sm:px-4 py-2 rounded-2xl shadow-2xl"
                >
                    {Array.from({ length: Math.max(1, Math.min(10, maxLives)) }).map((_, i) => (
                        <motion.div
                            key={i}
                            initial={{ scale: 0 }}
                            animate={{ scale: i < lives ? 1 : 0.8 }}
                            transition={{ type: 'spring', bounce: 0.4 }}
                            className={`transition-all duration-300 drop-shadow-md ${i < lives ? 'opacity-100' : 'opacity-20 grayscale'}`}
                            style={{ fontSize: '24px', lineHeight: 1 }}
                        >
                            <span className="block h-2 w-2.5 sm:h-2.5 sm:w-5 rounded-full bg-rose-300 shadow-[0_0_10px_rgba(251,113,133,0.55)]" aria-hidden="true" />
                        </motion.div>
                    ))}
                </motion.div>
                    <div className="w-full max-w-32 rounded-lg border border-white/15 bg-slate-950/85 px-2 py-1.5" role="progressbar" aria-label="До фінішу" aria-valuemin={0} aria-valuemax={WIN_DISTANCE} aria-valuenow={Math.min(WIN_DISTANCE, Math.floor(distance))}>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-slate-700">
                            <div className="h-full bg-gradient-to-r from-cyan-300 to-fuchsia-400 transition-[width]" style={{ width: `${progress}%` }} />
                        </div>
                        <span className="mt-1 block text-center text-[9px] font-bold text-slate-200">ФІНІШ · {WIN_DISTANCE} м</span>
                    </div>
                </div>

                {/* RIGHT: Timer + Pause */}
                <div className="flex items-start gap-1 sm:gap-3">
                    {/* Timer Panel */}
                    <motion.div 
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.15 }}
                        className="relative bg-black/20 backdrop-blur-md border border-white/20 px-2 sm:px-5 py-2 flex items-center gap-1 sm:gap-2 rounded-xl shadow-lg ring-1 ring-white/10"
                    >
                        <span className="hidden sm:inline text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-200/70">ЧАС</span>
                        <span className="text-xl font-medium text-white tabular-nums min-w-[42px] sm:min-w-[60px] text-center">
                            {timeDisplay}
                        </span>
                    </motion.div>
                    
                    {/* Pause button */}
                    <motion.button
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.25 }}
                        whileHover={{ scale: 1.05, backgroundColor: 'rgba(255,255,255,0.3)' }}
                        whileTap={{ scale: 0.95 }}
                        onClick={handlePause}
                        data-testid="pause-button"
                        aria-label="Пауза"
                        className="bg-black/20 backdrop-blur-md border border-white/20 w-12 h-12 flex items-center justify-center text-white rounded-xl shadow-lg transition-colors pointer-events-auto cursor-pointer"
                    >
                        <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" className="drop-shadow-md">
                            <rect x="4" y="3" width="4" height="14" rx="1" />
                            <rect x="12" y="3" width="4" height="14" rx="1" />
                        </svg>
                    </motion.button>
                </div>
            </div>
        </div>
    );
};
