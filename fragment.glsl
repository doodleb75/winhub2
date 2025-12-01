// JS에서 시간을 받아옵니다.
uniform float u_time;

// 간단한 노이즈 함수 (fbm)
float random(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}

float noise(vec2 st) {
    vec2 i = floor(st);
    vec2 f = fract(st);
    float a = random(i);
    float b = random(i + vec2(1.0, 0.0));
    float c = random(i + vec2(0.0, 1.0));
    float d = random(i + vec2(1.0, 1.0));
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.y * u.x;
}

void main() {
    // 픽셀 좌표(uv)와 시간(u_time)을 조합하여 노이즈 생성
    vec2 uv = gl_FragCoord.xy / vec2(1000.0); // 해상도에 따라 조절
    float d = noise(uv * 5.0 + u_time * 0.1); // 5.0은 스케일, 0.1은 속도
    
    // 노이즈 값을 기반으로 그라디언트 색상 정의
    vec3 color1 = vec3(0.0, 0.1, 0.3); // 어두운 파랑
    vec3 color2 = vec3(0.4, 0.0, 0.4); // 보라
    
    vec3 mixedColor = mix(color1, color2, d); // d 값(0~1)에 따라 두 색을 섞음
    
    gl_FragColor = vec4(mixedColor, 1.0);
}