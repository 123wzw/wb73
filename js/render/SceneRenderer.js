import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class SceneRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.clock = null;
        this.container = null;
        this.water = null;
        this.clothMesh = null;
        this.clothGeometry = null;
        this.physicsEngine = null;
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        this.waterMaterial = null;
        this.glassMaterial = null;
        this.waterTime = 0;
    }

    init(physicsEngine) {
        this.physicsEngine = physicsEngine;
        
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0f172a);
        this.scene.fog = new THREE.Fog(0x0f172a, 15, 40);
        
        this._setupCamera();
        this._setupRenderer();
        this._setupLighting();
        this._createContainer();
        this._createWater();
        this._createGround();
        this._createCloth();
        
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.08;
        this.controls.maxPolarAngle = Math.PI / 2 + 0.2;
        this.controls.minPolarAngle = 0.1;
        this.controls.minDistance = 3;
        this.controls.maxDistance = 30;
        this.controls.enableZoom = true;
        this.controls.zoomSpeed = 0.8;
        this.controls.enablePan = true;
        this.controls.panSpeed = 0.8;
        this.controls.rotateSpeed = 0.8;
        this.controls.screenSpacePanning = false;
        this.controls.target.set(0, 0, 0);
        
        this.clock = new THREE.Clock();
        
        window.addEventListener('resize', () => this._onResize());
        
        return this;
    }

    _setupCamera() {
        this.camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            0.1,
            100
        );
        this.camera.position.set(10, 6, 10);
        this.camera.lookAt(0, -1, 0);
    }

    _setupRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: true
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
    }

    _setupLighting() {
        const ambientLight = new THREE.AmbientLight(0x404060, 0.6);
        this.scene.add(ambientLight);
        
        const mainLight = new THREE.DirectionalLight(0xffffff, 1.2);
        mainLight.position.set(8, 12, 6);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width = 2048;
        mainLight.shadow.mapSize.height = 2048;
        mainLight.shadow.camera.near = 0.5;
        mainLight.shadow.camera.far = 50;
        mainLight.shadow.camera.left = -15;
        mainLight.shadow.camera.right = 15;
        mainLight.shadow.camera.top = 15;
        mainLight.shadow.camera.bottom = -15;
        mainLight.shadow.bias = -0.001;
        this.scene.add(mainLight);
        
        const fillLight = new THREE.DirectionalLight(0x6080ff, 0.3);
        fillLight.position.set(-5, 5, -5);
        this.scene.add(fillLight);
        
        const waterLight = new THREE.PointLight(0x4da6ff, 1, 15);
        waterLight.position.set(0, 0, 0);
        this.scene.add(waterLight);
        this.waterPointLight = waterLight;
    }

    _createContainer() {
        const containerGroup = new THREE.Group();
        const dims = this.physicsEngine.getContainerDimensions();
        
        this.glassMaterial = new THREE.MeshPhysicalMaterial({
            color: 0x88ccff,
            metalness: 0,
            roughness: 0.05,
            transmission: 0.95,
            thickness: 0.5,
            transparent: true,
            opacity: 0.3,
            ior: 1.5,
            side: THREE.DoubleSide,
            clearcoat: 1,
            clearcoatRoughness: 0.1
        });
        
        const frameMaterial = new THREE.MeshStandardMaterial({
            color: 0x334155,
            metalness: 0.8,
            roughness: 0.3
        });
        
        const wallThickness = 0.15;
        const halfW = dims.width / 2;
        const halfD = dims.depth / 2;
        const height = dims.height;
        const bottomY = dims.bottomY;
        
        const bottomGeom = new THREE.BoxGeometry(dims.width, wallThickness, dims.depth);
        const bottom = new THREE.Mesh(bottomGeom, frameMaterial);
        bottom.position.y = bottomY;
        bottom.receiveShadow = true;
        bottom.castShadow = true;
        containerGroup.add(bottom);
        
        const glassGeom = new THREE.BoxGeometry(dims.width, height, dims.depth);
        const glass = new THREE.Mesh(glassGeom, this.glassMaterial);
        glass.position.y = bottomY + height / 2;
        containerGroup.add(glass);
        
        const edgeGeom1 = new THREE.BoxGeometry(dims.width + wallThickness * 2, wallThickness * 1.5, wallThickness * 1.5);
        const edgeGeom2 = new THREE.BoxGeometry(wallThickness * 1.5, wallThickness * 1.5, dims.depth + wallThickness * 2);
        
        const topY = bottomY + height;
        
        const edgeFront = new THREE.Mesh(edgeGeom1, frameMaterial);
        edgeFront.position.set(0, topY, -halfD - wallThickness * 0.25);
        edgeFront.castShadow = true;
        containerGroup.add(edgeFront);
        
        const edgeBack = new THREE.Mesh(edgeGeom1, frameMaterial);
        edgeBack.position.set(0, topY, halfD + wallThickness * 0.25);
        edgeBack.castShadow = true;
        containerGroup.add(edgeBack);
        
        const edgeLeft = new THREE.Mesh(edgeGeom2, frameMaterial);
        edgeLeft.position.set(-halfW - wallThickness * 0.25, topY, 0);
        edgeLeft.castShadow = true;
        containerGroup.add(edgeLeft);
        
        const edgeRight = new THREE.Mesh(edgeGeom2, frameMaterial);
        edgeRight.position.set(halfW + wallThickness * 0.25, topY, 0);
        edgeRight.castShadow = true;
        containerGroup.add(edgeRight);
        
        this.container = containerGroup;
        this.scene.add(containerGroup);
    }

    _createWater() {
        const dims = this.physicsEngine.getContainerDimensions();
        const waterLevel = this.physicsEngine.getWaterLevel();
        
        const waterGeometry = new THREE.PlaneGeometry(dims.width - 0.5, dims.depth - 0.5, 64, 64);
        waterGeometry.rotateX(-Math.PI / 2);
        
        this.waterMaterial = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uWaterLevel: { value: waterLevel },
                uColor: { value: new THREE.Color(0x4da6ff) },
                uDeepColor: { value: new THREE.Color(0x0066aa) },
                uLightColor: { value: new THREE.Color(0xffffff) },
                uLightPosition: { value: new THREE.Vector3(8, 12, 6) },
                uWaveAmplitude: { value: 0.1 },
                uWaveSpeed: { value: 2 }
            },
            vertexShader: `
                uniform float uTime;
                uniform float uWaveAmplitude;
                uniform float uWaveSpeed;
                
                varying vec3 vNormal;
                varying vec3 vPosition;
                varying vec2 vUv;
                
                void main() {
                    vUv = uv;
                    vec3 pos = position;
                    
                    float wave1 = sin(pos.x * 0.8 + uTime * uWaveSpeed) * uWaveAmplitude;
                    float wave2 = sin(pos.z * 0.6 + uTime * uWaveSpeed * 0.7) * uWaveAmplitude * 0.7;
                    float wave3 = sin((pos.x + pos.z) * 0.5 + uTime * uWaveSpeed * 1.2) * uWaveAmplitude * 0.5;
                    pos.y += wave1 + wave2 + wave3;
                    
                    float dx = cos(pos.x * 0.8 + uTime * uWaveSpeed) * uWaveAmplitude * 0.8;
                    float dz = cos(pos.z * 0.6 + uTime * uWaveSpeed * 0.7) * uWaveAmplitude * 0.6 * 0.7;
                    vNormal = normalize(vec3(-dx, 1.0, -dz));
                    
                    vPosition = pos;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
                }
            `,
            fragmentShader: `
                uniform vec3 uColor;
                uniform vec3 uDeepColor;
                uniform vec3 uLightColor;
                uniform vec3 uLightPosition;
                uniform float uTime;
                
                varying vec3 vNormal;
                varying vec3 vPosition;
                varying vec2 vUv;
                
                void main() {
                    vec3 normal = normalize(vNormal);
                    vec3 lightDir = normalize(uLightPosition - vPosition);
                    
                    float diff = max(dot(normal, lightDir), 0.0);
                    
                    vec3 viewDir = normalize(cameraPosition - vPosition);
                    vec3 reflectDir = reflect(-lightDir, normal);
                    float spec = pow(max(dot(viewDir, reflectDir), 0.0), 64.0) * 0.8;
                    
                    float depthFactor = smoothstep(0.0, 2.0, vPosition.y + 4.0);
                    vec3 baseColor = mix(uDeepColor, uColor, depthFactor);
                    
                    vec3 finalColor = baseColor * 0.5 + baseColor * diff * 0.5 + uLightColor * spec;
                    
                    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);
                    finalColor = mix(finalColor, uLightColor, fresnel * 0.3);
                    
                    gl_FragColor = vec4(finalColor, 0.85);
                }
            `,
            transparent: true,
            side: THREE.DoubleSide
        });
        
        this.water = new THREE.Mesh(waterGeometry, this.waterMaterial);
        this.water.position.y = waterLevel;
        this.water.receiveShadow = true;
        
        this.scene.add(this.water);
        
        const volumeGeom = new THREE.BoxGeometry(dims.width - 0.5, 3, dims.depth - 0.5);
        const volumeMat = new THREE.MeshPhysicalMaterial({
            color: 0x4da6ff,
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide,
            transmission: 0.8,
            roughness: 0.1
        });
        const waterVolume = new THREE.Mesh(volumeGeom, volumeMat);
        waterVolume.position.y = waterLevel - 1.5;
        this.scene.add(waterVolume);
        this.waterVolume = waterVolume;
    }

    _createGround() {
        const groundGeometry = new THREE.PlaneGeometry(50, 50);
        const groundMaterial = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            roughness: 0.9,
            metalness: 0.1
        });
        const ground = new THREE.Mesh(groundGeometry, groundMaterial);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -5;
        ground.receiveShadow = true;
        this.scene.add(ground);
        
        const gridHelper = new THREE.GridHelper(50, 50, 0x334155, 0x1e293b);
        gridHelper.position.y = -4.99;
        this.scene.add(gridHelper);
    }

    _createCloth() {
        const cols = this.physicsEngine.cols || 20;
        const rows = this.physicsEngine.rows || 20;
        
        this._buildClothGeometry(cols, rows);
    }
    
    _buildClothGeometry(cols, rows) {
        if (this.clothMesh) {
            this.scene.remove(this.clothMesh);
            this.clothGeometry.dispose();
            this.clothMaterial.dispose();
        }
        if (this.wireframeMesh) {
            this.scene.remove(this.wireframeMesh);
            this.wireframeMaterial.dispose();
        }
        
        this.clothGeometry = new THREE.PlaneGeometry(
            this.physicsEngine.clothWidth,
            this.physicsEngine.clothHeight,
            cols - 1,
            rows - 1
        );
        
        const vertexCount = this.clothGeometry.attributes.position.count;
        const wetnessArray = new Float32Array(vertexCount);
        this.clothGeometry.setAttribute('wetness', new THREE.BufferAttribute(wetnessArray, 1));
        
        this.clothMaterial = new THREE.ShaderMaterial({
            uniforms: {
                uDryColor: { value: new THREE.Color(0xf59e0b) },
                uWetColor: { value: new THREE.Color(0x7c2d12) },
                uWaterGloss: { value: new THREE.Color(0x60a5fa) },
                uLightDirection: { value: new THREE.Vector3(0.5, 1.0, 0.4).normalize() },
                uCameraPosition: { value: new THREE.Vector3() },
                uTime: { value: 0 },
                uRoughnessDry: { value: 0.85 },
                uRoughnessWet: { value: 0.25 },
                uSpecularWet: { value: 0.8 }
            },
            vertexShader: `
                attribute float wetness;
                
                varying vec3 vNormal;
                varying vec3 vWorldPos;
                varying vec2 vUv;
                varying float vWetness;
                
                void main() {
                    vUv = uv;
                    vWetness = wetness;
                    
                    vec3 pos = position;
                    
                    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
                    vWorldPos = worldPos.xyz;
                    
                    vNormal = normalize(normalMatrix * normal);
                    
                    gl_Position = projectionMatrix * viewMatrix * worldPos;
                }
            `,
            fragmentShader: `
                uniform vec3 uDryColor;
                uniform vec3 uWetColor;
                uniform vec3 uWaterGloss;
                uniform vec3 uLightDirection;
                uniform vec3 uCameraPosition;
                uniform float uTime;
                uniform float uRoughnessDry;
                uniform float uRoughnessWet;
                uniform float uSpecularWet;
                
                varying vec3 vNormal;
                varying vec3 vWorldPos;
                varying vec2 vUv;
                varying float vWetness;
                
                float hash(vec2 p) {
                    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
                }
                
                float noise(vec2 p) {
                    vec2 i = floor(p);
                    vec2 f = fract(p);
                    f = f * f * (3.0 - 2.0 * f);
                    
                    float a = hash(i);
                    float b = hash(i + vec2(1.0, 0.0));
                    float c = hash(i + vec2(0.0, 1.0));
                    float d = hash(i + vec2(1.0, 1.0));
                    
                    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
                }
                
                float fbm(vec2 p) {
                    float v = 0.0;
                    float a = 0.5;
                    for (int i = 0; i < 4; i++) {
                        v += a * noise(p);
                        p *= 2.0;
                        a *= 0.5;
                    }
                    return v;
                }
                
                void main() {
                    vec3 normal = normalize(vNormal);
                    
                    float weave1 = fbm(vUv * 40.0) * 0.5 + 0.5;
                    float weave2 = fbm(vUv * 80.0 + 10.0) * 0.5 + 0.5;
                    float weavePattern = mix(weave1, weave2, 0.5);
                    
                    float edgeFactor = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x)
                                     * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
                    float wetnessWithEdge = clamp(vWetness * (0.7 + edgeFactor * 0.6), 0.0, 1.0);
                    
                    float wetGradient = wetnessWithEdge;
                    wetGradient += fbm(vUv * 15.0 + uTime * 0.05) * 0.15;
                    wetGradient = clamp(wetGradient, 0.0, 1.0);
                    
                    vec3 dryFinal = uDryColor * (0.7 + weavePattern * 0.6);
                    vec3 wetFinal = uWetColor * (0.8 + weavePattern * 0.4);
                    vec3 baseColor = mix(dryFinal, wetFinal, wetGradient);
                    
                    float roughness = mix(uRoughnessDry, uRoughnessWet, wetGradient);
                    
                    vec3 lightDir = normalize(uLightDirection);
                    float diff = max(dot(normal, lightDir), 0.0);
                    vec3 diffuse = baseColor * (0.4 + diff * 0.6);
                    
                    vec3 viewDir = normalize(uCameraPosition - vWorldPos);
                    vec3 halfDir = normalize(lightDir + viewDir);
                    float spec = pow(max(dot(normal, halfDir), 0.0), mix(8.0, 64.0, wetGradient));
                    float specStrength = mix(0.1, uSpecularWet, wetGradient);
                    vec3 specular = uWaterGloss * spec * specStrength;
                    
                    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);
                    vec3 fresnelColor = mix(uWaterGloss * 0.3, uWaterGloss * 0.8, wetGradient) * fresnel;
                    
                    vec3 finalColor = diffuse + specular + fresnelColor;
                    
                    float dripOffset = fbm(vec2(vUv.x * 20.0, vUv.y * 50.0 + uTime * 0.3)) * 0.1;
                    float dripArea = smoothstep(0.5 - dripOffset, 0.7 - dripOffset, wetGradient) 
                                   * smoothstep(0.2, 0.0, abs(vUv.x - 0.5));
                    finalColor += uWaterGloss * dripArea * 0.15 * wetGradient;
                    
                    float alpha = 1.0;
                    if (wetGradient > 0.8) {
                        alpha = 0.85 + wetGradient * 0.15;
                    }
                    
                    gl_FragColor = vec4(finalColor, alpha);
                }
            `,
            side: THREE.DoubleSide,
            transparent: true
        });
        
        this.clothMesh = new THREE.Mesh(this.clothGeometry, this.clothMaterial);
        this.clothMesh.castShadow = true;
        this.clothMesh.receiveShadow = true;
        
        this.scene.add(this.clothMesh);
        
        this.wireframeMaterial = new THREE.MeshBasicMaterial({
            color: 0xfbbf24,
            wireframe: true,
            transparent: true,
            opacity: 0.15
        });
        this.wireframeMesh = new THREE.Mesh(this.clothGeometry, this.wireframeMaterial);
        this.scene.add(this.wireframeMesh);
    }
    
    updateClothWetness(physicsBodies) {
        if (!this.clothGeometry || !this.clothMaterial) return;
        
        const wetnessAttr = this.clothGeometry.attributes.wetness;
        const cols = this.physicsEngine.cols;
        const rows = this.physicsEngine.rows;
        
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const physicsIndex = row * cols + col;
                const geomIndex = (rows - 1 - row) * cols + col;
                
                if (physicsIndex < physicsBodies.length) {
                    const body = physicsBodies[physicsIndex];
                    wetnessAttr.setX(geomIndex, body.userData.waterAbsorbed || 0);
                }
            }
        }
        
        wetnessAttr.needsUpdate = true;
    }

    updateClothGeometry(physicsBodies) {
        if (!this.clothGeometry || !physicsBodies || physicsBodies.length === 0) return;
        
        const positions = this.clothGeometry.attributes.position;
        const cols = this.physicsEngine.cols;
        const rows = this.physicsEngine.rows;
        
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const physicsIndex = row * cols + col;
                const geomIndex = (rows - 1 - row) * cols + col;
                
                if (physicsIndex < physicsBodies.length) {
                    const body = physicsBodies[physicsIndex];
                    positions.setXYZ(
                        geomIndex,
                        body.position.x,
                        body.position.y,
                        body.position.z
                    );
                }
            }
        }
        
        positions.needsUpdate = true;
        this.clothGeometry.computeVertexNormals();
    }

    updateWater(deltaTime) {
        this.waterTime += deltaTime;
        
        if (this.waterMaterial) {
            this.waterMaterial.uniforms.uTime.value = this.waterTime;
        }
        
        if (this.waterPointLight) {
            const waterLevel = this.physicsEngine.getWaterLevel();
            this.waterPointLight.position.y = waterLevel - 0.5;
            this.waterPointLight.intensity = 1 + Math.sin(this.waterTime * 2) * 0.2;
        }
        
        if (this.waterVolume) {
            this.waterVolume.scale.y = this.physicsEngine.currentWaterRatio;
            this.waterVolume.position.y = this.physicsEngine.getCurrentWaterVolumeY();
        }
        
        if (this.water) {
            this.water.position.y = this.physicsEngine.getWaterLevel();
        }
    }
    
    updateClothShader(physicsBodies, deltaTime) {
        if (this.clothMaterial && this.clothMaterial.uniforms) {
            this.clothMaterial.uniforms.uTime.value += deltaTime;
            this.clothMaterial.uniforms.uCameraPosition.value.copy(this.camera.position);
            
            this.updateClothWetness(physicsBodies);
        }
    }

    render(physicsBodies) {
        const deltaTime = Math.min(this.clock.getDelta(), 0.1);
        
        this.controls.update();
        this.updateWater(deltaTime);
        this.updateClothShader(physicsBodies, deltaTime);
        
        this.renderer.render(this.scene, this.camera);
        
        return deltaTime;
    }

    _onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    getIntersectedClothParticle(clientX, clientY) {
        this.mouse.x = (clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(clientY / window.innerHeight) * 2 + 1;
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        
        const intersects = this.raycaster.intersectObject(this.clothMesh);
        
        if (intersects.length > 0) {
            const point = intersects[0].point;
            const nearestIndex = this._findNearestParticle(point);
            return {
                index: nearestIndex,
                point: point
            };
        }
        
        return null;
    }

    _findNearestParticle(point) {
        let nearestIndex = -1;
        let nearestDist = Infinity;
        
        const physicsBodies = this.physicsEngine.clothBodies;
        
        for (let i = 0; i < physicsBodies.length; i++) {
            const body = physicsBodies[i];
            const dist = Math.sqrt(
                Math.pow(body.position.x - point.x, 2) +
                Math.pow(body.position.y - point.y, 2) +
                Math.pow(body.position.z - point.z, 2)
            );
            
            if (dist < nearestDist) {
                nearestDist = dist;
                nearestIndex = i;
            }
        }
        
        return nearestIndex;
    }

    getPlaneIntersection(clientX, clientY, yPlane) {
        this.mouse.x = (clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(clientY / window.innerHeight) * 2 + 1;
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        
        const ray = this.raycaster.ray;
        const direction = ray.direction.clone();
        
        if (direction.y === 0) return null;
        
        const t = (yPlane - ray.origin.y) / direction.y;
        
        if (t < 0) return null;
        
        const intersection = new THREE.Vector3();
        intersection.copy(ray.origin);
        intersection.add(direction.multiplyScalar(t));
        
        return intersection;
    }

    resetCloth() {
        const physicsBodies = this.physicsEngine.createCloth(0, 6, 0);
        this._buildClothGeometry(this.physicsEngine.cols, this.physicsEngine.rows);
        this.updateClothGeometry(physicsBodies);
        this.updateClothColor(0);
    }
    
    rebuildClothGeometry() {
        this._buildClothGeometry(this.physicsEngine.cols, this.physicsEngine.rows);
    }

    showWireframe(show) {
        if (this.wireframeMesh) {
            this.wireframeMesh.visible = show;
        }
    }
}
