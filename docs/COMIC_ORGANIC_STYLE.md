# ToLOVERunner: живий коридор

Траса йде крізь умовний мультяшний орган: теплі коралові складки, сливові тіні, тонкі жилки та темний контур. Поверхня м'яка на вигляд, але рівна для фізики. Три смуги читаються за подвійними краями й теплими пунктирними рисками. Це фантастична інтерпретація, а не анатомічна схема.

Камера позаду героя; об’ємне біле тіло вирізняється на тлі сливових складок, а хвіст хвилею простягається назад. Контактна тінь лежить на доріжці й м’якшає у стрибку. Обличчя спрямоване вперед, а стрибок, ковзання та зміна смуг читаються по силуету й хвосту.

## Орієнтир і фінал

На останніх 200 м у перспективі з’являється тепле жовте яйце з плямками, різнокаліберними очима, одним зубом і здивованим ротом. Під час гри це орієнтир без хітбокса. Після 3 км симуляція зупиняється: камера під'їжджає, герой виходить на середину й пірнає в рот. Окремий екран результатів з'являється після нирка. Кнопка «До результату» пропускає сцену; режим зменшеного руху пропускає її автоматично.

## Чотири силуети мікробів

| Силует | Колір | Дія в зайнятій смузі |
| --- | --- | --- |
| Низький брус із вертикальними конічними шипами | Помаранчевий і жовтий | Перестрибнути |
| Нависла інфузорія з віями | М'ятний | Проковзнути під ним |
| Суцільна стіна паличкоподібних бацил | Фіолетовий | Змінити смугу |
| Мала дріжджова клітина з брунькою | Жовтий | Збити підкатом (+50) або ухилитися |

На початкових 320 м силуети рознесені в просторі, монети ведуть повз них безпечною смугою, а текстових інструкцій на трасі немає. Пізніше діють звичайні правила безпечного маршруту. Колір дублює форму, а не замінює її.

## Жовті дріжджові клітини

Мала жовта дріжджова клітина з'являється на бічній смузі, а потім і в процедурних сегментах. Вона відлітає від підкату на землі, дає +50 очок та продовжує комбо. Підкат не пробиває високі стіни. Це чотири ігрові образи, а не модель справжньої анатомії.

## Playability polish
- Ground slide: a tap lasts at least 280 ms, a downward swipe runs one 500 ms slide, and holding a button stays low for up to 700 ms. Down while airborne fast-falls and queues a slide on landing; it does not grant airborne clearance.
- A tap hops over a low obstacle when timed correctly. Holding jump gives more height; a jump pressed shortly before landing can be buffered even after both jumps were used.
- Mobile jump input is buffered for 150 ms on late descent. A swipe down cuts air time and starts a slide on the landing frame.
- The 60 Hz contact sweep includes travel from render frames without physics ticks. Its range shares the actual virus dimensions and slide clearance; a dash no longer snaps the runner between lanes, and its cooldown and protection freeze on pause.
- A plum fog fades world objects before culling. Dark thin rings, stipple and veins stay behind high-contrast silhouettes. Coins rotate slowly and bob above the road. Jump, slide and dodge cells use distinct object-space surface patterns and show corresponding ink marks on the road. The tail follows the animated body with a continuous tapered cross-section.
- Coins follow a low safe trail with an 8m buffer around hazards in the same lane, including at chunk and lane transitions. Difficulty ramps between individual patterns and alternates between pressure and recovery without removing the clear lane.

## Мікробіом у коміксному стилі

Це вигадана подорож, не анатомічна карта. Тунель нагадує кишку: об’ємні складки, судини, ворсинки на узбіччі, еритроцити в глибині. Імунні спостерігачі з кавою не є перешкодами. Усі декорації залишаються за межами смуг; змінюють силует і колір окруження, але не впливають на фізику.

- Низька вірусна колонія з гострими капсидами: перестрибнути.
- Довгий війчастий мікроорганізм: проскочити під ним, зазор незмінний.
- Високий імунний охоронець із сегментованим ядром: змінити смугу.
- Малий дріжджовий «пампушок»: можна збити підкатом.

Кожен тип має власний ритм руху всередині своїх колізійних меж. Монети залишаються золотими, але замість зірки мають спіраль ДНК. Модель героя отримала міміку для прологу та позначки мембрани на потилиці; яйцеклітина має нерівну оболонку й здивоване обличчя, її рот залишається незмінною ціллю фінального пірнання. Декорації повторюються лише за межами видимості; анімації не наздоганяють пропущений час після повернення у вкладку.
