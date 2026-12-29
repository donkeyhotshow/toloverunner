/**
 * WorldBendingShader - Curvature effect для "загибания" мира
 *
 * Применяет эффект загиба мира вниз по мере удаления от камеры.
 * Используется для скрытия спавна объектов и создания ощущения движения внутри трубы.
 */

import { Material, Color, ShaderMaterial } from 'three';

/** Shader object passed to onBeforeCompile (Three.js internal) */
interface ShaderObject {
    vertexShader: string;
    fragmentShader: string;
    uniforms: Record<string, { value: unknown }>;
}

/** Material с опциональным onBeforeCompile под нашу сигнатуру (базовый Material имеет свою). */
type PatchableMaterial = Material & {
    onBeforeCompile?: (shader: ShaderObject) => void;
    customProgramCacheKey?: () => string;
};

let cachedIsMobile: boolean | null = null;
const getIsMobile = (): boolean => {
    if (cachedIsMobile !== null) return cachedIsMobile;
    if (typeof window === 'undefined') {
        cachedIsMobile = false;
        return cachedIsMobile;
    }
    cachedIsMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
        window.innerWidth < 768;
    return cachedIsMobile;
};

export interface WorldBendingOptions {
    curvature?: number;
    enabled?: boolean;
    halftone?: boolean;
    halftoneScale?: number;
    halftoneFreq?: number;
}

/**
 * Применяет World Bending и Comic Halftone к материалу через onBeforeCompile
 */
export function applyWorldBending(
    material: Material,
    options: WorldBendingOptions = {}
): void {
    const {
        curvature = 0.005,
        enabled = false,
        halftone = false,
        halftoneScale = 0.6,
        halftoneFreq = 60.0
    } = options;

    if (!enabled) return;

    const isMobile = getIsMobile();

    const adaptiveHalftoneScale = isMobile ? halftoneScale * 0.3 : halftoneScale;
    const adaptiveHalftoneFreq = isMobile ? halftoneFreq * 1.5 : halftoneFreq;

    const patchableMaterial = material as PatchableMaterial;

    const onBeforeCompile = (shader: ShaderObject) => {
        applyShaderPatch(shader, curvature, {
            halftone,
            halftoneScale: adaptiveHalftoneScale,
            halftoneFreq: adaptiveHalftoneFreq
        });
    };

    if (!patchableMaterial.onBeforeCompile) {
        patchableMaterial.onBeforeCompile = onBeforeCompile;
    } else {
        const original = patchableMaterial.onBeforeCompile;
        patchableMaterial.onBeforeCompile = (shader: ShaderObject) => {
            original(shader);
            onBeforeCompile(shader);
        };
    }

    // Three.js program cache must change when onBeforeCompile mutates GLSL,
    // otherwise a shared unpatched program can be reused across materials.
    const bendKey = `world-bend-c${curvature}-h${halftone ? 1 : 0}`;
    const priorKey = patchableMaterial.customProgramCacheKey?.bind(patchableMaterial);
    patchableMaterial.customProgramCacheKey = () => {
        const base = priorKey ? String(priorKey()) : '';
        return base ? `${base}|${bendKey}` : bendKey;
    };

    patchableMaterial.needsUpdate = true;
}

function applyShaderPatch(
    shader: ShaderObject,
    curvature: number,
    options: { halftone: boolean; halftoneScale: number; halftoneFreq: number }
): void {
    shader.uniforms.uCurvature = { value: curvature };
    shader.uniforms.uHalftone = { value: options.halftone ? 1 : 0 };
    shader.uniforms.uHalftoneScale = { value: options.halftoneScale };
    shader.uniforms.uHalftoneFreq = { value: options.halftoneFreq };

    shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );
        float distFromCamera = -mvPosition.z;
        mvPosition.y -= distFromCamera * distFromCamera * uCurvature;
        gl_Position = projectionMatrix * mvPosition;
        `
    );

    if (options.halftone) {
        shader.fragmentShader = `
            uniform float uHalftone;
            uniform float uHalftoneScale;
            uniform float uHalftoneFreq;
        ` + shader.fragmentShader;
    }
}

export function createBendingMaterial(color: string, emissive = '#000000', emissiveIntensity = 0): ShaderMaterial {
    return new ShaderMaterial({
        uniforms: {
            uColor: { value: new Color(color) },
            uEmissive: { value: new Color(emissive) },
            uEmissiveIntensity: { value: emissiveIntensity },
            uCurvature: { value: 0 }
        },
        vertexShader: `
            uniform float uCurvature;
            varying vec3 vNormal;
            varying vec3 vViewPosition;

            void main() {
                vNormal = normalize(normalMatrix * normal);
                vec4 worldPos = modelMatrix * vec4(position, 1.0);
                float distFromCamera = worldPos.z - cameraPosition.z;
                worldPos.y -= distFromCamera * distFromCamera * uCurvature;
                vec4 mvPosition = viewMatrix * worldPos;
                vViewPosition = -mvPosition.xyz;
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform vec3 uEmissive;
            uniform float uEmissiveIntensity;
            varying vec3 vNormal;
            varying vec3 vViewPosition;

            void main() {
                vec3 normal = normalize(vNormal);
                vec3 viewDir = normalize(vViewPosition);
                float diffuse = max(dot(normal, vec3(0.0, 0.0, 1.0)), 0.0);
                float rim = 1.0 - max(dot(viewDir, normal), 0.0);
                rim = pow(rim, 3.0);
                vec3 finalColor = uColor * (0.5 + diffuse * 0.5);
                finalColor += uEmissive * uEmissiveIntensity;
                finalColor += vec3(1.0) * rim * 0.2;
                gl_FragColor = vec4(finalColor, 1.0);
            }
        `
    });
}

export default {
    applyWorldBending,
    createBendingMaterial
};
