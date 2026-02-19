import { FilesetResolver, GestureRecognizer } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/vision_bundle.js";

// ================= 配置区域 =================
// 如果你有 5 张照片，分别命名为 1.jpg 到 5.jpg
// 下面这行代码会自动生成图片路径数组
const totalPhotos = 5; // 修改这里：你的照片总数
const photoPaths = [];
for(let i=1; i<=totalPhotos; i++) {
    photoPaths.push(`${i}.jpg`);
}

// 粒子总数（会循环使用上面的照片）
const particleCount = 150; 
// ===========================================

let gestureRecognizer;
let webcamRunning = false;
let video = document.getElementById('webcam');
let preview = document.getElementById('video-preview');
let scene, camera, renderer;
let particles = [];
let targets = { sphere: [], heart: [], helix: [], grid: [] };
let lastGesture = "";
let lastVideoTime = -1;

// --- 1. 点击按钮启动 ---
document.getElementById('start-btn').addEventListener('click', async () => {
    document.getElementById('status').innerText = "正在加载 AI 模型...";
    document.getElementById('start-btn').innerText = "加载中...";
    
    // 播放音乐
    document.getElementById('bgm').play().catch(e => console.log("音乐自动播放被拦截"));

    await createGestureRecognizer();
    
    // 隐藏遮罩
    document.getElementById('start-overlay').style.opacity = 0;
    setTimeout(() => {
        document.getElementById('start-overlay').style.display = 'none';
    }, 1000);
});

// --- 2. 初始化 AI ---
async function createGestureRecognizer() {
    const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
    );
    gestureRecognizer = await GestureRecognizer.createFromOptions(vision, {
        baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
            delegate: "GPU"
        },
        runningMode: "VIDEO"
    });
    
    enableCam();
}

function enableCam() {
    navigator.mediaDevices.getUserMedia({ video: true }).then((stream) => {
        video.srcObject = stream;
        preview.srcObject = stream;
        video.addEventListener("loadeddata", predictWebcam);
        webcamRunning = true;
        document.getElementById('status').innerText = "魔法引擎已启动，请尝试手势";
        initThreeJS();
    });
}

async function predictWebcam() {
    if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        if (gestureRecognizer) {
            const results = gestureRecognizer.recognizeForVideo(video, Date.now());

            if (results.gestures.length > 0) {
                const categoryName = results.gestures[0][0].categoryName;
                const score = results.gestures[0][0].score;

                if (score > 0.6 && categoryName !== lastGesture) {
                    handleGesture(categoryName);
                    lastGesture = categoryName;
                }
            } else {
                lastGesture = "";
            }
        }
    }
    if (webcamRunning) {
        window.requestAnimationFrame(predictWebcam);
    }
}

// --- 3. 手势处理逻辑 ---
function handleGesture(gesture) {
    const status = document.getElementById('status');
    console.log("识别到手势:", gesture);

    if (gesture === "Victory" || gesture === "Il_Thumb_Index") { // 剪刀手或捏合
        status.innerText = "✨ 记忆绽放 (Sphere) ✨";
        transform(targets.sphere, 2000);
    } 
    else if (gesture === "Open_Palm") { // 张开手掌
        status.innerText = "❤️ 爱意汇聚 (Heart) ❤️";
        transform(targets.heart, 2000);
    } 
    else if (gesture === "Closed_Fist") { // 握拳
        status.innerText = "🌀 时光隧道 (Helix) 🌀";
        transform(targets.helix, 2000);
    }
    else if (gesture === "Thumb_Up") { // 点赞
        status.innerText = "📅 照片墙 (Grid)";
        transform(targets.grid, 2000);
    }
}

// --- 4. Three.js 3D 场景 ---
function initThreeJS() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 1, 10000);
    camera.position.z = 3000;

    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.getElementById('canvas-container').appendChild(renderer.domElement);

    const textureLoader = new THREE.TextureLoader();

    // 创建粒子
    for (let i = 0; i < particleCount; i++) {
        const photoUrl = photoPaths[i % photoPaths.length];
        
        const geometry = new THREE.PlaneGeometry(120, 160);
        const material = new THREE.MeshBasicMaterial({
            map: textureLoader.load(photoUrl),
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.8
        });

        const object = new THREE.Mesh(geometry, material);

        object.position.x = Math.random() * 4000 - 2000;
        object.position.y = Math.random() * 4000 - 2000;
        object.position.z = Math.random() * 4000 - 2000;
        
        object.rotation.x = Math.random() * Math.PI;
        object.rotation.y = Math.random() * Math.PI;

        scene.add(object);
        particles.push(object);
    }

    // --- 计算图形位置 ---
    // 1. Sphere
    const vector = new THREE.Vector3();
    for (let i = 0; i < particles.length; i++) {
        const phi = Math.acos(-1 + (2 * i) / particles.length);
        const theta = Math.sqrt(particles.length * Math.PI) * phi;
        const object = new THREE.Object3D();
        object.position.setFromSphericalCoords(800, phi, theta);
        vector.copy(object.position).multiplyScalar(2);
        object.lookAt(vector);
        targets.sphere.push(object);
    }

    // 2. Heart
    for (let i = 0; i < particles.length; i++) {
        const object = new THREE.Object3D();
        let x, y, z;
        // 简单的拒绝采样法生成心形
        let i_chk = 0;
        while (i_chk < 1000) {
             x = (Math.random() * 4 - 2);
             y = (Math.random() * 4 - 2);
             z = (Math.random() * 4 - 2);
             const a = x*x + 9/4*y*y + z*z - 1;
             if (a*a*a - x*x*z*z*z - 9/80*y*y*z*z*z < 0) break;
             i_chk++;
        }
        object.position.set(x * 600, y * 600, z * 600);
        object.lookAt(new THREE.Vector3(0,0,0));
        targets.heart.push(object);
    }

    // 3. Helix
    for (let i = 0; i < particles.length; i++) {
        const theta = i * 0.175 + Math.PI;
        const y = -(i * 8) + 450;
        const object = new THREE.Object3D();
        object.position.setFromCylindricalCoords(900, theta, y);
        vector.x = object.position.x * 2;
        vector.y = object.position.y;
        vector.z = object.position.z * 2;
        object.lookAt(vector);
        targets.helix.push(object);
    }

    // 4. Grid
    for (let i = 0; i < particles.length; i++) {
        const object = new THREE.Object3D();
        object.position.x = ((i % 5) * 400) - 800;
        object.position.y = (-(Math.floor(i / 5) % 5) * 400) + 800;
        object.position.z = (Math.floor(i / 25)) * 1000 - 2000;
        targets.grid.push(object);
    }

    // 初始变换
    transform(targets.grid, 2000);
    animate();
}

function transform(targets, duration) {
    TWEEN.removeAll();
    for (let i = 0; i < particles.length; i++) {
        const object = particles[i];
        const target = targets[i];

        new TWEEN.Tween(object.position)
            .to({ x: target.position.x, y: target.position.y, z: target.position.z }, Math.random() * duration + duration)
            .easing(TWEEN.Easing.Exponential.InOut)
            .start();

        new TWEEN.Tween(object.rotation)
            .to({ x: target.rotation.x, y: target.rotation.y, z: target.rotation.z }, Math.random() * duration + duration)
            .easing(TWEEN.Easing.Exponential.InOut)
            .start();
    }
}

function animate() {
    requestAnimationFrame(animate);
    TWEEN.update();
    if(scene) {
        scene.rotation.y += 0.002; // 缓慢自动旋转
        renderer.render(scene, camera);
    }
}

// 窗口大小适配
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});