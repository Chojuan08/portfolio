/**
 * Catoonik 3D Portfolio
 * Core Javascript Application
 * Utilizes: Three.js (r128), GSAP (3.12.2) & GSAP ScrollTrigger
 */

// Global Variables
let scene, camera, renderer;
let centralLogoGroup, orbitalGroup;
let logoSubGroup, ringsSubGroup; // Inner groups to control independent rotations
let tools = [];
let particlesGeometry, particlesMesh;
let lights = {};

// Interaction State
let isTransitioned = false;
let isUsingImageLogo = false; // Toggles whether we are using flat PNG vs 3D fallback 'C'
let mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
let scrollPercent = 0;
let animationParams = {
    centralRotationSpeed: 0.005,
    orbitSpeedScale: 1.0,
    floatAmplitude: 0.15,
    floatSpeed: 1.5,
    dispersionForce: 0
};

// Canvas Textures Cache for fallback badges
const textTextures = {};

/* ==========================================================================
   INITIALIZATION
   ========================================================================== */
window.addEventListener('DOMContentLoaded', () => {
    initThree();
    initLights();
    initBackgroundParticles();
    
    // Create Textures & Geometries
    createTextures();
    createCentralLogo();
    createOrbitalSystem();
    
    // Bind Event Listeners
    window.addEventListener('resize', onWindowResize);
    window.addEventListener('mousemove', onMouseMove);
    
    // Trigger scroll-based transition detection
    initScrollCapture();
    
    // Animate Loop
    animate();
    
    // Simulate Loading Screen completion (fade out preloader)
    setTimeout(() => {
        const preloader = document.getElementById('preloader');
        if (preloader) {
            preloader.classList.add('fade-out');
        }
    }, 1200);
});

function initThree() {
    const container = document.getElementById('canvas-container');
    const width = container.clientWidth;
    const height = container.clientHeight;
    
    // Scene
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050409, 0.015);
    
    // Camera
    camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0, 10);
    
    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x050409, 1);
    
    // High fidelity color settings
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.outputEncoding = THREE.sRGBEncoding;
    
    document.getElementById('webgl-canvas').replaceWith(renderer.domElement);
    renderer.domElement.id = 'webgl-canvas';
    
    // Setup Animation Groups
    centralLogoGroup = new THREE.Group();
    orbitalGroup = new THREE.Group();
    scene.add(centralLogoGroup);
    scene.add(orbitalGroup);
    
    // Setup Inner Groups for independent rotation
    logoSubGroup = new THREE.Group();
    ringsSubGroup = new THREE.Group();
    centralLogoGroup.add(logoSubGroup);
    centralLogoGroup.add(ringsSubGroup);
    
    // Apply responsive initial positions: shift right on desktop to prevent text overlay
    const isMobile = window.innerWidth < 900;
    centralLogoGroup.position.x = isMobile ? 0 : 1.8;
    centralLogoGroup.position.y = isMobile ? 0.8 : 0;
    centralLogoGroup.position.z = 0;
}

function initLights() {
    // Ambient Light
    lights.ambient = new THREE.AmbientLight(0x1a0f30, 0.6);
    scene.add(lights.ambient);
    
    // Directional Light
    lights.directional = new THREE.DirectionalLight(0xffffff, 1.2);
    lights.directional.position.set(5, 5, 5);
    scene.add(lights.directional);
    
    // Glowing Neon Colors (Emerald and Ultraviolet Purple)
    lights.emerald = new THREE.PointLight(0x00fa9a, 3, 15);
    lights.emerald.position.set(-4, 2, 2);
    scene.add(lights.emerald);
    
    lights.purple = new THREE.PointLight(0x8a2be2, 3, 15);
    lights.purple.position.set(4, -2, 2);
    scene.add(lights.purple);
    
    // Rim highlight light (cyan/blue)
    lights.blue = new THREE.PointLight(0x00d2ff, 1.5, 10);
    lights.blue.position.set(0, 0, -4);
    scene.add(lights.blue);
}

function initBackgroundParticles() {
    const particleCount = 1500;
    particlesGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    
    const colorEmerald = new THREE.Color(0x00fa9a);
    const colorPurple = new THREE.Color(0x8a2be2);
    const colorBlue = new THREE.Color(0x00d2ff);
    
    for (let i = 0; i < particleCount * 3; i += 3) {
        positions[i] = (Math.random() - 0.5) * 60;
        positions[i + 1] = (Math.random() - 0.5) * 60;
        positions[i + 2] = (Math.random() - 0.5) * 50 - 10;
        
        const rand = Math.random();
        let particleColor;
        if (rand < 0.33) {
            particleColor = colorEmerald;
        } else if (rand < 0.66) {
            particleColor = colorPurple;
        } else {
            particleColor = colorBlue;
        }
        
        colors[i] = particleColor.r;
        colors[i + 1] = particleColor.g;
        colors[i + 2] = particleColor.b;
    }
    
    particlesGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particlesGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.3, 'rgba(255, 255, 255, 0.8)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 16);
    const pTexture = new THREE.CanvasTexture(canvas);
    
    const particlesMaterial = new THREE.PointsMaterial({
        size: 0.18,
        map: pTexture,
        vertexColors: true,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    
    particlesMesh = new THREE.Points(particlesGeometry, particlesMaterial);
    scene.add(particlesMesh);
}

/* ==========================================================================
   TEXT CANVAS GENERATION FOR FALLBACKS
   ========================================================================== */
function createTextures() {
    const toolsData = [
        { key: 'AE', text: 'Ae', color: '#ea3ff7', glow: '#8a2be2' },
        { key: 'BLENDER', text: 'Bl', color: '#ff9800', glow: '#ff5500' },
        { key: 'UNREAL', text: 'Ue', color: '#ffffff', glow: '#00d2ff' },
        { key: 'CAPCUT', text: 'Cc', color: '#00f299', glow: '#00fa9a' },
        { key: 'UNITY', text: 'Ut', color: '#ffffff', glow: '#8a2be2' },
        { key: 'SPARK', text: 'Sp', color: '#ff4081', glow: '#e91e63' }
    ];
    
    toolsData.forEach(data => {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        
        ctx.fillStyle = 'rgba(10, 8, 22, 0.9)';
        ctx.fillRect(0, 0, 128, 128);
        
        ctx.strokeStyle = data.glow;
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, 120, 120);
        
        ctx.font = 'bold 54px Outfit, sans-serif';
        ctx.fillStyle = data.color;
        ctx.shadowColor = data.glow;
        ctx.shadowBlur = 12;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(data.text, 64, 64);
        
        const texture = new THREE.CanvasTexture(canvas);
        textTextures[data.key] = texture;
    });
}

/* ==========================================================================
   GEOMETRY GENERATORS (CENTRAL LOGO & ORBITAL NODES)
   ========================================================================== */
function createCentralLogo() {
    const gltfLoader = new THREE.GLTFLoader();
    const logoPath = encodeURI('./3D/Logo catoonik 3d.glb');

    // Load the custom 3D logo model and place it in the center as the floating logo
    gltfLoader.load(
        logoPath,
        (gltf) => {
            console.log("Logo GLB loaded successfully.", logoPath);
            isUsingImageLogo = false;

            const model = gltf.scene || gltf.scenes[0];
            const visibleMaterial = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                emissive: 0x6a00ff,
                emissiveIntensity: 0.8,
                roughness: 0.35,
                metalness: 0.85,
                transparent: false
            });

            let meshCount = 0;
            model.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                    child.material = visibleMaterial;
                    meshCount += 1;
                }
            });
            console.log("Logo GLB mesh count:", meshCount);

            // Center and scale the loaded logo
            const bbox = new THREE.Box3().setFromObject(model);
            const size = new THREE.Vector3();
            bbox.getSize(size);
            const maxDimension = Math.max(size.x, size.y, size.z);
            if (maxDimension > 0) {
                const scale = 2.0 / maxDimension;
                model.scale.setScalar(scale);
            }
            const center = new THREE.Vector3();
            bbox.getCenter(center);
            model.position.sub(center);
            model.rotation.x = -0.08;

            logoSubGroup.add(model);
            addSurroundingRings();
        },
        undefined,
        (error) => {
            console.warn("Could not load 3D logo from", logoPath, "falling back to img/logo.png or 3D 'C' monogram.", error);
            const textureLoader = new THREE.TextureLoader();
            textureLoader.load(
                'img/logo.png',
                (texture) => {
                    console.log("Logo PNG loaded successfully as fallback.");
                    isUsingImageLogo = true;
                    const geom = new THREE.PlaneGeometry(2.0, 2.0);
                    const mat = new THREE.MeshBasicMaterial({
                        map: texture,
                        transparent: true,
                        side: THREE.DoubleSide,
                        depthWrite: false
                    });
                    const mesh = new THREE.Mesh(geom, mat);
                    logoSubGroup.add(mesh);
                    addSurroundingRings();
                },
                undefined,
                (textureError) => {
                    console.warn("Could not load img/logo.png either, falling back to 3D 'C' monogram.", textureError);
                    initFallbackLogo();
                }
            );
        }
    );
}

function initFallbackLogo() {
    isUsingImageLogo = false;
    
    // Generate a sleek extruded letter 'C' monogram
    const shape = new THREE.Shape();
    const rOut = 1.3;
    const rIn = 0.75;
    const startAng = 0.15 * Math.PI;
    const endAng = 1.85 * Math.PI;
    
    shape.moveTo(Math.cos(startAng) * rOut, Math.sin(startAng) * rOut);
    shape.absarc(0, 0, rOut, startAng, endAng, false);
    shape.lineTo(Math.cos(endAng) * rIn, Math.sin(endAng) * rIn);
    shape.absarc(0, 0, rIn, endAng, startAng, true);
    shape.lineTo(Math.cos(startAng) * rOut, Math.sin(startAng) * rOut);
    
    const extrudeSettings = {
        depth: 0.35,
        bevelEnabled: true,
        bevelSegments: 5,
        steps: 1,
        bevelSize: 0.05,
        bevelThickness: 0.05
    };
    
    const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    geometry.center();
    
    const fallbackMat = new THREE.MeshPhysicalMaterial({
        color: 0x050409,
        emissive: 0x5a189a,
        emissiveIntensity: 0.6,
        roughness: 0.05,
        metalness: 0.1,
        clearcoat: 1.0,
        transmission: 0.85,
        thickness: 1.2,
        ior: 1.5,
        transparent: true,
        opacity: 0.95
    });
    
    const coreMesh = new THREE.Mesh(geometry, fallbackMat);
    logoSubGroup.add(coreMesh);
    
    const wireframeGeo = new THREE.WireframeGeometry(geometry);
    const wireframeMat = new THREE.LineBasicMaterial({
        color: 0x00fa9a,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending
    });
    const wireframe = new THREE.LineSegments(wireframeGeo, wireframeMat);
    logoSubGroup.add(wireframe);
    
    addSurroundingRings();
}

function addSurroundingRings() {
    // Ring 1: Glowing Emerald (horizontal ring)
    const ringGeo1 = new THREE.TorusGeometry(1.8, 0.025, 8, 100);
    const ringMat1 = new THREE.MeshBasicMaterial({
        color: 0x00fa9a,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI / 2;
    ring1.name = 'ringEmerald';
    ringsSubGroup.add(ring1);
    
    // Ring 2: Glowing UV Purple (tilted ring)
    const ringGeo2 = new THREE.TorusGeometry(2.0, 0.015, 8, 100);
    const ringMat2 = new THREE.MeshBasicMaterial({
        color: 0x8a2be2,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = Math.PI / 3;
    ring2.rotation.y = Math.PI / 4;
    ring2.name = 'ringPurple';
    ringsSubGroup.add(ring2);
}

function createOrbitalSystem() {
    // 6 Orbital tools (Blender, Unreal, After Effects, CapCut, Unity, Spark AR)
    const configs = [
        {
            key: 'BLENDER',
            radiusX: 3.5,
            radiusY: 2.5,
            speed: 0.22,
            offsetAngle: 0,
            tiltX: 0.2,
            tiltZ: 0.1,
            color: 0xff9800,
            glow: 0xff5500
        },
        {
            key: 'UNREAL',
            radiusX: 4.4,
            radiusY: 3.2,
            speed: -0.18,
            offsetAngle: Math.PI * 0.33,
            tiltX: -0.3,
            tiltZ: -0.2,
            color: 0xffffff,
            glow: 0x00d2ff
        },
        {
            key: 'AE',
            radiusX: 5.3,
            radiusY: 3.9,
            speed: 0.14,
            offsetAngle: Math.PI * 0.66,
            tiltX: 0.4,
            tiltZ: -0.3,
            color: 0xea3ff7,
            glow: 0x8a2be2
        },
        {
            key: 'CAPCUT',
            radiusX: 6.2,
            radiusY: 4.6,
            speed: -0.12,
            offsetAngle: Math.PI * 1.0,
            tiltX: -0.25,
            tiltZ: 0.25,
            color: 0x00f299,
            glow: 0x00fa9a
        },
        {
            key: 'UNITY',
            radiusX: 7.1,
            radiusY: 5.3,
            speed: 0.10,
            offsetAngle: Math.PI * 1.33,
            tiltX: -0.15,
            tiltZ: 0.4,
            color: 0xffffff,
            glow: 0x8a2be2
        },
        {
            key: 'SPARK',
            radiusX: 8.0,
            radiusY: 6.0,
            speed: -0.08,
            offsetAngle: Math.PI * 1.66,
            tiltX: 0.25,
            tiltZ: 0.25,
            color: 0xff4081,
            glow: 0xe91e63
        }
    ];

    const textureLoader = new THREE.TextureLoader();

    configs.forEach(cfg => {
        const meshGroup = new THREE.Group();
        
        // Translucent physical glass base material
        const glassMat = new THREE.MeshPhysicalMaterial({
            color: 0x0d0b1e,
            emissive: 0x050409,
            roughness: 0.15,
            metalness: 0.1,
            clearcoat: 1.0,
            transmission: 0.8,
            thickness: 0.4,
            transparent: true,
            opacity: 0.75
        });
        
        // Front face texture material (which loads the tool logo)
        const frontMat = new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0.95
        });
        
        const sideMat = glassMat;
        const materials = [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat];
        
        // All orbital elements are unified to represent flat glassmorphic logo plates, like the AE badge
        const geom = new THREE.BoxGeometry(0.65, 0.65, 0.1);
        const iconMesh = new THREE.Mesh(geom, materials);
        
        // Load custom PNG logo if present, fallback to canvas text initials
        const imgPath = `img/${cfg.key.toLowerCase()}.png`;
        textureLoader.load(
            imgPath,
            // Success callback
            (texture) => {
                frontMat.map = texture;
                frontMat.needsUpdate = true;
            },
            // Progress callback
            undefined,
            // Error fallback - load pre-generated canvas initials texture
            () => {
                console.warn(`Could not load ${imgPath}, using canvas fallback.`);
                frontMat.map = textTextures[cfg.key];
                frontMat.needsUpdate = true;
            }
        );
        
        meshGroup.add(iconMesh);
        
        // Add glowing border wireframe
        const wireGeo = new THREE.WireframeGeometry(geom);
        const wireMat = new THREE.LineBasicMaterial({
            color: cfg.glow,
            transparent: true,
            opacity: 0.45,
            blending: THREE.AdditiveBlending
        });
        const wire = new THREE.LineSegments(wireGeo, wireMat);
        meshGroup.add(wire);
        
        orbitalGroup.add(meshGroup);
        
        // Cache initial parameters for orbit trajectory math & dispersion vectors
        tools.push({
            group: meshGroup,
            mesh: iconMesh,
            cfg: cfg,
            angle: cfg.offsetAngle,
            dispersionDir: new THREE.Vector3(
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.2) * 2.5
            ).normalize().multiplyScalar(15 + Math.random() * 10),
            spinSpeed: new THREE.Vector3(
                Math.random() * 0.02 + 0.01,
                Math.random() * 0.02 + 0.01,
                Math.random() * 0.02 + 0.01
            )
        });
    });
}

/* ==========================================================================
   INTERACTION & SCROLL CAPTURE
   ========================================================================== */
function initScrollCapture() {
    const triggerDispersion = (e) => {
        if (isTransitioned) return;
        
        let isScrollingDown = false;
        if (e.type === 'wheel') {
            isScrollingDown = e.deltaY > 0;
        } else if (e.type === 'touchmove') {
            const touch = e.touches[0];
            const currentY = touch.clientY;
            if (window.lastTouchY && window.lastTouchY > currentY + 5) {
                isScrollingDown = true;
            }
            window.lastTouchY = currentY;
        } else if (e.type === 'keydown') {
            isScrollingDown = ['ArrowDown', ' ', 'PageDown'].includes(e.key);
        }
        
        if (isScrollingDown) {
            startLaGranDispersion();
        }
    };

    window.addEventListener('wheel', triggerDispersion, { passive: true });
    window.addEventListener('keydown', triggerDispersion);
    
    window.addEventListener('touchstart', (e) => {
        window.lastTouchY = e.touches[0].clientY;
    }, { passive: true });
    window.addEventListener('touchmove', triggerDispersion, { passive: true });
    
    gsap.registerPlugin(ScrollTrigger);
}

function startLaGranDispersion() {
    isTransitioned = true;
    
    const tl = gsap.timeline({
        onComplete: () => {
            document.body.classList.remove('scroll-locked');
            document.getElementById('app-container').classList.remove('scroll-locked');
            document.getElementById('portfolio-content').classList.add('reveal');
            
            setupScrollTriggerAnimations();
        }
    });
    
    tl.to(animationParams, {
        dispersionForce: 1.0,
        centralRotationSpeed: 0.045, 
        orbitSpeedScale: 0,           
        duration: 1.5,
        ease: "power2.inOut"
    }, 0);
    
    tools.forEach(tool => {
        tl.to(tool.mesh.scale, {
            x: 0,
            y: 0,
            z: 0,
            duration: 1.2,
            ease: "power3.in"
        }, 0);
    });
    
    tl.to(".hero-overlay", {
        opacity: 0,
        y: -60,
        duration: 0.9,
        ease: "power2.out"
    }, 0);
    
    tl.to("#scroll-indicator", {
        opacity: 0,
        duration: 0.4
    }, 0);
}

function setupScrollTriggerAnimations() {
    const isMobile = window.innerWidth < 900;
    
    const targetX = isMobile ? 0 : 2.5;
    const targetY = isMobile ? -1.5 : 0;
    const targetZ = isMobile ? -4.5 : -1.0;
    const targetScale = isMobile ? 0.6 : 0.85;
    
    gsap.to(centralLogoGroup.position, {
        scrollTrigger: {
            trigger: "#portfolio-content",
            start: "top bottom",
            end: "bottom bottom",
            scrub: 1.0
        },
        x: targetX,
        y: targetY,
        z: targetZ,
        ease: "none"
    });
    
    gsap.to(centralLogoGroup.scale, {
        scrollTrigger: {
            trigger: "#portfolio-content",
            start: "top bottom",
            end: "bottom bottom",
            scrub: 1.0
        },
        x: targetScale,
        y: targetScale,
        z: targetScale,
        ease: "none"
    });
    
    gsap.to(animationParams, {
        centralRotationSpeed: 0.008,
        duration: 2.0,
        ease: "power1.out"
    });
    
    // Rotate the ringsSubGroup (which holds the glowing toruses) based on scroll
    gsap.to(ringsSubGroup.rotation, {
        scrollTrigger: {
            trigger: "#portfolio-content",
            start: "top bottom",
            end: "bottom bottom",
            scrub: 0.5
        },
        y: "+=" + (Math.PI * 4),
        ease: "none"
    });
    
    // Rotate the fallback 3D letter 'C' monogram on scroll (only if image logo is NOT loaded)
    if (!isUsingImageLogo) {
        gsap.to(logoSubGroup.rotation, {
            scrollTrigger: {
                trigger: "#portfolio-content",
                start: "top bottom",
                end: "bottom bottom",
                scrub: 0.5
            },
            y: "+=" + (Math.PI * 4),
            ease: "none"
        });
    }
}

function onMouseMove(event) {
    mouse.targetX = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.targetY = -(event.clientY / window.innerHeight) * 2 + 1;
}

function onWindowResize() {
    const container = document.getElementById('canvas-container');
    const width = container.clientWidth;
    const height = container.clientHeight;
    
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    
    renderer.setSize(width, height);
    
    // Keep initial offset responsive before transition
    if (!isTransitioned) {
        const isMobile = window.innerWidth < 900;
        centralLogoGroup.position.x = isMobile ? 0 : 1.8;
        centralLogoGroup.position.y = isMobile ? 0.8 : 0;
    }
}

/* ==========================================================================
   ANIMATION / RENDER LOOP
   ========================================================================== */
function animate() {
    requestAnimationFrame(animate);
    
    const time = performance.now() * 0.001;
    
    mouse.x += (mouse.targetX - mouse.x) * 0.05;
    mouse.y += (mouse.targetY - mouse.y) * 0.05;
    
    if (!isTransitioned) {
        camera.position.x = mouse.x * 0.6;
        camera.position.y = mouse.y * 0.6;
        camera.lookAt(0, 0, 0);
    } else {
        camera.position.x += (mouse.x * 0.4 - camera.position.x) * 0.03;
        camera.position.y += (mouse.y * 0.4 - camera.position.y) * 0.03;
    }
    
    if (particlesMesh) {
        particlesMesh.rotation.y = time * 0.015;
        particlesMesh.position.x = mouse.x * 0.3;
        particlesMesh.position.y = mouse.y * 0.3;
    }
    
    // Sync the orbital system's reference position with the central logo's position (responsive offsets)
    if (centralLogoGroup && orbitalGroup) {
        orbitalGroup.position.copy(centralLogoGroup.position);
    }
    
    if (centralLogoGroup) {
        // Floating oscillation
        const floatOffsetY = Math.sin(time * animationParams.floatSpeed) * animationParams.floatAmplitude;
        const floatOffsetZ = Math.cos(time * animationParams.floatSpeed * 0.8) * (animationParams.floatAmplitude * 0.5);
        
        centralLogoGroup.position.y = (window.innerWidth < 900 && !isTransitioned ? 0.8 : 0) + floatOffsetY;
        
        if (!isTransitioned) {
            centralLogoGroup.position.z = floatOffsetZ;
        }
        
        // Spin the rings group constantly
        if (ringsSubGroup) {
            ringsSubGroup.rotation.y += animationParams.centralRotationSpeed;
        }
        
        // Spin the logo sub-group ONLY if using fallback 3D geometry.
        // PNG image logo remains completely unrotated as requested.
        if (logoSubGroup) {
            if (!isUsingImageLogo) {
                logoSubGroup.rotation.y += animationParams.centralRotationSpeed;
            } else {
                logoSubGroup.rotation.set(0, 0, 0);
            }
        }
        
        // Wobble individual rings slightly
        const ringEm = ringsSubGroup.getObjectByName('ringEmerald');
        const ringPu = ringsSubGroup.getObjectByName('ringPurple');
        if (ringEm) {
            ringEm.rotation.z += 0.008;
            ringEm.rotation.x = (Math.PI / 2) + Math.sin(time) * 0.08;
        }
        if (ringPu) {
            ringPu.rotation.z -= 0.005;
            ringPu.rotation.y = (Math.PI / 4) + Math.cos(time) * 0.06;
        }
    }
    
    // Orbital Tool Nodes
    tools.forEach(tool => {
        if (!isTransitioned) {
            tool.angle += tool.cfg.speed * 0.02 * animationParams.orbitSpeedScale;
            
            const x = Math.cos(tool.angle) * tool.cfg.radiusX;
            const y = Math.sin(tool.angle) * tool.cfg.radiusY;
            
            tool.group.position.x = x;
            tool.group.position.y = y * Math.cos(tool.cfg.tiltX);
            tool.group.position.z = y * Math.sin(tool.cfg.tiltX);
            
            tool.mesh.rotation.x += tool.spinSpeed.x;
            tool.mesh.rotation.y += tool.spinSpeed.y;
            tool.mesh.rotation.z += tool.spinSpeed.z;
        } else {
            const progress = animationParams.dispersionForce;
            
            const bx = Math.cos(tool.angle) * tool.cfg.radiusX;
            const by = Math.sin(tool.angle) * tool.cfg.radiusY;
            
            const startX = bx;
            const startY = by * Math.cos(tool.cfg.tiltX);
            const startZ = by * Math.sin(tool.cfg.tiltX);
            
            tool.group.position.x = startX + (tool.dispersionDir.x * progress);
            tool.group.position.y = startY + (tool.dispersionDir.y * progress);
            tool.group.position.z = startZ + (tool.dispersionDir.z * progress);
            
            tool.mesh.rotation.x += tool.spinSpeed.x * 3;
            tool.mesh.rotation.y += tool.spinSpeed.y * 3;
        }
    });
    
    renderer.render(scene, camera);
}
