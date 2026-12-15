/** One authored lesson at a time; all obstacles leave a clear bypass. */
export const INTRO_END = 320;

export const INTRO_LESSONS = [
    { kind: 'jump', type: 'OBSTACLE_JUMP', lane: -1, at: 52, lead: 26,
        title: 'Перестрибни шипи', touch: 'Кнопка ↑ або свайп угору', keys: '↑ або пробіл', color: '#ff977e' },
    { kind: 'slide', type: 'OBSTACLE_SLIDE', lane: 1, at: 113, lead: 29,
        title: 'Під навислим вірусом', touch: 'Кнопка ↓ або свайп униз', keys: '↓ або S', color: '#90eace' },
    { kind: 'dodge', type: 'OBSTACLE_DODGE', lane: -1, at: 188, lead: 28,
        title: 'Висока стіна: зміни смугу', touch: 'Кнопки ← → або свайп', keys: '← → або A / D', color: '#ddc9ff' },
    { kind: 'knockout', type: 'BACTERIA_HAPPY', lane: 1, at: 264, lead: 29,
        title: 'Жовті дріжджі можна збити', touch: 'Зіткнись із нею в підкаті ↓', keys: 'Зіткнись із нею в підкаті ↓ / S', color: '#ffcb70' },
] as const;

export function introLessonAt(distance: number) {
    return INTRO_LESSONS.find(lesson => distance >= lesson.at - lesson.lead && distance <= lesson.at + 2);
}
