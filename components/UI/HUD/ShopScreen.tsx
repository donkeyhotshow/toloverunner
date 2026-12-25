import { Heart, Magnet, ArrowLeft, Dna, Gem, Sparkles } from 'lucide-react';
import { useStore } from '../../../store';
import { GameStatus } from '../../../types';
import { SHOP_BALANCE } from '../../../constants';
import { UPGRADE_CATALOG, getUpgradeCost } from '../../../core/endless/UpgradeCatalog';
import { dailyChallengeTracker } from '../../../core/endless/DailyChallengeTracker';
import { achievementTracker } from '../../../core/endless/AchievementTracker';
import { eventBus } from '../../../utils/eventBus';
import { useEffect, useState } from 'react';
import { RunMenuPanel } from './RunMenuPanel';
import { SKIN_CONFIGS } from '../../../core/skins/SkinSystem';

export function ShopScreen() {
    const [, setRevision] = useState(0);
    useEffect(() => {
        const offChallenge = eventBus.on('challenge:updated', () => setRevision(value => value + 1));
        const offAchievement = eventBus.on('achievement:unlocked', () => setRevision(value => value + 1));
        return () => { offChallenge(); offAchievement(); };
    }, []);
    const dailyChallenges = dailyChallengeTracker.getSnapshot();
    const achievements = achievementTracker.getSnapshot();
    const setStatus = useStore(s => s.setStatus);
    const funds = useStore(s => s.genesCollected);
    const maxLives = useStore(s => s.maxLives);
    const magnetLevel = useStore(s => s.magnetLevel);
    const buyItem = useStore(s => s.buyItem);
    const endlessUpgrades = useStore(s => s.endlessUpgrades);
    const buyEndlessUpgrade = useStore(s => s.buyEndlessUpgrade);
    const gems = useStore(s => s.gems);
    const ownedSkins = useStore(s => s.ownedSkins);
    const currentSkin = useStore(s => s.currentSkin);
    const bestScore = useStore(s => s.stats.bestScore);
    const purchaseSkin = useStore(s => s.purchaseSkin);
    const equipSkin = useStore(s => s.equipSkin);
    const items = [
        { id: 'MAX_LIFE', title: 'Додаткове життя', detail: 'Більше життів на старті.', level: maxLives, max: SHOP_BALANCE.maxLives, cost: SHOP_BALANCE.lifeCost, Icon: Heart },
        { id: 'MAGNET_UP', title: 'Сильніший магніт', detail: 'Підбирає бонуси з більшої відстані.', level: magnetLevel, max: SHOP_BALANCE.maxMagnetLevel, cost: SHOP_BALANCE.magnetCost, Icon: Magnet },
    ];
    return <RunMenuPanel testId="shop-screen" title="Лабораторія" kicker="Клітинна майстерня" accent="mint"
        subtitle="Обмінюй гени на постійні покращення.">
        <div className="run-menu-balance">
            <Dna size={19} aria-hidden="true" /><output data-testid="shop-balance" aria-live="polite">{funds} генів</output>
        </div>
        <div className="run-menu-shop">
            {items.map(({ id, title, detail, level, max, cost, Icon }) => (
                <article key={id}>
                    <h3><Icon aria-hidden="true" size={18} />{title}</h3>
                    <p>{detail}</p>
                    <div className="run-menu-buy">
                        <span aria-label={`Рівень ${level} з ${max}`}>{level} / {max}</span>
                        <button type="button" className="run-menu-button" data-tone="primary" data-testid={`buy-${id}`}
                            disabled={level >= max || funds < cost} onClick={() => buyItem(id, cost)}>
                            {level >= max ? 'Максимум' : funds < cost ? `Потрібно ${cost} генів` : `Купити за ${cost}`}
                        </button>
                    </div>
                </article>
            ))}
        </div>
        <h2>Облики персонажа</h2>
        <div className="run-menu-balance"><Gem size={18} aria-hidden="true" /><output data-testid="skin-gem-balance" aria-live="polite">{gems} кристалів</output></div>
        <div className="run-menu-shop" data-testid="skin-shop">
            {Object.values(SKIN_CONFIGS).map(skin => {
                const owned = ownedSkins.includes(skin.id);
                const equipped = currentSkin === skin.id;
                const scoreUnlocked = bestScore >= skin.unlockScore;
                return <article key={skin.id} data-skin={skin.id} data-owned={owned}>
                    <h3><span aria-hidden="true" style={{ display: "inline-block", width: 12, height: 12, borderRadius: 999, marginRight: 7, background: skin.colors.primary, boxShadow: `0 0 8px ${skin.colors.emissive}` }} /><Sparkles size={16} aria-hidden="true" /> {skin.name}</h3>
                    <p>{skin.description}</p>
                    <p>Рекорд для відкриття: {skin.unlockScore} · Ціна: {skin.cost} кристалів</p>
                    <div className="run-menu-buy">
                        {owned ? <button type="button" className="run-menu-button" data-tone="primary"
                            disabled={equipped} onClick={() => equipSkin(skin.id)}>
                            {equipped ? 'Використовується' : 'Обрати'}
                        </button> : <button type="button" className="run-menu-button" data-tone="primary"
                            data-testid={`buy-skin-${skin.id}`}
                            disabled={!scoreUnlocked || gems < skin.cost}
                            onClick={() => { if (purchaseSkin(skin.id, skin.cost)) equipSkin(skin.id); }}>
                            {!scoreUnlocked ? `Потрібен рекорд ${skin.unlockScore}` : gems < skin.cost ? 'Недостатньо кристалів' : `Купити · ${skin.cost}`}
                        </button>}
                    </div>
                </article>;
            })}
        </div>
        <h2>Щоденні випробування</h2>
        <div className="run-menu-shop" data-testid="daily-challenges">
            {dailyChallenges.map(challenge => (
                <article key={challenge.id}>
                    <h3>{challenge.title}</h3>
                    <p>{challenge.progress} / {challenge.target} · нагорода {challenge.rewardGenes} генів</p>
                    <div role="progressbar" aria-label={challenge.title} aria-valuemin={0} aria-valuemax={challenge.target} aria-valuenow={challenge.progress}>
                        <div style={{ width: `${Math.min(100, challenge.progress / challenge.target * 100)}%`, height: 6, background: '#80cdb7' }} />
                    </div>
                    {challenge.completed && <strong>Виконано</strong>}
                </article>
            ))}
        </div>
        <h2>Досягнення</h2>
        <div className="run-menu-shop" data-testid="achievements">
            {achievements.map(item => (
                <article key={item.id} data-unlocked={item.unlocked}>
                    <h3>{item.unlocked ? '✓ ' : '○ '}{item.title}</h3>
                    <p>{item.unlocked ? 'Відкрито' : `Ціль: ${item.target}`}</p>
                </article>
            ))}
        </div>
        <h2>Покращення забігу</h2>
        <div className="run-menu-shop" data-testid="endless-upgrades">
            {UPGRADE_CATALOG.map(item => {
                const level = endlessUpgrades[item.id];
                const cost = getUpgradeCost(item.id, level);
                return <article key={item.id}>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    <div className="run-menu-buy">
                        <span>{level} / {item.maxLevel}</span>
                        <button type="button" className="run-menu-button" data-tone="primary" data-testid={`buy-upgrade-${item.id}`}
                            disabled={cost === 0 || funds < cost || (item.id === 'extraHeart' && maxLives >= 5)}
                            onClick={() => buyEndlessUpgrade(item.id)}>
                            {cost === 0 || (item.id === 'extraHeart' && maxLives >= 5) ? 'Максимум' : funds < cost ? `Потрібно ${cost} генів` : `Купити за ${cost}`}
                        </button>
                    </div>
                </article>;
            })}
        </div>
        <button type="button" className="run-menu-button" data-testid="shop-back" onClick={() => setStatus(GameStatus.MENU)}>
            <ArrowLeft aria-hidden="true" size={18} /> До меню
        </button>
    </RunMenuPanel>;
}
