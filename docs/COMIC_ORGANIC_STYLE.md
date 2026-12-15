# ToLOVERunner: живий коридор

Траса йде крізь умовний мультяшний орган: теплі коралові складки, сливові тіні, тонкі жилки та темний контур. Поверхня м'яка на вигляд, але рівна для фізики. Три смуги читаються за подвійними краями й теплими пунктирними рисками. Це фантастична інтерпретація, а не анатомічна схема.

Камера весь час позаду героя. Обличчя спрямоване вперед, а стрибок, ковзання та зміна смуг читаються по силуету й хвосту.

## Орієнтир і фінал

Від початку в перспективі видно усміхнену яйцеклітину: золотиста оболонка, рожеве ядро, м'яка пульсація і чорний контур. Вона трохи наближається, але завжди залишається не менше ніж за 81 ігрову одиницю. У неї немає хітбокса чи механіки збору. Після 3 км гра фіксує подолану дистанцію, а не зустріч із яйцеклітиною.

## Три силуети вірусів

| Силует | Колір | Дія в зайнятій смузі |
| --- | --- | --- |
| Низьке тіло з короною шипів | Кораловий | Перестрибнути |
| Плаский вірус зі звисаючими відростками | М'ятний | Проковзнути під ним |
| Високий вірус із трьох сегментів | Фіолетовий | Змінити смугу |

На початку ці силуети видно в бічних смугах, щоб навчитися їх впізнавати без обов'язкового зіткнення. Пізніше діють звичайні правила безпечного маршруту. Колір дублює форму, а не замінює її.

## Playability polish
- Ground slide: a tap lasts at least 280 ms, a downward swipe runs one 500 ms slide, and holding a button stays low for up to 700 ms. Down while airborne fast-falls and queues a slide on landing; it does not grant airborne clearance.
- A tap hops over a low obstacle when timed correctly. Holding jump gives more height; a jump pressed shortly before landing can be buffered even after both jumps were used.
- The 60 Hz contact sweep includes travel from render frames without physics ticks. Its range shares the actual virus dimensions and slide clearance; a dash no longer snaps the runner between lanes, and its cooldown and protection freeze on pause.
- Printed wall stipple, layered lobes and split veins fade with distance to avoid flicker. Jump, slide and dodge cells use distinct object-space surface patterns and show corresponding ink marks on the road. The tail follows the animated body with a continuous tapered cross-section.
- Elevated coins reward jumps instead of being collectible from the ground. Difficulty ramps between individual patterns and alternates between pressure and recovery without removing the clear lane.
