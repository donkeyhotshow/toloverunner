# Pickup animation audit

База этапа: `origin/main` SHA `4125ab43f86f9ce87a150bcce3e0dfc94bff7eae`. PR #56 (`feat/hazard-enemy-readability-v2`) остаётся открытым и в эту ветку намеренно не включается.

## Найденные владельцы

`components/World/hooks/useGamePhysics.ts` владеет фактическим сбором, магнитным перемещением и возвратом объекта в `gameObjectPool`. Поле `collecting` используется как короткий таймер перед `active = false`; этот код является gameplay-контуром и в данном PR не меняется. Там же магнит изменяет координаты pickup внутри фиксированного physics substep.

`store/gameplay/speedActions.ts` и `store/gameplay/powerupActions.ts` владеют начислениями монет, событиями `player:collect` и длительностью powerup. `components/Effects/ComicVFX.tsx`, `ComicPopupSystem.tsx` и `components/World/Player.tsx` отвечают за визуальные/аурные акценты после события.

`components/System/GameLoopRunner.tsx` и `useBrowserStability.ts` ограничивают поведение при pause/visibility; `GameObjectPool` отвечает за reset/release. В текущем контуре отдельного визуального lifecycle state machine для pickup нет.

## Риски

Главный риск — разделение физического флага `collecting`, магнитного перемещения и render-only анимации: повторная обработка должна быть идемпотентной, а reset обязан очищать фазу, таймеры и визуальные значения при restart/game over/visibility. Следующий runtime PR должен подключить coordinator через существующий объектный lifecycle, не создавая `Vector3`, `Quaternion`, materials или geometries внутри `useFrame`.

Текущий PR содержит только чистый coordinator и тесты. Он не меняет радиусы подбора, начисления, физические координаты, pool implementation, player или egg finale.
