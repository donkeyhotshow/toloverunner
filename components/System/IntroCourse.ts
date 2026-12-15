/** One authored lesson at a time; all obstacles leave a clear bypass. */
export const INTRO_END = 156;

export const INTRO_LESSONS = [
    { kind: 'jump', type: 'OBSTACLE_JUMP', lane: -1, at: 32, lead: 23,
        title: 'Перестрибни шипи', touch: 'Кнопка ↑ або свайп угору', keys: '↑ або пробіл', color: '#ff977e' },
    { kind: 'slide', type: 'OBSTACLE_SLIDE', lane: 1, at: 64, lead: 24,
        title: 'Під навислим вірусом', touch: 'Кнопка ↓ або свайп униз', keys: '↓ або S', color: '#90eace' },
    { kind: 'dodge', type: 'OBSTACLE_DODGE', lane: -1, at: 100, lead: 25,
        title: 'Висока стіна: зміни смугу', touch: 'Кнопки ← → або свайп', keys: '← → або A / D', color: '#ddc9ff' },
    { kind: 'knockout', type: 'BACTERIA_HAPPY', lane: 1, at: 137, lead: 27,
        title: 'Жовту крихітку можна збити', touch: 'Зіткнись із нею в підкаті ↓', keys: 'Зіткнись із нею в підкаті ↓ / S', color: '#ffcb70' },
] as const;

export function introLessonAt(distance: number) {
    return INTRO_LESSONS.find(lesson => distance >= lesson.at - lesson.lead && distance <= lesson.at + 2);
}
