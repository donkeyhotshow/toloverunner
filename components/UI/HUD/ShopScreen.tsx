import React from 'react';
import { Heart, Magnet, ArrowLeft } from 'lucide-react';
import { useStore } from '../../../store';
import { GameStatus } from '../../../types';
import { SHOP_BALANCE, UI_LAYERS } from '../../../constants';

export const ShopScreen: React.FC = () => {
    const setStatus = useStore(s => s.setStatus);
    const funds = useStore(s => s.genesCollected);
    const maxLives = useStore(s => s.maxLives);
    const magnetLevel = useStore(s => s.magnetLevel);
    const buyItem = useStore(s => s.buyItem);
    const items = [
        { id: 'MAX_LIFE', title: 'Додаткове життя', detail: 'Більше життів на початку кожного забігу.', level: maxLives, max: SHOP_BALANCE.maxLives, cost: SHOP_BALANCE.lifeCost, Icon: Heart },
        { id: 'MAGNET_UP', title: 'Сильніший магніт', detail: 'Збирай бонуси з більшої відстані, поки діє магніт.', level: magnetLevel, max: SHOP_BALANCE.maxMagnetLevel, cost: SHOP_BALANCE.magnetCost, Icon: Magnet },
    ];
    return (
        <div data-testid="shop-screen" className="absolute inset-0 grid place-items-center bg-[#080716]/90 p-4 backdrop-blur-md pointer-events-auto" style={{ zIndex: UI_LAYERS.MODAL_CONTENT }}>
            <section className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-cyan-300/25 bg-slate-950 p-5 text-slate-50 shadow-2xl sm:p-7" style={{ touchAction: 'pan-y' }} aria-labelledby="shop-title">
                <button type="button" data-testid="shop-back" onClick={() => setStatus(GameStatus.MENU)} className="mb-5 flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm text-cyan-200 hover:bg-cyan-900/50">
                    <ArrowLeft aria-hidden size={18} /> До меню
                </button>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <h2 id="shop-title" className="text-2xl font-black">Лабораторія</h2>
                    <output data-testid="shop-balance" className="rounded-xl bg-cyan-300/10 px-3 py-2 font-semibold text-cyan-200" aria-live="polite">{funds} генів</output>
                </div>
                <p className="mb-4 text-sm text-slate-300">Гени із забігів обмінюй на постійні покращення.</p>
                <div className="grid gap-3">
                    {items.map(({ id, title, detail, level, max, cost, Icon }) => (
                        <article key={id} className="rounded-2xl border border-white/10 p-3">
                            <strong className="flex items-center gap-2"><Icon aria-hidden size={18} className="text-pink-300" />{title}</strong>
                            <p className="my-2 text-sm text-slate-300">{detail}</p>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                              <span>{level} / {max}</span>
                              <button type="button" data-testid={`buy-${id}`} disabled={level >= max || funds < cost}
                                  onClick={() => buyItem(id, cost)}
                                  className="min-h-11 rounded-xl bg-violet-600 px-3 font-bold hover:bg-violet-500 disabled:bg-slate-800 disabled:text-slate-400">
                                  {level >= max ? 'Максимум' : funds < cost ? `Потрібно ${cost} генів` : `Купити за ${cost}`}
                              </button>
                            </div>
                        </article>
                    ))}
                </div>
            </section>
        </div>
    );
};
