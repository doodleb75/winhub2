import { Draggable } from "https://esm.sh/gsap/Draggable";
import { SplitText } from "https://esm.sh/gsap/SplitText";
import { MorphSVGPlugin } from "https://esm.sh/gsap/MorphSVGPlugin";
import { Observer } from "https://esm.sh/gsap/Observer";

import { worksData } from './works-data.js';

if (typeof gsap !== 'undefined') {
    gsap.registerPlugin(Draggable, SplitText, MorphSVGPlugin, Observer);
}

import {
    setupScrollRestoration,
    degToRad,
    runLoaderSequence,
    hideLoaderOnError,
    buildUrl,
    loadCommonUI,
    killAllScrollTriggers,
    disableScrollInteraction,
    enableScrollInteraction
} from './common-utils.js';

import * as THREE from 'https://esm.sh/three@0.160.0';
import { GLTFLoader } from 'https://esm.sh/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OrbitControls } from 'https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'https://esm.sh/three@0.160.0/examples/jsm/controls/TransformControls.js';
import GUI from 'https://esm.sh/lil-gui';

function setViewportHeight() {
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty('--vh', `${vh}px`);
}
window.addEventListener('resize', setViewportHeight);
window.addEventListener('orientationchange', setViewportHeight);
document.addEventListener('DOMContentLoaded', setViewportHeight);

// [설정] 반응형 기준 해상도
const REFERENCE_RES = {
    desktop: 1440,
    mobile: 375
};

// [수정] 사용자 요청 값 적용 (데스크탑 & 모바일 동기화)
const APP_CONFIG = {
    scale: {
        desktop: {
            intro: 136.3,
            hero: 136.3,
            part1: 260.5,
            part2: 260.5,
            part3: 288.1
        },
        mobile: {
            // 데스크탑 비율에 맞춰 축소 (화면 밖으로 나가지 않도록)
            intro: 24.0,
            hero: 24.0,
            part1: 46.0,
            part2: 46.0,
            part3: 50.0
        }
    },
    position: {
        desktop: {
            intro: { x: 0.00, y: -0.50, z: 0.00 },
            hero: { x: 0.00, y: -0.50, z: 0.00 },
            part1: { x: 0.00, y: -0.50, z: 0.00 },
            part2: { x: 0.00, y: -0.50, z: 0.00 },
            part3: { x: -2.72, y: -3.15, z: -27.45 }
        },
        mobile: {
            // 모바일도 동일한 상대 위치 적용
            intro: { x: 0.00, y: -0.50, z: 0.00 },
            hero: { x: 0.00, y: -0.50, z: 0.00 },
            part1: { x: 0.00, y: -0.50, z: 0.00 },
            part2: { x: 0.00, y: -0.50, z: 0.00 },
            part3: { x: -2.72, y: -3.15, z: -27.45 }
        }
    },
    rotation: {
        desktop: {
            intro: { x: 45, y: 900, z: 0 },
            front: { x: 35, y: -18, z: 2 }, // Hero와 동일하게 설정
            hero: { x: 35, y: -18, z: 2 },
            part1: { x: 53, y: 36, z: -56 },
            part2: { x: 53, y: 36, z: -56 },
            part3: { x: 52, y: 29, z: -45 }
        },
        mobile: {
            // 모바일도 데스크탑과 동일한 회전값 적용
            intro: { x: 45, y: 900, z: 0 },
            front: { x: 35, y: -18, z: 2 },
            hero: { x: 35, y: -18, z: 2 },
            part1: { x: 53, y: 36, z: -56 },
            part2: { x: 53, y: 36, z: -56 },
            part3: { x: 52, y: 29, z: -45 }
        }
    },
    cameraSettings: {
        desktop: {
            hero: { z: 17.88, target: { x: 13.12, y: 26.77, z: -4.69 } },
            part1: { z: 20.71, target: { x: -32.53, y: 81.28, z: -55.45 } },
            part2: { z: -143.78, target: { x: -101.73, y: 77.19, z: -45.80 } },
            part3: { z: -50.95, target: { x: -55.72, y: 93.64, z: -73.35 } }
        },
        mobile: {
            // 동일한 카메라 뷰 사용 (스케일로 크기 조정)
            hero: { z: 17.88, target: { x: 13.12, y: 26.77, z: -4.69 } },
            part1: { z: 20.71, target: { x: -32.53, y: 81.28, z: -55.45 } },
            part2: { z: -143.78, target: { x: -101.73, y: 77.19, z: -45.80 } },
            part3: { z: -50.95, target: { x: -55.72, y: 93.64, z: -73.35 } }
        }
    },
    camera: {
        positionZ: -6.39,
        fov: 32,
        rotation: { x: 13, y: 7, z: 0 }
    },
    colors: {
        hero: "#021019",
        part1: "#003566",
        part2: "#005f73",
        part3: "#0a9396"
    },
    lightPositions: {
        hero: { x: 0.85, y: 0.25 },
        part1: { x: 0.15, y: 0.75 },
        part2: { x: 0.85, y: 0.75 },
        part3: { x: 0.5, y: 0.5 }
    }
};

function getResponsiveParams(view, section) {
    const currentWidth = window.innerWidth;
    const baseWidth = REFERENCE_RES[view];

    const ratio = currentWidth / baseWidth;

    const originalScale = (APP_CONFIG.scale[view] && APP_CONFIG.scale[view][section]) !== undefined
        ? APP_CONFIG.scale[view][section] : 1;

    const originalPos = (APP_CONFIG.position[view] && APP_CONFIG.position[view][section])
        || { x: 0, y: 0, z: 0 };

    const originalRot = (APP_CONFIG.rotation[view] && APP_CONFIG.rotation[view][section])
        || { x: 0, y: 0, z: 0 };

    return {
        scale: originalScale * ratio,
        position: {
            x: originalPos.x * ratio,
            y: originalPos.y,
            z: originalPos.z
        },
        rotation: originalRot
    };
}

function generateShaderColors(baseHex) {
    const c1 = new THREE.Color(baseHex);
    const c2 = new THREE.Color(baseHex).offsetHSL(0, 0, 0.15);
    const c3 = new THREE.Color("#4cc9f0");

    return { c1, c2, c3 };
}

let splitComName, splitSubTitles = [], splitHeadlineChars = [];
let splineTimelines = [];
let initialSetupDone = false;
let headlineCharsAnim = null;
let heroHeadlineTriggerEnabled = false;

let backgroundScene, foregroundScene, threeCamera, threeRenderer, shaderMaterial;
let gltfModel, modelContainer;
let cableGroup = null;
let clock = new THREE.Clock();
let mousePos = new THREE.Vector2(0.5, 0.5);
let composer;
let threeControls;
let transformGizmo;

let lastScrollY = 0;
let scrollVelocity = 0;

let currentCameraTarget = new THREE.Vector3(0, 0, 0);

let animationFrameId = null;

let gui;
let debugState = { liveMode: false };
// [수정] 기본 스냅 값을 0으로 변경하여 미세한 조작이 반영되도록 함
let gizmoSnapState = {
    translate: 0,
    rotate: 0
};

if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    ScrollTrigger.config({
        autoRefreshEvents: "visibilitychange,DOMContentLoaded,load,resize"
    });
}

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

// [수정] "기차 잔영(Motion Blur)" 효과를 위한 쉐이더 수정
// 눈이 아픈 번쩍임(Flickering)을 없애고, 세로로 길게 늘어진 빛의 커튼 느낌을 구현
const fragmentShader = `
varying vec2 vUv;
uniform float uTime;
uniform vec2 uMouse;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform vec2 uLightPos;

// Simplex Noise function
vec3 permute(vec3 x){ return mod(((x*34.0)+1.0)*x, 289.0); }
float noise(vec2 v){
    const vec4 C = vec4(0.211324865405187, 0.366025403784439,
    -0.577350269189626, 0.024390243902439);
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod(i, 289.0);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
    m = m*m;
    m = m*m;
    vec3 x = 2.0 * fract(p/41.0) - 1.0;
    return dot(m, x * vec3(dot(x0, vec2(1.0)), dot(x12.xy, vec2(1.0)), dot(x12.zw, vec2(1.0))));
}

void main(){
    vec2 st = vUv;
    
    // 기본 그라디언트 (부드러운 배경)
    float g1 = smoothstep(-0.2, 1.2, st.y); 
    vec3 base = mix(uColor1, uColor2, g1);
    
    // [Motion Blur Effect]
    // Y좌표를 0.1이나 0.05 등을 곱해서 아주 길게 늘어뜨림 (Stretch)
    // X좌표는 3.0~5.0 등을 곱해서 가로 패턴을 만듦
    // uTime을 빼주어 아래로 흐르게 함
    
    // Layer 1: 넓고 느린 잔영
    float n1 = noise(vec2(st.x * 3.0, st.y * 0.1 - uTime * 0.5));
    
    // Layer 2: 얇고 빠른 잔영 (속도감)
    float n2 = noise(vec2(st.x * 8.0, st.y * 0.05 - uTime * 1.2));
    
    // 두 레이어를 부드럽게 합성 (곱하기 연산이나 mix 사용)
    // 0.0 ~ 1.0 사이로 값을 안정화시켜 번쩍임을 방지
    float mixedNoise = smoothstep(0.2, 0.8, n1 * 0.6 + n2 * 0.4);
    
    // 오로라/커튼 느낌을 위한 마스킹
    float alpha = smoothstep(0.0, 1.0, mixedNoise);
    
    // 색상 혼합: 잔영 부분에 하이라이트(uColor3) 적용
    vec3 finalColor = mix(base, uColor3, alpha * 0.3); // 0.3은 잔영의 강도
    
    // 마우스 글로우 (은은하게)
    vec2 lp = uLightPos + (uMouse - 0.5) * 0.1;
    float d = distance(st, lp);
    float glow = pow(1.0 - smoothstep(0.0, 1.0, d), 2.5);
    
    gl_FragColor = vec4(finalColor + (uColor3 * glow * 0.5), 1.0);
}
`;

function onMouseMove(event) {
    mousePos.x = event.clientX / window.innerWidth;
    mousePos.y = 1.0 - (event.clientY / window.innerHeight);
}
window.addEventListener('mousemove', onMouseMove);

function playHeadlineCharsAnimation(animateIn) {
    if (typeof gsap === 'undefined' || typeof SplitText === 'undefined') return;

    const headlineDivs = document.querySelectorAll(".headline div");
    if (headlineDivs.length === 0) return;

    if (splitHeadlineChars.length !== headlineDivs.length ||
        (splitHeadlineChars.length > 0 && (!splitHeadlineChars[0] || !splitHeadlineChars[0].chars || !splitHeadlineChars[0].chars.length))) {
        splitHeadlineChars.forEach(st => st?.revert());
        splitHeadlineChars = [];
        headlineDivs.forEach((divElement) => {
            gsap.set(divElement, { autoAlpha: 1, overflow: 'hidden' });
            try {
                const lineSplit = new SplitText(divElement, { type: "chars", charsClass: "headline-char" });
                if (lineSplit.chars && lineSplit.chars.length > 0) {
                    splitHeadlineChars.push(lineSplit);
                }
            } catch (e) {
                console.error("Error re-splitting headline chars in playHeadlineCharsAnimation:", e);
                gsap.set(divElement, { autoAlpha: 1 });
            }
        });
    }

    if (splitHeadlineChars.length === 0 && headlineDivs.length > 0) {
        headlineDivs.forEach(div => gsap.set(div, { autoAlpha: animateIn ? 1 : 0, xPercent: 0 }));
        gsap.set(".headline div em", { color: animateIn ? "#FFFF00" : "" });
        return;
    }
    if (splitHeadlineChars.length === 0) return;

    if (headlineCharsAnim && headlineCharsAnim.isActive()) {
        headlineCharsAnim.kill();
    }

    gsap.set(headlineDivs, { willChange: 'transform, opacity' });
    headlineCharsAnim = gsap.timeline({
        onComplete: () => gsap.set(headlineDivs, { clearProps: 'will-change' })
    });

    const emElements = document.querySelectorAll(".headline div em");

    if (animateIn) {
        splitHeadlineChars.forEach(lineSplit => {
            if (lineSplit.chars && lineSplit.chars.length > 0) {
                gsap.set(lineSplit.chars, { xPercent: 100, autoAlpha: 0 });
            }
        });
        if (emElements.length > 0) {
            gsap.set(emElements, { clearProps: "color" });
        }

        splitHeadlineChars.forEach((lineSplit, lineIndex) => {
            if (lineSplit.chars && lineSplit.chars.length > 0) {
                headlineCharsAnim.to(lineSplit.chars,
                    { xPercent: 0, autoAlpha: 1, duration: 0.35, stagger: 0.09, ease: "circ.out" },
                    lineIndex * 0.08
                );
            }
        });
        if (emElements.length > 0) {
            headlineCharsAnim.to(emElements, { color: "#FFFF00", duration: 0.25, stagger: 0.04, ease: "power1.inOut" }, ">-0.25");
        }
    } else {
        splitHeadlineChars.slice().reverse().forEach((lineSplit, lineIndex) => {
            if (lineSplit.chars && lineSplit.chars.length > 0) {
                headlineCharsAnim.to(lineSplit.chars,
                    { autoAlpha: 0, xPercent: -100, duration: 0.2, stagger: { each: 0.008, from: "start" }, ease: "power1.in" },
                    lineIndex * 0.03
                );
            }
        });
        if (emElements.length > 0) {
            headlineCharsAnim.set(emElements, { clearProps: "color" }, 0);
        }
    }
}

function setupHeroHeadlineScrollTrigger() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    const heroSection = document.querySelector("#hero");
    if (!heroSection) return;

    ScrollTrigger.create({
        id: 'heroHeadlineScrollTrigger',
        trigger: heroSection,
        start: "top 60%",
        end: "bottom 40%",
        invalidateOnRefresh: true,
        onEnter: () => { if (heroHeadlineTriggerEnabled) playHeadlineCharsAnimation(true); },
        onLeave: () => { if (heroHeadlineTriggerEnabled) playHeadlineCharsAnimation(false); },
        onEnterBack: () => { if (heroHeadlineTriggerEnabled) playHeadlineCharsAnimation(true); },
        onLeaveBack: () => { if (heroHeadlineTriggerEnabled) playHeadlineCharsAnimation(false); },
    });
}

function setupSubTitleAnimation() {
    if (typeof gsap === 'undefined' || typeof SplitText === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    const subTitleElements = document.querySelectorAll(".sub-title");
    if (subTitleElements.length === 0) return;
    splitSubTitles.forEach(splitInstance => splitInstance?.revert());
    splitSubTitles = [];

    subTitleElements.forEach((element, index) => {
        const useSimpleToggle = element.closest('#part2') || element.closest('#part3');
        const textContentForId = element.textContent.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '');
        const triggerIdSuffix = textContentForId || `untitled-${index}`;
        const triggerId = useSimpleToggle ? `subTitleAppearTrigger-simple-${index}` : `subTitleAppearTrigger-${triggerIdSuffix}-${index}`;

        let splitInstance;
        try {
            splitInstance = new SplitText(element, { type: "chars" });
            splitSubTitles.push(splitInstance);
            gsap.set(element, { autoAlpha: 1 });

            if (useSimpleToggle) {
                if (splitInstance.chars && splitInstance.chars.length > 0) {
                    const parentInfo = element.closest('.part2-info, .part3-info');
                    if (parentInfo) gsap.set(parentInfo, { autoAlpha: 1 });

                    ScrollTrigger.create({
                        id: triggerId,
                        trigger: element,
                        start: "top 85%",
                        toggleActions: "play none none reverse",
                        invalidateOnRefresh: true,
                        onEnter: () => gsap.fromTo(splitInstance.chars, { opacity: 0, y: -60 }, { opacity: 1, y: 0, color: '', duration: 0.6, ease: "bounce.out", stagger: 0.08, overwrite: true }),
                        onLeaveBack: () => gsap.to(splitInstance.chars, { opacity: 0, y: -60, duration: 0.3, ease: "power1.in", stagger: { each: 0.04, from: "start" } }),
                    });
                } else {
                    gsap.set(element, { autoAlpha: 1, y: 0 });
                }
            } else {
                ScrollTrigger.create({
                    id: triggerId,
                    trigger: element,
                    start: "top 85%",
                    toggleActions: "restart reverse restart reverse",
                    invalidateOnRefresh: true,
                    onEnter: () => gsap.fromTo(splitInstance.chars, { opacity: 0, y: -60 }, { opacity: 1, y: 0, duration: 0.6, ease: "bounce.out", stagger: 0.08, overwrite: true }),
                    onLeave: () => gsap.to(splitInstance.chars, { opacity: 0, y: 70, duration: 0.3, ease: "power1.in", stagger: { each: 0.04, from: "end" }, overwrite: true }),
                    onEnterBack: () => gsap.fromTo(splitInstance.chars, { opacity: 0, y: -60 }, { opacity: 1, y: 0, duration: 0.6, ease: "bounce.out", stagger: 0.08, overwrite: true }),
                    onLeaveBack: () => gsap.to(splitInstance.chars, { opacity: 0, y: -60, duration: 0.3, ease: "power1.in", stagger: { each: 0.04, from: "start" }, overwrite: true })
                });
            }
        } catch (e) {
            console.error(`Error with SplitText/ScrollTrigger for .sub-title (${triggerId}):`, element, e);
            gsap.set(element, { autoAlpha: 1, y: 0 });
        }
    });
}

function togglePart3Triggers(enable) {
    const idsToToggle = [
        'splineScrollTrigger-part3',
        'barMorphTrigger-part3',
        'outroContentAllTrigger',
        'shaderScrollTrigger-part3'
    ];

    idsToToggle.forEach(id => {
        const trigger = ScrollTrigger.getById(id);
        if (trigger) {
            if (enable && !trigger.enabled) {
                trigger.enable(false);
            } else if (!enable && trigger.enabled) {
                trigger.disable(false);
            }
        }
    });

    ScrollTrigger.getAll().forEach(st => {
        if (st.vars.id && typeof st.vars.id === 'string' && st.vars.id.includes('subTitleAppearTrigger-simple')) {
            if (enable && !st.enabled) {
                st.enable(false);
            } else if (!enable && st.enabled) {
                st.disable(false);
            }
        }
    });
}

function setupWorksHorizontalScroll() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    const pinTargetElement = document.querySelector("#part2 .part2-info");
    const list = document.querySelector("#part2 .works-list");
    if (!pinTargetElement || !list) return;

    const worksSubTitleElement = document.querySelector("#part2 .sub-title");
    let worksTitleTrigger = null;
    if (worksSubTitleElement) {
        worksTitleTrigger = ScrollTrigger.getAll().find(st => st.trigger === worksSubTitleElement);
    }

    const getXAmount = () => (!list || !pinTargetElement || pinTargetElement.offsetWidth === 0) ? 0 : -(list.scrollWidth - pinTargetElement.offsetWidth + 40);
    const getEndAmount = () => (!list || !pinTargetElement || pinTargetElement.offsetWidth === 0) ? "+=0" : "+=" + (list.scrollWidth - pinTargetElement.offsetWidth);

    gsap.to(list, {
        x: getXAmount,
        ease: "none",
        scrollTrigger: {
            id: 'worksHorizontalScrollTrigger',
            trigger: pinTargetElement,
            pin: pinTargetElement,
            pinType: 'fixed',
            start: "center center",
            pinSpacing: true,
            end: getEndAmount,
            anticipatePin: 1,
            scrub: 0.3,
            invalidateOnRefresh: true,
            onRefresh: (self) => {
                if (list) void list.offsetWidth;
                if (pinTargetElement) void pinTargetElement.offsetHeight;
            },
            onEnter: () => {
                if (worksTitleTrigger && worksTitleTrigger.enabled) worksTitleTrigger.disable(false);
                togglePart3Triggers(false);
            },
            onLeave: () => {
                if (worksTitleTrigger && !worksTitleTrigger.enabled) worksTitleTrigger.enable(false);
                togglePart3Triggers(true);
            },
            onEnterBack: () => {
                if (worksTitleTrigger && worksTitleTrigger.enabled) worksTitleTrigger.disable(false);
                togglePart3Triggers(false);
            },
            onLeaveBack: () => {
                if (worksTitleTrigger && !worksTitleTrigger.enabled) worksTitleTrigger.enable(false);
                togglePart3Triggers(true);
            }
        }
    });
}

function setupWorkItemAnimations() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;

    const workItems = gsap.utils.toArray("#part2 .work-item");
    const horizontalScrollTrigger = ScrollTrigger.getById('worksHorizontalScrollTrigger');

    if (!horizontalScrollTrigger || workItems.length === 0) {
        console.warn("setupWorkItemAnimations: Could not find worksHorizontalScrollTrigger. Animations might not work as expected.");
        return;
    }

    workItems.forEach((item, index) => {
        gsap.set(item, { autoAlpha: 0, y: 75, scale: 0.8, rotationZ: -10 });

        ScrollTrigger.create({
            id: `work-item-anim-${index}`,
            trigger: item,
            containerAnimation: horizontalScrollTrigger.animation,
            start: "left 95%",
            toggleActions: "restart pause resume reverse",
            onEnter: self => {
                gsap.set(self.trigger, { willChange: 'transform, opacity' });
                gsap.to(self.trigger, {
                    autoAlpha: 1,
                    y: 0,
                    scale: 1,
                    rotationZ: 0,
                    duration: 0.6,
                    ease: "back.out(1.4)",
                    overwrite: true,
                    onComplete: () => gsap.set(self.trigger, { clearProps: 'will-change' })
                });
            },
            onLeaveBack: self => {
                gsap.set(self.trigger, { willChange: 'transform, opacity' });
                gsap.to(self.trigger, {
                    autoAlpha: 0,
                    y: 75,
                    scale: 0.8,
                    rotationZ: -10,
                    duration: 0.4,
                    ease: "power1.in",
                    overwrite: true,
                    onComplete: () => gsap.set(self.trigger, { clearProps: 'will-change' })
                });
            }
        });
    });
}

function setupHeaderLogoScrollAnimation() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    const headerLogo = document.querySelector("#header-placeholder .com-name-logo");
    if (!headerLogo) return;

    gsap.set(headerLogo, { autoAlpha: 0 });
    ScrollTrigger.create({
        id: 'headerLogoVisibilityTrigger',
        trigger: "#hero",
        start: "top top",
        end: "bottom top",
        invalidateOnRefresh: true,
        onEnter: () => { gsap.to(headerLogo, { autoAlpha: 0, duration: 0.2, ease: "power1.out" }); },
        onLeave: () => { gsap.to(headerLogo, { autoAlpha: 1, duration: 0.2, ease: "power1.in" }); },
        onEnterBack: () => { gsap.to(headerLogo, { autoAlpha: 0, duration: 0.2, ease: "power1.out" }); },
        onLeaveBack: () => { gsap.to(headerLogo, { autoAlpha: 0, duration: 0.2, ease: "power1.out" }); }
    });
}

function updateSceneLights(c1, c3) {
    if (!foregroundScene) return;

    const hemiLight = foregroundScene.getObjectByName("globalHemiLight");
    const rimLightPink = foregroundScene.getObjectByName("rimLightPink");
    const rimLightFill = foregroundScene.getObjectByName("rimLightFill");
    const mainSpotLight = foregroundScene.getObjectByName("mainSpotLight");

    if (hemiLight) {
        hemiLight.groundColor.copy(c1);
        hemiLight.color.copy(c3).multiplyScalar(0.5);
    }

    if (rimLightPink) {
        rimLightPink.color.copy(c3);
    }

    if (rimLightFill) {
        rimLightFill.color.copy(c3).multiplyScalar(0.8);
    }

    if (mainSpotLight) {
        mainSpotLight.color.setHex(0xffffff);
    }
}

function setupShaderScrollAnimation() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined' || !shaderMaterial) return;

    const colorSets = {
        hero: generateShaderColors(APP_CONFIG.colors.hero),
        part1: generateShaderColors(APP_CONFIG.colors.part1),
        part2: generateShaderColors(APP_CONFIG.colors.part2),
        part3: generateShaderColors(APP_CONFIG.colors.part3)
    };
    const lightPos = APP_CONFIG.lightPositions;

    shaderMaterial.uniforms.uColor1.value.copy(colorSets.hero.c1);
    shaderMaterial.uniforms.uColor2.value.copy(colorSets.hero.c2);
    shaderMaterial.uniforms.uColor3.value.copy(colorSets.hero.c3);
    shaderMaterial.uniforms.uLightPos.value.set(lightPos.hero.x, lightPos.hero.y);

    updateSceneLights(colorSets.hero.c1, colorSets.hero.c3);

    const commonScrub = 1.5;

    ScrollTrigger.create({
        id: 'shaderScrollTrigger-part1',
        trigger: "#part1",
        start: "top 80%",
        end: "top 30%",
        scrub: commonScrub,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
            const c1 = new THREE.Color().copy(colorSets.hero.c1).lerp(colorSets.part1.c1, self.progress);
            const c2 = new THREE.Color().copy(colorSets.hero.c2).lerp(colorSets.part1.c2, self.progress);
            const c3 = new THREE.Color().copy(colorSets.hero.c3).lerp(colorSets.part1.c3, self.progress);

            shaderMaterial.uniforms.uColor1.value.copy(c1);
            shaderMaterial.uniforms.uColor2.value.copy(c2);
            shaderMaterial.uniforms.uColor3.value.copy(c3);
            shaderMaterial.uniforms.uLightPos.value.set(
                gsap.utils.interpolate(lightPos.hero.x, lightPos.part1.x, self.progress),
                gsap.utils.interpolate(lightPos.hero.y, lightPos.part1.y, self.progress)
            );

            updateSceneLights(c1, c3);
        }
    });

    ScrollTrigger.create({
        id: 'shaderScrollTrigger-part2',
        trigger: "#part2",
        start: "top 80%",
        end: "top 30%",
        scrub: commonScrub,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
            const c1 = new THREE.Color().copy(colorSets.part1.c1).lerp(colorSets.part2.c1, self.progress);
            const c2 = new THREE.Color().copy(colorSets.part1.c2).lerp(colorSets.part2.c2, self.progress);
            const c3 = new THREE.Color().copy(colorSets.part1.c3).lerp(colorSets.part2.c3, self.progress);

            shaderMaterial.uniforms.uColor1.value.copy(c1);
            shaderMaterial.uniforms.uColor2.value.copy(c2);
            shaderMaterial.uniforms.uColor3.value.copy(c3);
            shaderMaterial.uniforms.uLightPos.value.set(
                gsap.utils.interpolate(lightPos.part1.x, lightPos.part2.x, self.progress),
                gsap.utils.interpolate(lightPos.part1.y, lightPos.part2.y, self.progress)
            );

            updateSceneLights(c1, c3);
        }
    });

    ScrollTrigger.create({
        id: 'shaderScrollTrigger-part3',
        trigger: "#part3",
        start: "top 80%",
        end: "top 30%",
        scrub: commonScrub,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
            const c1 = new THREE.Color().copy(colorSets.part2.c1).lerp(colorSets.part3.c1, self.progress);
            const c2 = new THREE.Color().copy(colorSets.part2.c2).lerp(colorSets.part3.c2, self.progress);
            const c3 = new THREE.Color().copy(colorSets.part2.c3).lerp(colorSets.part3.c3, self.progress);

            shaderMaterial.uniforms.uColor1.value.copy(c1);
            shaderMaterial.uniforms.uColor2.value.copy(c2);
            shaderMaterial.uniforms.uColor3.value.copy(c3);
            shaderMaterial.uniforms.uLightPos.value.set(
                gsap.utils.interpolate(lightPos.part2.x, lightPos.part3.x, self.progress),
                gsap.utils.interpolate(lightPos.part2.y, lightPos.part3.y, self.progress)
            );

            updateSceneLights(c1, c3);
        }
    });
}

function setupGltfScrollAnimations(isDesktopView) {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined' || !modelContainer) return;

    splineTimelines.forEach(tl => tl.kill());
    splineTimelines = [];

    const view = isDesktopView ? 'desktop' : 'mobile';
    const camSettings = APP_CONFIG.cameraSettings[view];

    const updateCameraLookAt = () => {
        if (threeCamera && currentCameraTarget) {
            threeCamera.lookAt(currentCameraTarget);
        }
    };

    const heroParams = getResponsiveParams(view, 'hero');

    const heroTimeline = gsap.timeline({
        scrollTrigger: {
            id: 'splineScrollTrigger-hero',
            trigger: "#hero",
            start: "top top",
            end: "bottom bottom",
            scrub: 0.5,
            invalidateOnRefresh: true,
        }
    });

    heroTimeline.to(modelContainer.position, {
        x: heroParams.position.x, y: heroParams.position.y, z: heroParams.position.z
    }, 0)
        .to(modelContainer.rotation, {
            x: degToRad(heroParams.rotation.x), y: degToRad(heroParams.rotation.y), z: degToRad(heroParams.rotation.z)
        }, 0)
        .to(modelContainer.scale, {
            x: heroParams.scale, y: heroParams.scale, z: heroParams.scale
        }, 0);

    if (camSettings && camSettings.hero) {
        heroTimeline.to(threeCamera.position, { z: camSettings.hero.z }, 0);
        heroTimeline.to(currentCameraTarget, {
            x: camSettings.hero.target.x,
            y: camSettings.hero.target.y,
            z: camSettings.hero.target.z,
            onUpdate: updateCameraLookAt
        }, 0);
    }

    splineTimelines.push(heroTimeline);

    if (document.getElementById('part1')) {
        const part1Params = getResponsiveParams(view, 'part1');

        const part1Timeline = gsap.timeline({
            scrollTrigger: {
                id: 'splineScrollTrigger-part1',
                trigger: "#part1",
                start: "top 70%",
                end: "center bottom",
                scrub: 1,
                invalidateOnRefresh: true,
                onEnter: () => { if (cableGroup) cableGroup.visible = true; },
                onLeaveBack: () => { if (cableGroup) cableGroup.visible = false; }
            }
        });
        part1Timeline.to(modelContainer.position, {
            x: part1Params.position.x, y: part1Params.position.y, z: part1Params.position.z
        }, 0)
            .to(modelContainer.rotation, {
                x: degToRad(part1Params.rotation.x), y: degToRad(part1Params.rotation.y), z: degToRad(part1Params.rotation.z)
            }, 0)
            .to(modelContainer.scale, {
                x: part1Params.scale, y: part1Params.scale, z: part1Params.scale
            }, 0);

        if (camSettings && camSettings.part1) {
            part1Timeline.to(threeCamera.position, { z: camSettings.part1.z }, 0);
            part1Timeline.to(currentCameraTarget, {
                x: camSettings.part1.target.x,
                y: camSettings.part1.target.y,
                z: camSettings.part1.target.z,
                onUpdate: updateCameraLookAt
            }, 0);
        }

        splineTimelines.push(part1Timeline);
    }

    if (document.getElementById('part2')) {
        const part2Params = getResponsiveParams(view, 'part2');

        const part2Timeline = gsap.timeline({
            scrollTrigger: {
                id: 'splineScrollTrigger-part2',
                trigger: "#part2",
                start: "top 85%",
                end: "top 30%",
                scrub: 1,
                invalidateOnRefresh: true,
            }
        });
        part2Timeline.to(modelContainer.position, {
            x: part2Params.position.x, y: part2Params.position.y, z: part2Params.position.z
        }, 0)
            .to(modelContainer.rotation, {
                x: degToRad(part2Params.rotation.x), y: degToRad(part2Params.rotation.y), z: degToRad(part2Params.rotation.z)
            }, 0)
            .to(modelContainer.scale, {
                x: part2Params.scale, y: part2Params.scale, z: part2Params.scale
            }, 0);

        if (camSettings && camSettings.part2) {
            part2Timeline.to(threeCamera.position, { z: camSettings.part2.z }, 0);
            part2Timeline.to(currentCameraTarget, {
                x: camSettings.part2.target.x,
                y: camSettings.part2.target.y,
                z: camSettings.part2.target.z,
                onUpdate: updateCameraLookAt
            }, 0);
        }

        splineTimelines.push(part2Timeline);
    }

    if (document.getElementById('part3')) {
        const part3Params = getResponsiveParams(view, 'part3');

        const part3Timeline = gsap.timeline({
            scrollTrigger: {
                id: 'splineScrollTrigger-part3',
                trigger: "#part3",
                start: "top 30%",
                end: "center bottom",
                scrub: 1,
                invalidateOnRefresh: true,
            }
        });
        part3Timeline.to(modelContainer.position, {
            x: part3Params.position.x, y: part3Params.position.y, z: part3Params.position.z
        }, 0)
            .to(modelContainer.rotation, {
                x: degToRad(part3Params.rotation.x), y: degToRad(part3Params.rotation.y), z: degToRad(part3Params.rotation.z)
            }, 0)
            .to(modelContainer.scale, {
                x: part3Params.scale, y: part3Params.scale, z: part3Params.scale
            }, 0);

        if (camSettings && camSettings.part3) {
            part3Timeline.to(threeCamera.position, { z: camSettings.part3.z }, 0);
            part3Timeline.to(currentCameraTarget, {
                x: camSettings.part3.target.x,
                y: camSettings.part3.target.y,
                z: camSettings.part3.target.z,
                onUpdate: updateCameraLookAt
            }, 0);
        }

        splineTimelines.push(part3Timeline);
    }
}

function setupAdvantageCardAnimations() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    const cards = gsap.utils.toArray("#part1 .advantage-card, #part1 .integrated-value-card");

    cards.forEach((card, index) => {
        gsap.set(card, { autoAlpha: 0, y: 50 });

        ScrollTrigger.create({
            id: `advantageCardTrigger-${index}`,
            trigger: card,
            start: "top 85%",
            end: "bottom 15%",
            invalidateOnRefresh: true,
            onEnter: () => {
                gsap.set(card, { willChange: 'transform, opacity' });
                gsap.to(card, {
                    autoAlpha: 1, y: 0, duration: 0.6, ease: "power2.out", delay: index * 0.1, overwrite: true,
                    onComplete: () => gsap.set(card, { clearProps: 'will-change' })
                });
            },
            onLeave: () => {
                gsap.set(card, { willChange: 'transform, opacity' });
                gsap.to(card, {
                    autoAlpha: 0, y: 50, duration: 0.3, ease: "power1.in", overwrite: true,
                    onComplete: () => gsap.set(card, { clearProps: 'will-change' })
                });
            },
            onEnterBack: () => {
                gsap.set(card, { willChange: 'transform, opacity' });
                gsap.to(card, {
                    autoAlpha: 1, y: 0, duration: 0.6, ease: "power2.out", delay: index * 0.1, overwrite: true,
                    onComplete: () => gsap.set(card, { clearProps: 'will-change' })
                });
            },
            onLeaveBack: () => {
                gsap.set(card, { willChange: 'transform, opacity' });
                gsap.to(card, {
                    autoAlpha: 0, y: 50, duration: 0.3, ease: "power1.in", overwrite: true,
                    onComplete: () => gsap.set(card, { clearProps: 'will-change' })
                });
            }
        });
    });
}

function setupOutroContentAnimation() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    const outroContentContainer = document.querySelector("#part3 .outro-content");
    if (!outroContentContainer) return;

    const part3Info = outroContentContainer.closest('.part3-info');
    if (part3Info) gsap.set(part3Info, { autoAlpha: 1 });

    gsap.set(outroContentContainer, { autoAlpha: 1 });
    const elementsToAnimate = gsap.utils.toArray(outroContentContainer.children);
    if (elementsToAnimate.length === 0) return;
    gsap.set(elementsToAnimate, { autoAlpha: 0, y: 40 });

    ScrollTrigger.create({
        id: `outroContentAllTrigger`,
        trigger: outroContentContainer,
        start: "top 80%",
        invalidateOnRefresh: true,
        toggleActions: "play none none reverse",
        onEnter: () => {
            gsap.set(elementsToAnimate, { willChange: 'transform, opacity' });
            gsap.to(elementsToAnimate, {
                autoAlpha: 1, y: 0, color: '', duration: 0.5, ease: "power2.out", stagger: 0.15,
                onComplete: () => gsap.set(elementsToAnimate, { clearProps: 'will-change' })
            });
        },
        onLeaveBack: () => {
            gsap.set(elementsToAnimate, { willChange: 'transform, opacity' });
            gsap.to(elementsToAnimate, {
                autoAlpha: 0, y: 40, duration: 0.3, ease: "power1.in",
                onComplete: () => gsap.set(elementsToAnimate, { clearProps: 'will-change' })
            });
        },
    });
}

function setupScrollToTopButton() {
    const scrollToTopBtn = document.getElementById("scrollToTopBtn");
    if (!scrollToTopBtn) return;

    window.addEventListener("scroll", () => {
        if (window.scrollY > window.innerHeight / 2) {
            if (!scrollToTopBtn.classList.contains("show")) {
                scrollToTopBtn.classList.add("show");
            }
        } else {
            if (scrollToTopBtn.classList.contains("show")) {
                scrollToTopBtn.classList.remove("show");
            }
        }
    });

    scrollToTopBtn.addEventListener("click", () => {
        const triggers = typeof ScrollTrigger !== 'undefined' ? ScrollTrigger.getAll() : [];
        triggers.forEach(trigger => trigger.disable(true));
        window.scrollTo({ top: 0, behavior: 'auto' });

        if (shaderMaterial) {
            const heroColors = generateShaderColors(APP_CONFIG.colors.hero);
            shaderMaterial.uniforms.uColor1.value.copy(heroColors.c1);
            shaderMaterial.uniforms.uColor2.value.copy(heroColors.c2);
            shaderMaterial.uniforms.uColor3.value.copy(heroColors.c3);
            shaderMaterial.uniforms.uLightPos.value.set(
                APP_CONFIG.lightPositions.hero.x,
                APP_CONFIG.lightPositions.hero.y
            );
            updateSceneLights(heroColors.c1, heroColors.c3);
        }

        const scrollIcon = document.querySelector(".scroll-icon");
        if (scrollIcon) {
            gsap.set(scrollIcon, { autoAlpha: 1 });
        }
        const headerLogo = document.querySelector("#header-placeholder .com-name-logo");
        if (headerLogo) {
            gsap.set(headerLogo, { autoAlpha: 0 });
        }

        setTimeout(() => {
            triggers.forEach(trigger => trigger.enable());
            if (typeof ScrollTrigger !== 'undefined') {
                ScrollTrigger.refresh(true);
            }
        }, 100);
    });
}

function setupScrollIconAnimation() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    const scrollIcon = document.querySelector(".scroll-icon");
    if (!scrollIcon) return;

    const existingTrigger = ScrollTrigger.getById('scrollIconVisibilityTrigger');
    if (existingTrigger) {
        existingTrigger.kill();
    }
    ScrollTrigger.create({
        id: 'scrollIconVisibilityTrigger',
        trigger: document.body,
        start: 1,
        end: "max",
        invalidateOnRefresh: true,
        onEnter: () => gsap.to(scrollIcon, { autoAlpha: 0, duration: 0.2 }),
        onLeaveBack: () => gsap.to(scrollIcon, { autoAlpha: 1, duration: 0.2 }),
    });
}

function populateWorksList() {
    const worksListContainer = document.querySelector("#part2 .works-list");
    if (!worksListContainer) {
        console.error("populateWorksList: .works-list element not found.");
        return;
    }
    worksListContainer.innerHTML = '';
    worksData.forEach(work => {
        const listItem = document.createElement('li');
        listItem.classList.add('work-item');

        const link = document.createElement('a');
        link.href = buildUrl(`/page/works_details/works-detail.html?id=${work.id}`);
        link.setAttribute('aria-label', `View Project ${work.title}`);

        const thumbnailDiv = document.createElement('div');
        thumbnailDiv.classList.add('work-item-thumbnail');
        const thumbnailImg = document.createElement('img');
        thumbnailImg.src = buildUrl(work.listImage);
        thumbnailImg.alt = `[프로젝트 ${work.title} 썸네일]`;
        thumbnailImg.onerror = function () {
            this.onerror = null;
            this.src = `https://placehold.co/600x450/cccccc/333333?text=Image+Not+Found`;
        };
        thumbnailDiv.appendChild(thumbnailImg);

        const captionDiv = document.createElement('div');
        captionDiv.classList.add('work-item-caption');
        const titleHeading = document.createElement('h3');
        titleHeading.textContent = work.title;
        const serviceParagraph = document.createElement('p');
        serviceParagraph.textContent = work.service.split('・')[0];
        captionDiv.appendChild(titleHeading);
        captionDiv.appendChild(serviceParagraph);

        link.appendChild(thumbnailDiv);
        link.appendChild(captionDiv);
        listItem.appendChild(link);

        worksListContainer.appendChild(listItem);
    });
}

function initThreeScene() {
    return new Promise((resolve, reject) => {
        const canvas = document.getElementById("canvas3d");
        if (!canvas) return reject(new Error("Canvas element #canvas3d not found."));

        foregroundScene = new THREE.Scene();
        backgroundScene = new THREE.Scene();

        const isDesktopView = window.innerWidth >= 768;
        const view = isDesktopView ? 'desktop' : 'mobile';
        const initCamSettings = APP_CONFIG.cameraSettings[view] && APP_CONFIG.cameraSettings[view].hero
            ? APP_CONFIG.cameraSettings[view].hero
            : { z: -5, target: { x: 0, y: 0, z: 0 } };

        threeCamera = new THREE.PerspectiveCamera(APP_CONFIG.camera.fov, window.innerWidth / window.innerHeight, 0.1, 1000);
        threeCamera.position.z = initCamSettings.z;

        currentCameraTarget.set(initCamSettings.target.x, initCamSettings.target.y, initCamSettings.target.z);
        threeCamera.lookAt(currentCameraTarget);

        threeRenderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
        threeRenderer.setSize(window.innerWidth, window.innerHeight);
        threeRenderer.setPixelRatio(window.devicePixelRatio);
        threeRenderer.setClearColor(0x000000, 0);

        // [추가] 톤 매핑 적용 (색상 타는 현상 방지)
        threeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        threeRenderer.toneMappingExposure = 1.0;

        threeControls = new OrbitControls(threeCamera, threeRenderer.domElement);
        threeControls.enableDamping = true;
        threeControls.dampingFactor = 0.05;
        threeControls.enableZoom = true;
        threeControls.enablePan = true;
        threeControls.panKey = 'Space';
        threeControls.enableRotate = true;
        threeControls.minDistance = 1;
        threeControls.maxDistance = 100;
        threeControls.target.copy(currentCameraTarget);
        threeControls.enabled = false;

        const initialColors = generateShaderColors(APP_CONFIG.colors.hero);
        const initialLightPos = APP_CONFIG.lightPositions.hero;

        shaderMaterial = new THREE.ShaderMaterial({
            vertexShader: vertexShader,
            fragmentShader: fragmentShader,
            uniforms: {
                uTime: { value: 0.0 },
                uMouse: { value: new THREE.Vector2(0.5, 0.5) },
                uColor1: { value: initialColors.c1 },
                uColor2: { value: initialColors.c2 },
                uColor3: { value: initialColors.c3 },
                uLightPos: { value: new THREE.Vector2(initialLightPos.x, initialLightPos.y) }
            },
            depthWrite: false
        });

        const shaderGeometry = new THREE.PlaneGeometry(2, 2);
        const shaderPlane = new THREE.Mesh(shaderGeometry, shaderMaterial);
        shaderPlane.renderOrder = -1;
        shaderPlane.position.z = -10;

        shaderPlane.frustumCulled = false;

        backgroundScene.add(shaderPlane);

        const globalHemiLight = new THREE.HemisphereLight(initialColors.c1, initialColors.c3, 0.5);
        globalHemiLight.position.set(0, 0, 10);
        globalHemiLight.name = "globalHemiLight";
        foregroundScene.add(globalHemiLight);

        const ambientLight = new THREE.AmbientLight(APP_CONFIG.colors.hero, 0.2);
        foregroundScene.add(ambientLight);

        const rimLightPink = new THREE.DirectionalLight(initialColors.c3, 5.0);
        rimLightPink.position.set(5, 1, -5);
        rimLightPink.target.position.set(0, 0, 0);
        rimLightPink.name = "rimLightPink";
        foregroundScene.add(rimLightPink);
        foregroundScene.add(rimLightPink.target);

        const mainSpotLight = new THREE.SpotLight(0xffffff, 10.0);
        mainSpotLight.position.set(5, 3, -5);
        mainSpotLight.penumbra = 0.5;
        mainSpotLight.target.position.set(0, 0, 0);
        mainSpotLight.name = "mainSpotLight";
        foregroundScene.add(mainSpotLight);
        foregroundScene.add(mainSpotLight.target);

        const rimLightFill = new THREE.DirectionalLight(initialColors.c3, 1.5);
        rimLightFill.position.set(-5, 0, -2);
        rimLightFill.target.position.set(0, 0, 0);
        rimLightFill.name = "rimLightFill";
        foregroundScene.add(rimLightFill);
        foregroundScene.add(rimLightFill.target);

        modelContainer = new THREE.Group();
        foregroundScene.add(modelContainer);

        transformGizmo = new TransformControls(threeCamera, threeRenderer.domElement);
        transformGizmo.visible = false;
        transformGizmo.attach(modelContainer);
        foregroundScene.add(transformGizmo);

        transformGizmo.addEventListener('dragging-changed', function (event) {
            if (threeControls.enabled) {
                threeControls.enableRotate = !event.value;
            }
        });

        transformGizmo.addEventListener('change', () => {
            if (debugState.liveMode) {
                if (transformGizmo.mode === 'translate' && gizmoSnapState.translate > 0) {
                    modelContainer.position.set(
                        Math.round(modelContainer.position.x / gizmoSnapState.translate) * gizmoSnapState.translate,
                        Math.round(modelContainer.position.y / gizmoSnapState.translate) * gizmoSnapState.translate,
                        Math.round(modelContainer.position.z / gizmoSnapState.translate) * gizmoSnapState.translate
                    );
                }
                if (transformGizmo.mode === 'rotate' && gizmoSnapState.rotate > 0) {
                    const snapAngle = degToRad(gizmoSnapState.rotate);
                    modelContainer.rotation.set(
                        Math.round(modelContainer.rotation.x / snapAngle) * snapAngle,
                        Math.round(modelContainer.rotation.y / snapAngle) * snapAngle,
                        Math.round(modelContainer.rotation.z / snapAngle) * snapAngle
                    );
                }
                // [수정] Scale 조절 시 비례 유지 (Uniform Scaling) - 모든 축/면 대응
                if (transformGizmo.mode === 'scale') {
                    const axis = transformGizmo.axis;
                    const s = modelContainer.scale;

                    // axis 값이 null일 수 있으므로 체크
                    if (axis) {
                        let uniformVal = s.x; // 기본값 X

                        // 조작 중인 축이 포함된 값을 기준값으로 설정
                        // X축이 포함되어 있다면 X값을 기준 (X, XY, XZ, XYZ)
                        if (axis.indexOf('X') !== -1) {
                            uniformVal = s.x;
                        }
                        // X는 없고 Y가 포함되어 있다면 Y값을 기준 (Y, YZ)
                        else if (axis.indexOf('Y') !== -1) {
                            uniformVal = s.y;
                        }
                        // Z만 있다면 Z값을 기준 (Z)
                        else if (axis.indexOf('Z') !== -1) {
                            uniformVal = s.z;
                        }

                        // 모든 축을 기준값으로 통일
                        s.set(uniformVal, uniformVal, uniformVal);
                    }
                }
            }
        });


        const loader = new GLTFLoader();
        loader.load(
            'assets/images/win_modem_modeling.gltf',
            (gltf) => {
                gltfModel = gltf.scene;

                const slickMaterial = new THREE.MeshStandardMaterial({
                    color: 0x111111,
                    metalness: 0.8,
                    roughness: 0.2,
                    envMapIntensity: 1.5
                });

                const cableMaterial = new THREE.MeshStandardMaterial({
                    color: 0x050505,
                    metalness: 0.3,
                    roughness: 0.8,
                });

                cableGroup = gltfModel.getObjectByName('cable');

                gltfModel.traverse((child) => {
                    if (child.isMesh) {
                        let isCablePart = false;
                        let parent = child.parent;

                        while (parent) {
                            if (parent.name === 'cable') {
                                isCablePart = true;
                                break;
                            }
                            parent = parent.parent;
                        }

                        if (isCablePart) {
                            child.material = cableMaterial;
                        } else {
                            child.material = slickMaterial;
                        }

                        child.renderOrder = 0;
                    }
                });

                const box = new THREE.Box3().setFromObject(gltfModel);
                const size = box.getSize(new THREE.Vector3());
                const center = box.getCenter(new THREE.Vector3());

                const maxDim = Math.max(size.x, size.y, size.z);

                const scale = 1.0 / maxDim;
                gltfModel.scale.set(scale, scale, scale);

                box.setFromObject(gltfModel);
                box.getCenter(center);
                gltfModel.position.sub(center);

                modelContainer.add(gltfModel);

                // [수정] 텍스트 인트로 동안에는 모델을 숨겨둠 (쉐이더 배경만 보이게)
                modelContainer.visible = false;

                const isDesktopView = window.innerWidth >= 768;
                const view = isDesktopView ? 'desktop' : 'mobile';

                // [수정] introParams 사용 시 에러가 나지 않도록 getResponsiveParams 안전장치 사용
                const introParams = getResponsiveParams(view, 'intro');

                const introRot = APP_CONFIG.rotation[view].intro;
                modelContainer.position.set(introParams.position.x, introParams.position.y, introParams.position.z);
                modelContainer.rotation.set(degToRad(introRot.x), degToRad(introRot.y), degToRad(introRot.z));
                modelContainer.scale.set(introParams.scale, introParams.scale, introParams.scale);

                composer = new EffectComposer(threeRenderer);

                composer.addPass(new RenderPass(backgroundScene, threeCamera));

                const foregroundPass = new RenderPass(foregroundScene, threeCamera);
                foregroundPass.clear = false;
                composer.addPass(foregroundPass);

                const bloomPass = new UnrealBloomPass(
                    new THREE.Vector2(window.innerWidth, window.innerHeight),
                    1.5,
                    0.4,
                    0.85
                );
                composer.addPass(bloomPass);

                resolve();
            },
            undefined,
            (error) => {
                console.error("GLTF model error:", error);
                reject(error);
            }
        );

        window.addEventListener('resize', onThreeSceneResize);
    });
}

function onThreeSceneResize() {
    if (!threeCamera || !threeRenderer) return;

    threeCamera.aspect = window.innerWidth / window.innerHeight;
    threeCamera.updateProjectionMatrix();
    threeRenderer.setSize(window.innerWidth, window.innerHeight);

    if (composer) {
        composer.setSize(window.innerWidth, window.innerHeight);
    }
}

function animateThreeScene() {
    if (!threeRenderer || !foregroundScene || !threeCamera) return;

    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    animationFrameId = requestAnimationFrame(animateThreeScene);

    const delta = clock.getDelta();

    if (threeControls.enabled) {
        threeControls.update();
        currentCameraTarget.copy(threeControls.target);
    }

    // [추가] 스크롤 속도 계산 (가속도 효과)
    const currentScrollY = window.scrollY;
    const scrollDelta = Math.abs(currentScrollY - lastScrollY);
    // 부드러운 감속을 위해 선형 보간(Lerp) 사용
    const targetVelocity = scrollDelta * 0.1;
    scrollVelocity += (targetVelocity - scrollVelocity) * 0.1;

    lastScrollY = currentScrollY;

    if (shaderMaterial) {
        // 기본 시간에 스크롤 속도에 비례한 값을 더해 "휘리릭" 효과 구현
        shaderMaterial.uniforms.uTime.value += delta + (scrollVelocity * 0.2);
        shaderMaterial.uniforms.uMouse.value.lerp(mousePos, 0.05);
    }

    if (composer) {
        composer.render();
    } else {
        threeRenderer.render(foregroundScene, threeCamera);
    }
}


async function initializeHeavyAssets() {
    try {
        const splineCanvas = document.getElementById("canvas3d");
        if (splineCanvas) gsap.set(splineCanvas, { autoAlpha: 0 });

        await initThreeScene();

        // [수정] 텍스트 애니메이션 중에도 쉐이더가 움직여야 하므로 즉시 루프 시작
        animateThreeScene();

    } catch (error) {
        console.error("Error initializing heavy assets (Three.js):", error);
        return Promise.reject(error);
    }
}

function onHeroIntroComplete() {
    if (modelContainer) modelContainer.visible = true;

    if (!initialSetupDone) {
        setupResponsiveScrollTriggers();
        initialSetupDone = true;
    }

    enableScrollInteraction();

    const menuIcon = document.querySelector(".menu-icon");
    if (menuIcon) gsap.to(menuIcon, { duration: 0.8, autoAlpha: 1, ease: "power2.out" });

    const scrollIcon = document.querySelector(".scroll-icon");
    if (scrollIcon) gsap.to(scrollIcon, { duration: 0.8, autoAlpha: 1, ease: "power2.out" });

    if (typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.refresh(true);
    }

    gsap.delayedCall(0.1, () => {
        heroHeadlineTriggerEnabled = true;
    });

    setupDebugControls();
}

function playGltfIntroAnimation() {
    const splineCanvas = document.getElementById("canvas3d");
    if (!splineCanvas || !modelContainer) {
        onHeroIntroComplete();
        return;
    }

    if (cableGroup) cableGroup.visible = false;

    const isDesktopView = window.innerWidth >= 768;
    const view = isDesktopView ? 'desktop' : 'mobile';

    // [수정] 반응형 파라미터 사용
    const heroParams = getResponsiveParams(view, 'hero');
    const rot = APP_CONFIG.rotation[view].front;
    const camSettings = APP_CONFIG.cameraSettings[view].hero;

    const introTl = gsap.timeline({
        onComplete: onHeroIntroComplete
    });

    // [수정] 모델 등장을 위해 visible true로 설정
    introTl.set(modelContainer, { visible: true }, 0);

    introTl.to(splineCanvas, { autoAlpha: 1, duration: 1 }, 0);

    introTl.to(modelContainer.scale, {
        x: heroParams.scale,
        y: heroParams.scale,
        z: heroParams.scale,
        duration: 1.5,
        ease: "power3.out"
    }, "<+0.1");

    introTl.to(modelContainer.rotation, {
        x: degToRad(rot.x),
        y: degToRad(rot.y),
        z: degToRad(rot.z),
        duration: 1.5,
        ease: "power3.out"
    }, "<");

    introTl.to(modelContainer.position, {
        x: heroParams.position.x,
        y: heroParams.position.y,
        z: heroParams.position.z,
        duration: 1.5,
        ease: "power3.out"
    }, "<");

    if (camSettings) {
        introTl.to(threeCamera.position, {
            z: camSettings.z,
            duration: 1.5,
            ease: "power3.out"
        }, "<");

        introTl.to(currentCameraTarget, {
            x: camSettings.target.x,
            y: camSettings.target.y,
            z: camSettings.target.z,
            duration: 1.5,
            ease: "power3.out",
            onUpdate: () => threeCamera.lookAt(currentCameraTarget)
        }, "<");
    }
}


async function runMainPageSequence() {
    const heavyAssetsPromise = initializeHeavyAssets();
    const fontsPromise = document.fonts.ready;

    await runLoaderSequence('.part-container');

    // [수정] 로더가 끝나자마자 쉐이더 배경 페이드인 (텍스트 뒤에 보이게)
    const splineCanvas = document.getElementById("canvas3d");
    if (splineCanvas) {
        gsap.to(splineCanvas, { autoAlpha: 1, duration: 1.5, ease: "power2.out" });
    }

    const comNameElement = document.querySelector(".com-name-ani");
    const heroTextBlock = document.querySelector('.hero-text-block');

    if (!comNameElement || !heroTextBlock) {
        console.error("Missing critical hero text elements for intro animation.");
        onLightIntroComplete(heavyAssetsPromise);
        return;
    }

    try {
        await Promise.all([heavyAssetsPromise, fontsPromise]);
    } catch (error) {
        console.error("Failed to await heavy assets or fonts, proceeding anyway...", error);
    }

    gsap.set(comNameElement, { autoAlpha: 0 });
    gsap.set(".headline", { autoAlpha: 0 });
    gsap.set(".headline div", { autoAlpha: 0 });

    const masterIntroTimeline = gsap.timeline({ onComplete: onLightIntroComplete, onCompleteParams: [heavyAssetsPromise] });

    if (comNameElement.parentNode !== heroTextBlock) {
        heroTextBlock.prepend(comNameElement);
    }
    gsap.set(comNameElement, {
        position: 'absolute',
        top: 0,
        left: 0,
        transform: 'translateY(-100%)',
        autoAlpha: 1
    });

    let finalPositions = [];
    let tempSplit;
    try {
        tempSplit = new SplitText(comNameElement, { type: 'chars' });
        if (tempSplit.chars) {
            finalPositions = tempSplit.chars.map(char => {
                const rect = char.getBoundingClientRect();
                return { x: rect.left, y: rect.top };
            });
        }
        tempSplit.revert();
    } catch (e) {
        console.error("Failed to split text for measurement:", e);
    }
    gsap.set(comNameElement, { autoAlpha: 0 });

    gsap.set(comNameElement, {
        position: 'fixed',
        top: '50%',
        left: '50%',
        xPercent: -50,
        yPercent: -50,
        transform: 'none',
        autoAlpha: 1
    });
    try {
        splitComName = new SplitText(comNameElement, { type: "chars", position: "absolute" });
    } catch (e) {
        splitComName = null;
        console.error("Failed to split text for animation:", e);
    }

    gsap.set(comNameElement, { willChange: 'transform, opacity' });

    if (splitComName && splitComName.chars && finalPositions.length === splitComName.chars.length) {
        masterIntroTimeline.from(splitComName.chars, {
            y: -50,
            opacity: 0,
            duration: 0.8,
            ease: 'back.out(2)',
            stagger: 0.1
        });

        masterIntroTimeline.to(splitComName.chars, {
            duration: 1.2,
            x: (i, el) => finalPositions[i].x - el.getBoundingClientRect().left,
            y: (i, el) => finalPositions[i].y - el.getBoundingClientRect().top,
            ease: 'power3.inOut',
            stagger: 0.06
        }, "+=0.02");

        masterIntroTimeline.call(() => {
            if (splitComName) {
                splitComName.revert();
                splitComName = null;
                gsap.set(comNameElement, {
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    transform: 'translateY(-100%)',
                    autoAlpha: 1
                });
            }
        });
    } else {
        masterIntroTimeline.to(comNameElement, { autoAlpha: 1, duration: 1 });
    }

    masterIntroTimeline.call(() => {
        gsap.set(comNameElement, { clearProps: 'will-change' });
    }, null, ">");

    const headlineStartTime = ">-0.2";
    masterIntroTimeline
        .set(".headline", { autoAlpha: 1 }, headlineStartTime)
        .from(".headline", { xPercent: -100, duration: 0.8, ease: "power3.out" }, "<")
        .addLabel("startHeadlineChars", ">-0.2");

    const headlineDivs = document.querySelectorAll(".headline div");
    if (headlineDivs.length > 0) {
        gsap.set(headlineDivs, { willChange: 'transform, opacity' });

        splitHeadlineChars.forEach(st => st?.revert());
        splitHeadlineChars = [];
        headlineDivs.forEach((divElement) => {
            gsap.set(divElement, { autoAlpha: 1, overflow: 'hidden' });
            try {
                const lineSplit = new SplitText(divElement, { type: "chars", charsClass: "headline-char" });
                if (lineSplit.chars && lineSplit.chars.length > 0) {
                    splitHeadlineChars.push(lineSplit);
                }
            } catch (e) {
                console.error("Error splitting headline chars in intro:", e);
            }
        });

        splitHeadlineChars.forEach((lineSplit, lineIndex) => {
            if (lineSplit.chars && lineSplit.chars.length > 0) {
                gsap.set(lineSplit.chars, { xPercent: 100, autoAlpha: 0 });
                masterIntroTimeline.to(lineSplit.chars,
                    { xPercent: 0, autoAlpha: 1, duration: 0.6, stagger: 0.1, ease: "circ.out" },
                    `startHeadlineChars+=${lineIndex * 0.48}`
                );
            }
        });
        const emElements = document.querySelectorAll(".headline div em");
        if (emElements.length > 0) {
            gsap.set(emElements, { clearProps: "color" });
            masterIntroTimeline.to(emElements, { color: "#FFFF00", duration: 0.3, stagger: 0.05, ease: "power1.inOut" }, ">-0.2");
        }

        masterIntroTimeline.call(() => gsap.set(headlineDivs, { clearProps: 'will-change' }), null, ">");
    }
}

async function onLightIntroComplete(heavyAssetsPromise) {
    window.scrollTo(0, 0);

    try {
        await Promise.all([heavyAssetsPromise, document.fonts.ready]);

        // [수정] 이미 initializeHeavyAssets에서 루프를 시작했으므로 여기서는 호출하지 않음
        // if (foregroundScene) {
        //     animateThreeScene();
        // }

        if (gltfModel) {
            playGltfIntroAnimation();
        } else {
            onHeroIntroComplete();
        }

    } catch (error) {
        console.error("Failed to start animations for heavy assets or fonts:", error);
        onHeroIntroComplete();
    }
}

async function setupAllScrollTriggers(isDesktopView) {
    await document.fonts.ready;

    const elementsToClear = ["#part2 .part2-info", "#part2 .works-list", "#part2 .works-list-container"];
    elementsToClear.forEach(selector => {
        const el = document.querySelector(selector);
        if (el) gsap.set(el, { clearProps: "all" });
    });

    const comNameElement = document.querySelector(".com-name-ani");
    if (comNameElement) {
        comNameElement.classList.remove('scrolled');
        if (splitComName && splitComName.revert) {
            splitComName.revert();
            splitComName = null;
        }
        gsap.set(comNameElement, {
            clearProps: "top,left,right,bottom,x,y,xPercent,yPercent,zIndex",
            autoAlpha: 1,
            position: 'absolute',
            top: '0px',
            left: '0px',
            transform: 'translateY(-100%)'
        });
    }

    setupShaderScrollAnimation();
    if (modelContainer) setupGltfScrollAnimations(isDesktopView);
    setupAdvantageCardAnimations();
    setupOutroContentAnimation();
    setupHeaderLogoScrollAnimation();
    setupHeroHeadlineScrollTrigger();
    setupSubTitleAnimation();
    setupWorksHorizontalScroll();
    setupWorkItemAnimations();
    setupScrollToTopButton();
    setupScrollIconAnimation();

    if (typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.refresh();
    }
    if (initialSetupDone) heroHeadlineTriggerEnabled = true;
}

function setupResponsiveScrollTriggers() {
    if (typeof ScrollTrigger === 'undefined') return;
    ScrollTrigger.matchMedia({
        "(min-width: 768px)": function () {
            killAllScrollTriggers();
            heroHeadlineTriggerEnabled = false;
            splineTimelines.forEach(tl => tl.kill());
            splineTimelines = [];
            splitSubTitles.forEach(st => st?.revert());
            splitSubTitles = [];
            if (splitComName) { splitComName.revert(); splitComName = null; }
            splitHeadlineChars.forEach(st => st?.revert());
            splitHeadlineChars = [];
            setupAllScrollTriggers(true);
            return function () {
                killAllScrollTriggers();
                heroHeadlineTriggerEnabled = false;
                splineTimelines.forEach(tl => tl.kill());
                splineTimelines = [];
                splitSubTitles.forEach(st => st?.revert());
                splitSubTitles = [];
                if (splitComName) { splitComName.revert(); splitComName = null; }
                splitHeadlineChars.forEach(st => st?.revert());
                splitHeadlineChars = [];
            };
        },
        "(max-width: 767px)": function () {
            killAllScrollTriggers();
            heroHeadlineTriggerEnabled = false;
            splineTimelines.forEach(tl => tl.kill());
            splineTimelines = [];
            splitSubTitles.forEach(st => st?.revert());
            splitSubTitles = [];
            if (splitComName) { splitComName.revert(); splitComName = null; }
            splitHeadlineChars.forEach(st => st?.revert());
            splitHeadlineChars = [];
            setupAllScrollTriggers(false);
            return function () {
                killAllScrollTriggers();
                heroHeadlineTriggerEnabled = false;
                splineTimelines.forEach(tl => tl.kill());
                splineTimelines = [];
                splitSubTitles.forEach(st => st?.revert());
                splitSubTitles = [];
                if (splitComName) { splitComName.revert(); splitComName = null; }
                splitHeadlineChars.forEach(st => st?.revert());
                splitHeadlineChars = [];
            };
        }
    });
}

function setupDebugControls() {
    gui = new GUI();

    gui.add(debugState, 'liveMode').name('Enable Live Debug').onChange(toggleLiveMode);

    const snapFolder = gui.addFolder('Gizmo Snapping');
    snapFolder.add(gizmoSnapState, 'translate', 0, 1, 0.01).name('Move Snap (0=off)');
    snapFolder.add(gizmoSnapState, 'rotate', 0, 90, 1).name('Rotate Snap (0=off)');

    const saveButton = {
        saveState: () => {
            if (!debugState.liveMode) {
                alert("Enable Live Debug first!");
                return;
            }

            // [수정] 최신 상태 강제 업데이트
            threeCamera.updateMatrixWorld(true);
            if (modelContainer) modelContainer.updateMatrixWorld(true);

            const camPos = threeCamera.position;
            const camTarget = threeControls.target;

            const modelPos = modelContainer.position;
            const modelRotRad = modelContainer.rotation;
            const modelScale = modelContainer.scale;

            const modelRotDeg = {
                x: modelRotRad.x * (180 / Math.PI),
                y: modelRotRad.y * (180 / Math.PI),
                z: modelRotRad.z * (180 / Math.PI)
            };

            const isDesktop = window.innerWidth >= 768;
            const configType = isDesktop ? "desktop" : "mobile";

            console.clear();
            console.log(`%c[Saved at ${new Date().toLocaleTimeString()}] Configuration for ${configType}`, "color: #00ff00; font-weight: bold;");
            console.log(`--- [COPY PASTE THESE VALUES INTO APP_CONFIG.${configType}] ---`);

            console.log("--- CAMERA ---");
            console.log(`"positionZ": ${camPos.z.toFixed(2)},`);
            console.log(`"fov": ${threeCamera.fov},`);
            console.log(`// Camera Target (for OrbitControls): { x: ${camTarget.x.toFixed(2)}, y: ${camTarget.y.toFixed(2)}, z: ${camTarget.z.toFixed(2)} }`);

            console.log("\n--- OBJECT (for APP_CONFIG) ---");
            console.log(`position: { x: ${modelPos.x.toFixed(2)}, y: ${modelPos.y.toFixed(2)}, z: ${modelPos.z.toFixed(2)} },`);
            console.log(`rotation: { x: ${modelRotDeg.x.toFixed(0)}, y: ${modelRotDeg.y.toFixed(0)}, z: ${modelRotDeg.z.toFixed(0)} }, // Degrees`);
            console.log(`scale: { x: ${modelScale.x.toFixed(1)}, y: ${modelScale.y.toFixed(1)}, z: ${modelScale.z.toFixed(1)} }`);

            console.log("\n-----------------------------------");
            alert(`Camera AND Object state for [${configType.toUpperCase()}] logged to console (F12)!`);
        }
    };
    gui.add(saveButton, 'saveState').name('Save Current State');

    window.addEventListener('keydown', (event) => {
        if (!debugState.liveMode) return;

        switch (event.key.toLowerCase()) {
            case 't':
                transformGizmo.setMode('translate');
                break;
            case 'r':
                transformGizmo.setMode('rotate');
                break;
            case 's':
                transformGizmo.setMode('scale');
                break;
        }
    });
}

function toggleLiveMode(enabled) {
    if (enabled) {
        threeControls.enabled = true;

        transformGizmo.visible = true;
        transformGizmo.setMode('translate');

        disableScrollInteraction();

        ScrollTrigger.getAll().forEach(st => st.disable(false));

        gsap.set(".part-container", { pointerEvents: "none", autoAlpha: 0.5 });
        gsap.set("#canvas3d", { pointerEvents: "auto" });

        alert("Live Debug Enabled.\n- Camera: OrbitControls (Wheel, Drag)\n- Object Gizmo: [T]ranslate, [R]otate, [S]cale");

    } else {
        threeControls.enabled = false;

        transformGizmo.visible = false;

        gsap.set(".part-container, #canvas3d", { pointerEvents: "auto", autoAlpha: 1.0 });

        enableScrollInteraction();

        ScrollTrigger.getAll().forEach(st => st.enable(false));
        ScrollTrigger.refresh(true);
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    setViewportHeight();

    if (typeof gsap !== 'undefined') {
        gsap.set(document.body, { backgroundColor: APP_CONFIG.colors.hero });
    } else {
        document.body.style.backgroundColor = APP_CONFIG.colors.hero;
    }

    window.scrollTo(0, 0);
    setupScrollRestoration();
    disableScrollInteraction();

    if (typeof ScrollTrigger !== 'undefined' && ScrollTrigger.addEventListener) {
        ScrollTrigger.addEventListener("refresh", () => {
            if (modelContainer && window.scrollY < 10 && initialSetupDone && !debugState.liveMode) {
                const isDesktopView = window.innerWidth >= 768;
                const view = isDesktopView ? 'desktop' : 'mobile';
                // [수정] 반응형 파라미터 사용
                const heroParams = getResponsiveParams(view, 'hero');
                const rot = APP_CONFIG.rotation[view].front;
                const camSettings = APP_CONFIG.cameraSettings[view].hero;

                gsap.set(modelContainer.position, {
                    x: heroParams.position.x, y: heroParams.position.y, z: heroParams.position.z
                });
                gsap.set(modelContainer.rotation, {
                    x: degToRad(rot.x), y: degToRad(rot.y), z: degToRad(rot.z)
                });
                gsap.set(modelContainer.scale, {
                    x: heroParams.scale, y: heroParams.scale, z: heroParams.scale
                });

                if (camSettings && threeCamera) {
                    gsap.set(threeCamera.position, { z: camSettings.z });
                    currentCameraTarget.set(camSettings.target.x, camSettings.target.y, camSettings.target.z);
                    threeCamera.lookAt(currentCameraTarget);
                }
            }
        });
    }

    try {
        await loadCommonUI();
        const headerLogoForEarlyHide = document.querySelector("#header-placeholder .com-name-logo");
        if (headerLogoForEarlyHide) gsap.set(headerLogoForEarlyHide, { autoAlpha: 0 });

        populateWorksList();

        await document.fonts.ready;
        runMainPageSequence().catch(error => {
            console.error("Error in runMainPageSequence:", error);
            hideLoaderOnError();
            onHeroIntroComplete();
        });
    } catch (error) {
        console.error("Failed to load common UI or initialize its scripts:", error);
        hideLoaderOnError();
        enableScrollInteraction();
    }
});

window.addEventListener('load', () => {
    if (typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.refresh(true);
    }
});