import { ObjectPool } from '../../core/utils/ObjectPool';
import { GameObject, ObjectType } from '../../types';
import { SAFETY_CONFIG } from '../../constants';

export const gameObjectPool = new ObjectPool<GameObject>(
    () => ({
        id: '',
        type: ObjectType.OBSTACLE,
        position: [0, 0, 0],
        active: false,
        scale: [1, 1, 1]
    }),
    (obj) => {
        obj.id = '';
        obj.active = false;
        obj.position[0] = 0;
        obj.position[1] = 0;
        obj.position[2] = 0;
        if (obj.scale) {
            obj.scale[0] = 1;
            obj.scale[1] = 1;
            obj.scale[2] = 1;
        }
        obj.color = undefined;
        obj.points = undefined;
        obj.properties = undefined;
        obj.obstacleType = undefined;
        obj.mazePatternId = undefined;
        obj.requiredAction = undefined;
        obj.rotationSpeed = undefined;
        obj.height = undefined;
        obj.width = undefined;
        obj.bounced = undefined;
        obj.collecting = undefined;
        obj.jumpBonusGiven = undefined;
    },
    SAFETY_CONFIG.MAX_OBJECTS
);
