import { Heart, Magnet, ArrowLeft, Dna } from 'lucide-react';
import { useStore } from '../../../store';
import { GameStatus } from '../../../types';
import { SHOP_BALANCE } from '../../../constants';
import { UPGRADE_CATALOG, getUpgradeCost } from '../../../core/endless/UpgradeCatalog';
import { RunMenuPanel } from './RunMenuPanel';

export function ShopScreen() {
    const setStatus = useStore(s => s.setStatus);
    const funds = useStore(s => s.genesCollected);
    const maxLives = useStore(s => s.maxLives);
    const magnetLevel = useStore(s => s.magnetLevel);
    const buyItem = useStore(s => s.buyItem);
    const endlessUpgrades = useStore(s => s.endlessUpgrades);
    const buyEndlessUpgrade = useStore(s => s.buyEndlessUpgrade);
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
        <h2>Покращення забігу</h2>
        <div className="run-menu-shop">
            {UPGRADE_CATALOG.map(item => {
                const level = endlessUpgrades[item.id];
                const cost = getUpgradeCost(item.id, level);
                return <article key={item.id}>
                    <h3><Dna aria-hidden="true" size={18} />{item.title}</h3>
                    <p>{item.description}</p>
                    <div className="run-menu-buy">
                        <span aria-label={`Рівень ${level} з ${item.maxLevel}`}>{level} / {item.maxLevel}</span>
                        <button type="button" className="run-menu-button" data-tone="primary" data-testid={`buy-upgrade-${item.id}`}
                            disabled={cost === 0 || funds < cost || (item.id === 'extraHeart' && maxLives >= 5)} onClick={() => buyEndlessUpgrade(item.id)}>
                            {cost === 0 ? 'Максимум' : funds < cost ? `Потрібно ${cost} генів` : `Купити за ${cost}`}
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
