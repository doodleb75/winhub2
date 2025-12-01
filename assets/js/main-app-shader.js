// assets/js/main-app-shader.js
// [수정] Spline을 GLTF 모델 및 WebGL 쉐이더 배경으로 교체

// 플러그인 등록
import { Draggable } from "https://esm.sh/gsap/Draggable";
import { SplitText } from "https://esm.sh/gsap/SplitText";
import { MorphSVGPlugin } from "https://esm.sh/gsap/MorphSVGPlugin";
import { Observer } from "https://esm.sh/gsap/Observer";

import { worksData } from './works-data.js';

// [신규] Three.js 및 GLTFLoader 임포트 (Import Map 사용)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';


if (typeof gsap !== 'undefined') {
    gsap.registerPlugin(Draggable, SplitText, MorphSVGPlugin, Observer);
}

// 유틸리티 불러오기
// [수정] Spline 및 구체 관련 유틸리티(loadSplineScene, InteractiveBackgroundSphere)는 임포트하지 않음
import {
    setupScrollRestoration,
    degToRad,
    responsiveScale,
    responsiveX,
    responsiveY,
    runLoaderSequence,
    hideLoaderOnError,
    buildUrl,
    loadCommonUI,
    killAllScrollTriggers,
    disableScrollInteraction,
    enableScrollInteraction
} from './common-utils.js';

// 뷰포트 높이 설정 (기존과 동일)
function setViewportHeight() {
  const vh = window.innerHeight * 0.01;
  document.documentElement.style.setProperty('--vh', `${vh}px`);
}
window.addEventListener('resize', setViewportHeight);
window.addEventListener('orientationchange', setViewportHeight);
document.addEventListener('DOMContentLoaded', setViewportHeight);


// --- [신규] WebGL 쉐이더 코드 ---

// 배경용 Vertex Shader
const backgroundVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    // 스크린을 채우는 사각형
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }
`;

// 배경용 Fragment Shader (요청하신 이미지 느낌 구현)
const backgroundFragmentShader = `
  varying vec2 vUv;
  
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform vec2 u_mouse;
  uniform float u_scroll_mix; // GSAP로 제어될 값 (0.0: hero, 1.0: part1, 2.0: part2, 3.0: part3)

  // GSAP에서 전달받을 색상 팔레트
  uniform vec3 u_color_hero_1;
  uniform vec3 u_color_hero_2;
  uniform vec3 u_color_part1_1;
  uniform vec3 u_color_part1_2;
  uniform vec3 u_color_part2_1;
  uniform vec3 u_color_part2_2;
  uniform vec3 u_color_part3_1;
  uniform vec3 u_color_part3_2;

  // 2D 노이즈 함수
  float random (vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
  }

  // Fractional Brownian Motion (FBM) - 불규칙한 그라데이션 생성
  float fbm (vec2 st) {
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 0.0;
    
    // 4옥타브 노이즈
    for (int i = 0; i < 4; i++) {
        value += amplitude * random(st);
        st *= 2.;
        amplitude *= 0.5;
    }
    return value;
  }

  // 부드러운 노이즈 (Value Noise)
  float noise (vec2 st) {
    vec2 i = floor(st);
    vec2 f = fract(st);

    float a = random(i);
    float b = random(i + vec2(1.0, 0.0));
    float c = random(i + vec2(0.0, 1.0));
    float d = random(i + vec2(1.0, 1.0));

    // Smoothstep 보간
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.y * u.x;
  }

  void main() {
    // 1. 좌표계 설정 (해상도 보정, 마우스/시간에 따른 변화)
    vec2 st = (vUv - 0.5) * 2.0; // -1.0 to 1.0
    st.x *= u_resolution.x / u_resolution.y; // 해상도 비율 보정

    // 마우스 위치에 따라 약간의 왜곡 (미묘하게)
    vec2 mouse_effect = (u_mouse - 0.5) * 0.2;
    st += mouse_effect * (1.0 - length(vUv - 0.5) * 2.0); // 중앙에서 멀수록 효과 감소

    // 시간에 따라 일렁이는 효과
    float time_flow = u_time * 0.05;
    st += vec2(time_flow, time_flow * 0.5);

    // 2. 노이즈 생성 (FBM)
    float n = fbm(st * 1.5); // * 1.5 로 스케일 조절

    // 3. 색상 믹싱 (스크롤 위치 기반)
    float mix_t = fract(u_scroll_mix); // 0.0 ~ 1.0 사이의 믹스 값
    vec3 color_a, color_b;

    if (u_scroll_mix < 1.0) {
        color_a = u_color_hero_1;
        color_b = u_color_hero_2;
    } else if (u_scroll_mix < 2.0) {
        color_a = u_color_part1_1;
        color_b = u_color_part1_2;
    } else if (u_scroll_mix < 3.0) {
        color_a = u_color_part2_1;
        color_b = u_color_part2_2;
    } else {
        color_a = u_color_part3_1;
        color_b = u_color_part3_2;
    }

    // 스크롤 단계별 색상 보간
    vec3 base_color_1 = mix(color_a, color_b, mix_t);
    vec3 base_color_2 = mix(color_b, (u_scroll_mix < 2.0 ? u_color_part2_1 : u_color_part3_1), mix_t) * 0.5; // 다음 단계의 색상을 어둡게 섞음

    // 4. 최종 색상 결정
    // 노이즈 값(n)을 사용하여 두 개의 기본 색상을 믹스
    vec3 final_color = mix(base_color_1, base_color_2, n);
    
    // 역광 효과를 위해 화면 상단/중앙을 더 밝게 (vUv.y 사용)
    float backlight = smoothstep(0.2, 0.8, vUv.y);
    final_color += (backlight * 0.15);

    gl_FragColor = vec4(final_color, 1.0);
  }
`;
// --- 쉐이더 코드 끝 ---


// --- 전역 변수 ---
// [제거] Spline 관련 변수
// let mainSplineApp = null;
// let winhub = null, cable = null, splineTimelines = [];

// [신규] Three.js 관련 전역 변수
let threeScene, camera, renderer, gltfModel, shaderMaterial, clock;
let mouse = new THREE.Vector2(0.5, 0.5); // 0.0 ~ 1.0 범위
let targetMouse = new THREE.Vector2(0.5, 0.5);

// [신규] GLTF 모델용 GSAP 타임라인
let modelTimelines = [];

// 기존 전역 변수
let splitComName, splitSubTitles = [], splitHeadlineChars = [];
// [제거] mainPageBackgroundSphere
// let mainPageBackgroundSphere = null; 
let initialSetupDone = false;
let headlineCharsAnim = null;
let heroHeadlineTriggerEnabled = false;

if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    ScrollTrigger.config({
        autoRefreshEvents: "visibilitychange,DOMContentLoaded,load,resize"
    });
}

// --- 설정값 ---
const getScaleConfig = (isDesktopView) => ({ hero: isDesktopView ? 140 : 300, part1: isDesktopView ? 200 : 400, part2: isDesktopView ? 200 : 400, part3: isDesktopView ? 200 : 400 });
const getTargetWinhubX = (isMobileView) => isMobileView ? responsiveX(70) : responsiveX(65);
const getTargetWinhubY = (isMobileView) => isMobileView ? responsiveY(-10) : 0;
const WINHUB_INTRO_END_Z = 0;

// [수정] JS 객체로 색상 관리 (기존) + 쉐이더용 THREE.Color 객체 (신규)
const partBackgroundColors = { hero: "#410b7a", part1: "#0b2c7a", part2: "#0b7a48", part3: "#7a063c" };

// [신규] 쉐이더용 색상 팔레트 정의 (요청하신 이미지와 스크롤 색상 기반)
const shaderColorPalettes = {
    hero: {
        color1: new THREE.Color("#021029"), // 어두운 파랑 (배경)
        color2: new THREE.Color("#004E8A")  // 밝은 파랑 (역광/그라데이션)
    },
    part1: {
        color1: new THREE.Color("#050a1c"), // 깊은 남색
        color2: new THREE.Color(partBackgroundColors.part1) // 기존 part1 색상
    },
    part2: {
        color1: new THREE.Color("#031f10"), // 깊은 녹색
        color2: new THREE.Color(partBackgroundColors.part2) // 기존 part2 색상
    },
    part3: {
        color1: new THREE.Color("#1f020e"), // 깊은 자주색
        color2: new THREE.Color(partBackgroundColors.part3) // 기존 part3 색상
    }
};


// 헤드라인 문자 애니메이션 (기존과 동일)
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
        headlineDivs.forEach(div => gsap.set(div, { autoAlpha: animateIn ? 1 : 0, xPercent: 0}));
        gsap.set(".headline div em", {color: animateIn ? "#FFFF00" : ""});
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
             gsap.set(emElements, {clearProps: "color"});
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

// 히어로 스크롤 트리거 설정 (기존과 동일)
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

// 서브타이틀 애니메이션 설정 (기존과 동일)
function setupSubTitleAnimation() {
    if (typeof gsap === 'undefined' || typeof SplitText === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    const subTitleElements = document.querySelectorAll(".sub-title");
    if (subTitleElements.length === 0) return;
    splitSubTitles.forEach(splitInstance => splitInstance?.revert()); splitSubTitles = [];
    subTitleElements.forEach((element, index) => {
        const useSimpleToggle = element.closest('#part2') || element.closest('#part3');
        const textContentForId = element.textContent.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '');
        const triggerIdSuffix = textContentForId || `untitled-${index}`;
        const triggerId = useSimpleToggle ? `subTitleAppearTrigger-simple-${index}` : `subTitleAppearTrigger-${triggerIdSuffix}-${index}`;
        
        let splitInstance;
        try {
            splitInstance = new SplitText(element, { type: "chars" }); splitSubTitles.push(splitInstance);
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
                } else gsap.set(element, { autoAlpha: 1, y: 0 });
            } else {
                ScrollTrigger.create({ id: triggerId, trigger: element, start: "top 85%", toggleActions: "restart reverse restart reverse", invalidateOnRefresh: true,
                    onEnter: () => gsap.fromTo(splitInstance.chars, { opacity: 0, y: -60 }, { opacity: 1, y: 0, duration: 0.6, ease: "bounce.out", stagger: 0.08, overwrite: true }),
                    onLeave: () => gsap.to(splitInstance.chars, { opacity: 0, y: 70, duration: 0.3, ease: "power1.in", stagger: { each: 0.04, from: "end" }, overwrite: true }),
                    onEnterBack: () => gsap.fromTo(splitInstance.chars, { opacity: 0, y: -60 }, { opacity: 1, y: 0, duration: 0.6, ease: "bounce.out", stagger: 0.08, overwrite: true }),
                    onLeaveBack: () => gsap.to(splitInstance.chars, { opacity: 0, y: -60, duration: 0.3, ease: "power1.in", stagger: { each: 0.04, from: "start" }, overwrite: true })
                });
            }
        } catch (e) { console.error(`Error with SplitText/ScrollTrigger for .sub-title (${triggerId}):`, element, e); gsap.set(element, { autoAlpha: 1, y: 0 }); }
    });
 }

// 파트3 트리거 토글 (기존과 동일, ID 수정됨)
function togglePart3Triggers(enable) {
    const idsToToggle = [
        'modelScrollTrigger-part3', // [수정] ID 이름 변경
        'mainPageBackgroundChangeTrigger-part3',
        'barMorphTrigger-part3',
        'outroContentAllTrigger'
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

// 가로 스크롤 설정 (기존과 동일)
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
    
    gsap.to(list, { x: getXAmount, ease: "none", scrollTrigger: {
            id: 'worksHorizontalScrollTrigger', trigger: pinTargetElement, pin: pinTargetElement, pinType: 'fixed', start: "center center", pinSpacing: true, end: getEndAmount, anticipatePin: 1, scrub: 0.3, invalidateOnRefresh: true,
            onRefresh: (self) => { if (list) void list.offsetWidth; if (pinTargetElement) void pinTargetElement.offsetHeight; },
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
    }});
 }

// 워크 아이템 애니메이션 설정 (기존과 동일)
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

// 헤더 로고 트리거 설정 (기존과 동일)
function setupHeaderLogoScrollAnimation() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    const headerLogo = document.querySelector("#header-placeholder .com-name-logo");
    if (!headerLogo) {
        return;
    }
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
        onLeaveBack: () => { gsap.to(headerLogo, { autoAlpha: 0, duration: 0.2, ease: "power1.out" });}
    });
 }

// [수정] 배경 색상 전환 + 쉐이더 색상 전환
function setupMainPageBackgroundChangeAnimations() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    
    // 1. 기존 바디 배경색 설정 (쉐이더 로드 실패 시 대비)
    gsap.set(document.body, { backgroundColor: partBackgroundColors.hero });
    
    // 2. 쉐이더 유니폼 초기화 (u_scroll_mix: 0.0)
    if (shaderMaterial) {
        gsap.set(shaderMaterial.uniforms.u_scroll_mix, { value: 0.0 });
    }

    ['part1', 'part2', 'part3'].forEach((partId, index) => {
        const sectionElement = document.getElementById(partId); 
        const targetColor = partBackgroundColors[partId];
        const targetScrollMixValue = index + 1.0; // part1: 1.0, part2: 2.0, part3: 3.0
        const prevScrollMixValue = index + 0.0;  // part1: 0.0, part2: 1.0, part3: 2.0

        if (sectionElement && targetColor) {
            ScrollTrigger.create({ 
                id: `mainPageBackgroundChangeTrigger-${partId}`, 
                trigger: sectionElement, 
                start: "top center+=20%", 
                end: "bottom center-=20%", 
                invalidateOnRefresh: true,
                onEnter: () => {
                    gsap.to(document.body, { backgroundColor: targetColor, duration: 0.8, ease: "sine.inOut" });
                    if (shaderMaterial) {
                        gsap.to(shaderMaterial.uniforms.u_scroll_mix, { value: targetScrollMixValue, duration: 0.8, ease: "sine.inOut" });
                    }
                },
                onEnterBack: () => {
                    gsap.to(document.body, { backgroundColor: targetColor, duration: 0.8, ease: "sine.inOut" });
                    if (shaderMaterial) {
                        gsap.to(shaderMaterial.uniforms.u_scroll_mix, { value: targetScrollMixValue, duration: 0.8, ease: "sine.inOut" });
                    }
                },
                onLeaveBack: () => { 
                    const prevColorKey = partId === 'part1' ? 'hero' : (partId === 'part2' ? 'part1' : 'part2');
                    gsap.to(document.body, { backgroundColor: partBackgroundColors[prevColorKey], duration: 0.8, ease: "sine.inOut" });
                    if (shaderMaterial) {
                        gsap.to(shaderMaterial.uniforms.u_scroll_mix, { value: prevScrollMixValue, duration: 0.8, ease: "sine.inOut" });
                    }
                }
            });
        }
    });
 }

// [수정] spline 애니메이션 -> GLTF 모델 애니메이션
function setupModelScrollAnimations(modelObj, isDesktopView) {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined' || !modelObj) return;
    
    modelTimelines.forEach(tl => tl.kill()); 
    modelTimelines = [];
    const currentScaleConfig = getScaleConfig(isDesktopView);
    const isMobileView = !isDesktopView;

    // Hero timeline
    const heroTimeline = gsap.timeline({ 
        scrollTrigger: { 
            id: 'modelScrollTrigger-hero', // ID 변경
            trigger: "#hero", 
            start: "top 10%", 
            end: "bottom bottom", 
            scrub: 0.5,
            invalidateOnRefresh: true, 
        }
    });

    // [수정] winhubObj -> modelObj
    heroTimeline.to(modelObj.position, {
        x: () => getTargetWinhubX(isMobileView),
        y: () => getTargetWinhubY(isMobileView),
        z: WINHUB_INTRO_END_Z
    }, 0)
    .to(modelObj.rotation, { x: degToRad(0), y: degToRad(90), z: degToRad(0) }, 0)
    .to(modelObj.scale, { 
        x: () => responsiveScale(currentScaleConfig.hero), 
        y: () => responsiveScale(currentScaleConfig.hero), 
        z: () => responsiveScale(currentScaleConfig.hero) 
    }, 0);
    modelTimelines.push(heroTimeline);

    // part1 timeline
    if (document.getElementById('part1')) {
        const part1Timeline = gsap.timeline({ 
            scrollTrigger: { 
                id: 'modelScrollTrigger-part1', // ID 변경
                trigger: "#part1", 
                start: "top 70%", 
                end: "center bottom", 
                scrub: 1, 
                invalidateOnRefresh: true, 
            }
        });
        
        part1Timeline.to(modelObj.position, {
            x: () => isMobileView ? responsiveX(-20) : responsiveX(-93.75),
            y: () => isMobileView ? responsiveY(30) : responsiveY(37.04),
            z: () => isMobileView ? responsiveX(-10) : responsiveX(-31.25)
        }, 0)
        .to(modelObj.rotation, { x: degToRad(80.5), y: degToRad(60), z: degToRad(-65) }, 0)
        .to(modelObj.scale, { 
            x: () => responsiveScale(currentScaleConfig.part1), 
            y: () => responsiveScale(currentScaleConfig.part1), 
            z: () => responsiveScale(currentScaleConfig.part1) 
        }, 0);
        modelTimelines.push(part1Timeline);
    }

    // part2 timeline
    if (document.getElementById('part2')) {
        const part2Timeline = gsap.timeline({ 
            scrollTrigger: { 
                id: "part2ModelScrollTrigger", // ID 변경
                trigger: "#part2", 
                start: "top 85%", 
                end: "top 30%", 
                scrub: 1, 
                invalidateOnRefresh: true, 
            }
        });
        
        part2Timeline.to(modelObj.position, {
            x: () => isMobileView ? responsiveX(20) : responsiveX(50),
            y: () => isMobileView ? responsiveY(15) : responsiveY(10),
            z: () => isMobileView ? responsiveX(-5) : responsiveX(-20)
        }, 0)
        .to(modelObj.rotation, { x: degToRad(40), y: degToRad(60), z: degToRad(-60) }, 0)
        .to(modelObj.scale, { 
            x: () => responsiveScale(currentScaleConfig.part2 * 0.8), 
            y: () => responsiveScale(currentScaleConfig.part2 * 0.8), 
            z: () => responsiveScale(currentScaleConfig.part2 * 0.8) 
        }, 0);
        modelTimelines.push(part2Timeline);
    }

    // part3 timeline
    if (document.getElementById('part3')) {
        const part3Timeline = gsap.timeline({ 
            scrollTrigger: { 
                id: 'modelScrollTrigger-part3', // ID 변경
                trigger: "#part3", 
                start: "top 30%", 
                end: "center bottom", 
                scrub: 1, 
                invalidateOnRefresh: true, 
            }
        });
        
        part3Timeline.to(modelObj.position, {
            x: () => isMobileView ? responsiveX(-30) : responsiveX(-61.67),
            y: () => isMobileView ? responsiveY(70) : responsiveY(80.11),
            z: 0
        }, 0)
        .to(modelObj.rotation, { x: degToRad(90), y: degToRad(-25), z: degToRad(-20) }, 0)
        .to(modelObj.scale, { 
            x: () => responsiveScale(currentScaleConfig.part3), 
            y: () => responsiveScale(currentScaleConfig.part3), 
            z: () => responsiveScale(currentScaleConfig.part3) 
        }, 0);
        modelTimelines.push(part3Timeline);
    }
}


// 어드밴티지 카드 애니메이션 (기존과 동일)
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

// 아웃트로 콘텐츠 애니메이션 (기존과 동일)
function setupOutroContentAnimation() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    const outroContentContainer = document.querySelector("#part3 .outro-content"); if (!outroContentContainer) return;
    const part3Info = outroContentContainer.closest('.part3-info'); if (part3Info) gsap.set(part3Info, { autoAlpha: 1 });
    gsap.set(outroContentContainer, { autoAlpha: 1 });
    const elementsToAnimate = gsap.utils.toArray(outroContentContainer.children); if (elementsToAnimate.length === 0) return;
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

// 상단 이동 버튼 설정 (기존과 동일, [수정] 쉐이더 색상 초기화 추가)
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
        
        // [수정] 바디 배경색 및 쉐이더 색상 초기화
        gsap.set(document.body, { backgroundColor: partBackgroundColors.hero });
        if (shaderMaterial) {
            gsap.set(shaderMaterial.uniforms.u_scroll_mix, { value: 0.0 });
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

// 스크롤 아이콘 트리거 설정 (기존과 동일)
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

// 워크 리스트 생성 (기존과 동일)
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
        thumbnailImg.onerror = function() {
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

// [신규] Three.js 씬 설정 (쉐이더 배경, GLTF 모델 로드)
async function setupThreeScene() {
    return new Promise((resolve, reject) => {
        const container = document.getElementById('threejs-background-container');
        if (!container) {
            return reject(new Error("Three.js container not found."));
        }

        try {
            // 1. 씬, 카메라, 렌더러
            threeScene = new THREE.Scene();
            clock = new THREE.Clock();
            camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
            camera.position.z = 5; // 모델 앞 5유닛에서 시작
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.setPixelRatio(window.devicePixelRatio);
            renderer.setClearColor(0x000000, 0); // 투명 배경
            container.appendChild(renderer.domElement);

            // 2. 조명 (모델을 위한 조명)
            const ambientLight = new THREE.AmbientLight(0xffffff, 0.5); // 전체적으로 은은하게
            threeScene.add(ambientLight);
            
            // 역광 효과 (좌측 상단 뒤)
            const backLight = new THREE.DirectionalLight(0xe0f7ff, 3.0); // 밝은 하늘색
            backLight.position.set(-5, 5, -10);
            threeScene.add(backLight);
            
            const fillLight = new THREE.DirectionalLight(0xffffff, 0.5); // 전면 채우기
            fillLight.position.set(2, 2, 10);
            threeScene.add(fillLight);


            // 3. 쉐이더 배경
            const shaderGeometry = new THREE.BufferGeometry();
            shaderGeometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, -1, 3, 3, -1], 2)); // 전체 화면을 덮는 삼각형
            
            const uniforms = {
                u_time: { value: 0.0 },
                u_resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
                u_mouse: { value: new THREE.Vector2(0.5, 0.5) },
                u_scroll_mix: { value: 0.0 },
                u_color_hero_1: { value: shaderColorPalettes.hero.color1 },
                u_color_hero_2: { value: shaderColorPalettes.hero.color2 },
                u_color_part1_1: { value: shaderColorPalettes.part1.color1 },
                u_color_part1_2: { value: shaderColorPalettes.part1.color2 },
                u_color_part2_1: { value: shaderColorPalettes.part2.color1 },
                u_color_part2_2: { value: shaderColorPalettes.part2.color2 },
                u_color_part3_1: { value: shaderColorPalettes.part3.color1 },
                u_color_part3_2: { value: shaderColorPalettes.part3.color2 },
            };

            shaderMaterial = new THREE.ShaderMaterial({
                vertexShader: backgroundVertexShader,
                fragmentShader: backgroundFragmentShader,
                uniforms: uniforms,
                transparent: false,
                depthWrite: false, // 배경이므로 깊이 쓰기 비활성화
                depthTest: false, // 배경이므로 깊이 테스트 비활성화
            });

            const backgroundMesh = new THREE.Mesh(shaderGeometry, shaderMaterial);
            backgroundMesh.frustumCulled = false; // 항상 렌더링되도록
            backgroundMesh.renderOrder = -1; // 가장 뒤에 렌더링
            threeScene.add(backgroundMesh);

            // 4. GLTF 모델 로드
            const loader = new GLTFLoader();
            loader.load(
                'assets/images/win_modem_modeling.gltf',
                (gltf) => {
                    gltfModel = gltf.scene;
                    gltfModel.visible = false; // 인트로 애니메이션 전까지 숨김
                    
                    // 모델의 크기와 위치를 적절히 조절 (Spline과 유사하게)
                    // 이 값들은 Spline의 'Winhub' 객체 크기를 기준으로 추정
                    const box = new THREE.Box3().setFromObject(gltfModel);
                    const size = box.getSize(new THREE.Vector3());
                    const scaleFactor = 50 / size.y; // Spline 스케일(140)과 GLTF 크기(추정)간의 비율
                    gltfModel.scale.set(scaleFactor, scaleFactor, scaleFactor);
                    
                    gltfModel.position.set(0, 0, 0); // 초기 위치
                    threeScene.add(gltfModel);
                    
                    resolve(); // 로드 성공
                },
                undefined, // onProgress 콜백 (필요시 사용)
                (error) => {
                    console.error('An error happened while loading the GLTF model:', error);
                    reject(error); // 로드 실패
                }
            );

            // 5. 이벤트 리스너
            window.addEventListener('resize', onWindowResize, false);
            document.addEventListener('mousemove', onMouseMove, false);

            // 6. 애니메이션 루프 시작
            animate();

        } catch (error) {
            reject(error);
        }
    });
}

// [신규] Three.js 애니메이션 루프
function animate() {
    requestAnimationFrame(animate);

    const deltaTime = clock.getDelta();

    if (shaderMaterial) {
        shaderMaterial.uniforms.u_time.value += deltaTime;
    }

    // 마우스 위치 부드럽게 이동
    mouse.x += (targetMouse.x - mouse.x) * 0.05;
    mouse.y += (targetMouse.y - mouse.y) * 0.05;
    if (shaderMaterial) {
        shaderMaterial.uniforms.u_mouse.value.x = mouse.x;
        shaderMaterial.uniforms.u_mouse.value.y = mouse.y;
    }

    if (renderer && threeScene && camera) {
        renderer.render(threeScene, camera);
    }
}

// [신규] 창 크기 조절 핸들러
function onWindowResize() {
    if (camera && renderer && shaderMaterial) {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        shaderMaterial.uniforms.u_resolution.value.set(window.innerWidth, window.innerHeight);
    }
}

// [신규] 마우스 이동 핸들러
function onMouseMove(event) {
    // 마우스 위치를 0.0 ~ 1.0 범위로 정규화
    targetMouse.x = event.clientX / window.innerWidth;
    targetMouse.y = 1.0 - (event.clientY / window.innerHeight);
}


// [수정] 무거운 에셋 비동기 로드
async function initializeHeavyAssets() {
    try {
        // [제거] SplineApplication 임포트
        // const { Application } = await import('https://unpkg.com/@splinetool/runtime/build/runtime.js');

        // [제거] common-utils.js의 Spline/Sphere 관련 임포트
        // const { InteractiveBackgroundSphere, loadSplineScene } = await import('./common-utils.js');
        
        // [제거] Spline 캔버스 숨기기
        // const splineCanvas = document.getElementById("canvas3d");
        // if (splineCanvas) gsap.set(splineCanvas, { autoAlpha: 0 });
        
        // [제거] Spline 씬 로드
        // mainSplineApp = await loadSplineScene("canvas3d", "https://prod.spline.design/0FDfaGjmdgz0JYwR/scene.splinecode", Application);
        
        // [제거] Spline 객체 찾기
        // if (mainSplineApp) {
        //     winhub = mainSplineApp.findObjectByName("Winhub");
        //     cable = mainSplineApp.findObjectByName("cable");
        //     if (winhub) winhub.visible = false;
        //     if (cable) cable.visible = false;
        // } else {
        //     console.error("MAIN-APP: Main Spline App could not be loaded.");
        // }

        // [제거] Sphere 배경 생성
        // mainPageBackgroundSphere = new InteractiveBackgroundSphere('threejs-background-container', THREE);

        // [신규] Three.js 씬(쉐이더+GLTF) 설정 함수 호출
        await setupThreeScene();

    } catch (error) {
        console.error("Error initializing heavy assets:", error);
        return Promise.reject(error);
    }
}

// 히어로 인트로 완료 처리 (기존과 동일)
function onHeroIntroComplete() {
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
}

// [수정] Spline 인트로 -> GLTF 모델 인트로
function playGltfIntroAnimation() {
    // [수정] splineCanvas -> renderer.domElement
    if (!renderer || !renderer.domElement || !gltfModel) {
        onHeroIntroComplete();
        return;
    }

    const isMobileViewInitial = window.innerWidth <= 767;
    const introTl = gsap.timeline({
        onComplete: onHeroIntroComplete
    });

    // [수정] 캔버스 페이드인이 아닌, 모델을 보이게 함
    introTl.call(() => gltfModel.visible = true, null, 0)
        // [수정] winhub -> gltfModel
        .fromTo(gltfModel.scale, 
            { 
                x: responsiveScale(getScaleConfig(!isMobileViewInitial).hero * 0.5), 
                y: responsiveScale(getScaleConfig(!isMobileViewInitial).hero * 0.5), 
                z: responsiveScale(getScaleConfig(!isMobileViewInitial).hero * 0.5) 
            }, 
            { 
                x: responsiveScale(getScaleConfig(!isMobileViewInitial).hero), 
                y: responsiveScale(getScaleConfig(!isMobileViewInitial).hero), 
                z: responsiveScale(getScaleConfig(!isMobileViewInitial).hero), 
                duration: 1.5, ease: "power3.out" 
            }, 
            "<+0.1")
        .fromTo(gltfModel.rotation, 
            { x: degToRad(90), y: degToRad(-360), z: degToRad(5) }, 
            { x: degToRad(0), y: degToRad(90), z: degToRad(0), duration: 1.5, ease: "power3.out" }, 
            "<")
        .fromTo(gltfModel.position,
            { x: 0, y: 0, z: WINHUB_INTRO_END_Z },
            {
                x: getTargetWinhubX(isMobileViewInitial),
                y: getTargetWinhubY(isMobileViewInitial),
                z: WINHUB_INTRO_END_Z,
                duration: 1.5,
                ease: "power3.out"
            },
            "<");
}

// 메인 시퀀스 실행 (기존과 거의 동일)
async function runMainPageSequence() {
    const heavyAssetsPromise = initializeHeavyAssets();
    const fontsPromise = document.fonts.ready;
    
    await runLoaderSequence('.part-container');
    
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
            gsap.set(emElements, {clearProps: "color"});
            masterIntroTimeline.to(emElements, { color: "#FFFF00", duration: 0.3, stagger: 0.05, ease: "power1.inOut" }, ">-0.2");
        }
        
        masterIntroTimeline.call(() => gsap.set(headlineDivs, { clearProps: 'will-change' }), null, ">");
    }
}

// [수정] 가벼운 인트로 완료 후 콜백
async function onLightIntroComplete(heavyAssetsPromise) {
    window.scrollTo(0, 0);

    try {
        await Promise.all([heavyAssetsPromise, document.fonts.ready]);

        // [제거] 배경 구체 애니메이션
        // if (mainPageBackgroundSphere && mainPageBackgroundSphere.valid) {
        //     mainPageBackgroundSphere.init().introAnimate();
        // }
        
        // [수정] GLTF 오브젝트 애니메이션 시작
        if (gltfModel) {
            playGltfIntroAnimation();
        } else {
            // GLTF 모델 로드 실패 시
            console.error("gltfModel not loaded, skipping intro animation.");
            onHeroIntroComplete();
        }

    } catch (error) {
        console.error("Failed to start animations for heavy assets or fonts:", error);
        // 에러 발생 시 UI를 활성화하여 페이지가 멈추지 않도록 합니다.
        onHeroIntroComplete();
    }
}

// 모든 ScrollTrigger를 설정하는 함수
async function setupAllScrollTriggers(isDesktopView) {
    await document.fonts.ready;

    const elementsToClear = ["#part2 .part2-info", "#part2 .works-list", "#part2 .works-list-container"];
    elementsToClear.forEach(selector => { const el = document.querySelector(selector); if (el) gsap.set(el, { clearProps: "all" }); });
    gsap.set(document.body, { clearProps: "backgroundColor" });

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
    
    setupMainPageBackgroundChangeAnimations();
    // [수정] GLTF 모델과 스크롤 애니메이션 연결
    if (gltfModel) setupModelScrollAnimations(gltfModel, isDesktopView);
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

// [수정] 반응형 ScrollTrigger 설정
function setupResponsiveScrollTriggers() {
    if (typeof ScrollTrigger === 'undefined') return;
    ScrollTrigger.matchMedia({
        "(min-width: 768px)": function() {
            killAllScrollTriggers();
            heroHeadlineTriggerEnabled = false;
            modelTimelines.forEach(tl => tl.kill()); modelTimelines = []; // [수정]
            splitSubTitles.forEach(st => st?.revert()); splitSubTitles = [];
            if (splitComName) { splitComName.revert(); splitComName = null; }
            splitHeadlineChars.forEach(st => st?.revert()); splitHeadlineChars = [];
            setupAllScrollTriggers(true);
            return function() {
                killAllScrollTriggers();
                heroHeadlineTriggerEnabled = false;
                modelTimelines.forEach(tl => tl.kill()); modelTimelines = []; // [수정]
                splitSubTitles.forEach(st => st?.revert()); splitSubTitles = [];
                if (splitComName) { splitComName.revert(); splitComName = null; }
                splitHeadlineChars.forEach(st => st?.revert()); splitHeadlineChars = [];
            };
        },
        "(max-width: 767px)": function() {
            killAllScrollTriggers();
            heroHeadlineTriggerEnabled = false;
            modelTimelines.forEach(tl => tl.kill()); modelTimelines = []; // [수정]
            splitSubTitles.forEach(st => st?.revert()); splitSubTitles = [];
            if (splitComName) { splitComName.revert(); splitComName = null; }
            splitHeadlineChars.forEach(st => st?.revert()); splitHeadlineChars = [];
            setupAllScrollTriggers(false);
            return function() {
                killAllScrollTriggers();
                heroHeadlineTriggerEnabled = false;
                modelTimelines.forEach(tl => tl.kill()); modelTimelines = []; // [수정]
                splitSubTitles.forEach(st => st?.revert()); splitSubTitles = [];
                if (splitComName) { splitComName.revert(); splitComName = null; }
                splitHeadlineChars.forEach(st => st?.revert()); splitHeadlineChars = [];
            };
        }
    });
}

// --- Main Sequence ---
document.addEventListener('DOMContentLoaded', async () => {
    setViewportHeight();
    window.scrollTo(0, 0);
    setupScrollRestoration();
    disableScrollInteraction(); // 페이지 로드 시 스크롤 비활성화
    
    // [수정] GLTF 모델 리프레시 로직
    if (typeof ScrollTrigger !== 'undefined' && ScrollTrigger.addEventListener) {
        ScrollTrigger.addEventListener("refresh", () => {
            // 페이지 상단에 있을 때(스크롤이 거의 없을 때)만 이 로직을 실행합니다.
            if (gltfModel && window.scrollY < 10) { // [수정] winhub -> gltfModel
                const isMobileView = window.innerWidth <= 767;
                const isDesktopView = !isMobileView;
                const currentScaleConfig = getScaleConfig(isDesktopView);

                // 현재 뷰포트에 맞는 정확한 값으로 GLTF 모델의 상태를 즉시 설정합니다.
                gsap.set(gltfModel.position, { // [수정]
                    x: getTargetWinhubX(isMobileView),
                    y: getTargetWinhubY(isMobileView),
                    z: WINHUB_INTRO_END_Z
                });
                gsap.set(gltfModel.rotation, { // [수정]
                    x: degToRad(0), 
                    y: degToRad(90), 
                    z: degToRad(0) 
                });
                gsap.set(gltfModel.scale, { // [수정]
                    x: responsiveScale(currentScaleConfig.hero), 
                    y: responsiveScale(currentScaleConfig.hero), 
                    z: responsiveScale(currentScaleConfig.hero) 
                });
                // [제거] cable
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
            // 에러 발생 시에도 UI는 활성화되어야 합니다.
            onHeroIntroComplete();
        });
    } catch (error) {
        console.error("Failed to load common UI or initialize its scripts:", error);
        hideLoaderOnError();
        enableScrollInteraction(); // UI 로딩 실패 시 스크롤 활성화
    }
});

window.addEventListener('load', () => {
  if (typeof ScrollTrigger !== 'undefined') {
    ScrollTrigger.refresh(true);
  }
});