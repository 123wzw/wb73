import * as CANNON from 'cannon-es';

export class PhysicsEngine {
    constructor() {
        this.world = null;
        this.clothBodies = [];
        this.clothConstraints = [];
        this.waterBody = null;
        this.groundBody = null;
        this.containerBodies = [];
        this.waterLevel = 0;
        this.initialWaterLevel = 0;
        this.containerBottomY = -4;
        this.currentWaterRatio = 1.0;
        this.targetWaterRatio = 1.0;
        this.isDraining = false;
        this.waterDensity = 1.0;
        this.absorbCoefficient = 0.8;
        this.initialMass = 1.0;
        this.clothWidth = 10;
        this.clothHeight = 10;
        this.segmentSize = 0.5;
        this.cols = 0;
        this.rows = 0;
        this.isDragging = false;
        this.dragForce = null;
        this.dragBody = null;
        this.time = 0;
        this.waterWaveAmplitude = 0.1;
        this.waterWaveSpeed = 2;
        this.onWaterContact = null;
        this.totalWaterAbsorbed = 0;
    }

    init() {
        this.world = new CANNON.World({
            gravity: new CANNON.Vec3(0, -9.82, 0)
        });
        this.world.broadphase = new CANNON.SAPBroadphase(this.world);
        this.world.allowSleep = false;
        
        this.world.defaultContactMaterial.friction = 0.3;
        this.world.defaultContactMaterial.restitution = 0.2;
        
        this._createGround();
        this._createContainer();
        this._createWater();
        
        return this;
    }

    _createGround() {
        const groundShape = new CANNON.Plane();
        this.groundBody = new CANNON.Body({
            mass: 0,
            shape: groundShape,
            position: new CANNON.Vec3(0, -5, 0)
        });
        this.groundBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
        this.groundBody.collisionFilterGroup = 1;
        this.groundBody.collisionFilterMask = 2;
        this.world.addBody(this.groundBody);
    }

    _createContainer() {
        const containerWidth = 8;
        const containerDepth = 8;
        const containerHeight = 6;
        const wallThickness = 0.2;
        const bottomY = -4;
        
        const bottomShape = new CANNON.Box(new CANNON.Vec3(containerWidth / 2, wallThickness / 2, containerDepth / 2));
        const bottomBody = new CANNON.Body({
            mass: 0,
            shape: bottomShape,
            position: new CANNON.Vec3(0, bottomY, 0)
        });
        bottomBody.collisionFilterGroup = 1;
        bottomBody.collisionFilterMask = 2;
        this.world.addBody(bottomBody);
        this.containerBodies.push(bottomBody);
        
        const wallShape = new CANNON.Box(new CANNON.Vec3(wallThickness / 2, containerHeight / 2, containerDepth / 2));
        
        const leftWall = new CANNON.Body({
            mass: 0,
            shape: wallShape,
            position: new CANNON.Vec3(-containerWidth / 2, bottomY + containerHeight / 2, 0)
        });
        leftWall.collisionFilterGroup = 1;
        leftWall.collisionFilterMask = 2;
        this.world.addBody(leftWall);
        this.containerBodies.push(leftWall);
        
        const rightWall = new CANNON.Body({
            mass: 0,
            shape: wallShape,
            position: new CANNON.Vec3(containerWidth / 2, bottomY + containerHeight / 2, 0)
        });
        rightWall.collisionFilterGroup = 1;
        rightWall.collisionFilterMask = 2;
        this.world.addBody(rightWall);
        this.containerBodies.push(rightWall);
        
        const frontWallShape = new CANNON.Box(new CANNON.Vec3(containerWidth / 2, containerHeight / 2, wallThickness / 2));
        
        const frontWall = new CANNON.Body({
            mass: 0,
            shape: frontWallShape,
            position: new CANNON.Vec3(0, bottomY + containerHeight / 2, -containerDepth / 2)
        });
        frontWall.collisionFilterGroup = 1;
        frontWall.collisionFilterMask = 2;
        this.world.addBody(frontWall);
        this.containerBodies.push(frontWall);
        
        const backWall = new CANNON.Body({
            mass: 0,
            shape: frontWallShape,
            position: new CANNON.Vec3(0, bottomY + containerHeight / 2, containerDepth / 2)
        });
        backWall.collisionFilterGroup = 1;
        backWall.collisionFilterMask = 2;
        this.world.addBody(backWall);
        this.containerBodies.push(backWall);
        
        this.containerBottomY = bottomY;
        this.initialWaterLevel = bottomY + containerHeight * 0.7;
        this.waterLevel = this.initialWaterLevel;
    }

    _createWater() {
        const waterShape = new CANNON.Box(new CANNON.Vec3(3.8, 0.1, 3.8));
        this.waterBody = new CANNON.Body({
            mass: 0,
            shape: waterShape,
            position: new CANNON.Vec3(0, this.waterLevel, 0),
            isTrigger: true,
            collisionResponse: false
        });
        this.waterBody.collisionFilterGroup = 4;
        this.waterBody.collisionFilterMask = 2;
        this.world.addBody(this.waterBody);
    }
    
    drainWater() {
        this.isDraining = true;
        this.targetWaterRatio = 0;
    }
    
    fillWater() {
        this.isDraining = false;
        this.targetWaterRatio = 1;
    }
    
    toggleDrain() {
        if (this.targetWaterRatio > 0.5) {
            this.drainWater();
        } else {
            this.fillWater();
        }
    }
    
    _updateWaterLevel(deltaTime) {
        const drainSpeed = 0.6;
        
        if (Math.abs(this.currentWaterRatio - this.targetWaterRatio) > 0.001) {
            const direction = this.targetWaterRatio > this.currentWaterRatio ? 1 : -1;
            this.currentWaterRatio += direction * drainSpeed * deltaTime;
            this.currentWaterRatio = Math.max(0, Math.min(1, this.currentWaterRatio));
        }
        
        const minWaterLevel = this.containerBottomY + 0.05;
        this.waterLevel = minWaterLevel + (this.initialWaterLevel - minWaterLevel) * this.currentWaterRatio;
        
        if (this.waterBody) {
            this.waterBody.position.y = this.waterLevel;
        }
        
        const waveScale = this.currentWaterRatio;
        this.waterWaveAmplitude = 0.1 * waveScale;
    }
    
    getCurrentWaterVolumeY() {
        const minWaterLevel = this.containerBottomY + 0.05;
        const height = this.initialWaterLevel - minWaterLevel;
        return minWaterLevel + height * this.currentWaterRatio * 0.5;
    }
    
    getWaterRatio() {
        return this.currentWaterRatio;
    }

    createCloth(startX = 0, startY = 6, startZ = 0) {
        this.clothBodies.forEach(body => this.world.removeBody(body));
        this.clothConstraints.forEach(constraint => this.world.removeConstraint(constraint));
        this.clothBodies = [];
        this.clothConstraints = [];
        this.totalWaterAbsorbed = 0;
        
        this.cols = Math.floor(this.clothWidth / this.segmentSize);
        this.rows = Math.floor(this.clothHeight / this.segmentSize);
        
        const totalParticles = this.cols * this.rows;
        const particleMass = this.initialMass / totalParticles;
        
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const x = startX + (col - this.cols / 2) * this.segmentSize;
                const y = startY;
                const z = startZ + (row - this.rows / 2) * this.segmentSize;
                
                const particleShape = new CANNON.Sphere(0.08);
                const particle = new CANNON.Body({
                    mass: particleMass,
                    shape: particleShape,
                    position: new CANNON.Vec3(x, y, z),
                    linearDamping: 0.1,
                    angularDamping: 0.1,
                    linearFactor: new CANNON.Vec3(1, 1, 1),
                    angularFactor: new CANNON.Vec3(0, 0, 0)
                });
                
                particle.collisionFilterGroup = 2;
                particle.collisionFilterMask = 1;
                
                particle.userData = {
                    isClothParticle: true,
                    row: row,
                    col: col,
                    baseMass: particleMass,
                    waterAbsorbed: 0,
                    inWater: false,
                    prevPosition: new CANNON.Vec3(x, y, z)
                };
                
                this.world.addBody(particle);
                this.clothBodies.push(particle);
            }
        }
        
        this._createClothConstraints();
        this._setupCollisionDetection();
        
        return this.clothBodies;
    }

    _createClothConstraints() {
        const structuralStiffness = 1e5;
        const shearStiffness = 1e4;
        const bendStiffness = 1e3;
        
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const index = row * this.cols + col;
                
                if (col < this.cols - 1) {
                    const constraint = new CANNON.DistanceConstraint(
                        this.clothBodies[index],
                        this.clothBodies[index + 1],
                        this.segmentSize,
                        structuralStiffness
                    );
                    constraint.collideConnected = false;
                    this.world.addConstraint(constraint);
                    this.clothConstraints.push(constraint);
                }
                
                if (row < this.rows - 1) {
                    const constraint = new CANNON.DistanceConstraint(
                        this.clothBodies[index],
                        this.clothBodies[index + this.cols],
                        this.segmentSize,
                        structuralStiffness
                    );
                    constraint.collideConnected = false;
                    this.world.addConstraint(constraint);
                    this.clothConstraints.push(constraint);
                }
                
                if (col < this.cols - 1 && row < this.rows - 1) {
                    const diagSize = this.segmentSize * Math.sqrt(2);
                    const constraint = new CANNON.DistanceConstraint(
                        this.clothBodies[index],
                        this.clothBodies[index + this.cols + 1],
                        diagSize,
                        shearStiffness
                    );
                    constraint.collideConnected = false;
                    this.world.addConstraint(constraint);
                    this.clothConstraints.push(constraint);
                    
                    const constraint2 = new CANNON.DistanceConstraint(
                        this.clothBodies[index + 1],
                        this.clothBodies[index + this.cols],
                        diagSize,
                        shearStiffness
                    );
                    constraint2.collideConnected = false;
                    this.world.addConstraint(constraint2);
                    this.clothConstraints.push(constraint2);
                }
                
                if (col < this.cols - 2) {
                    const constraint = new CANNON.DistanceConstraint(
                        this.clothBodies[index],
                        this.clothBodies[index + 2],
                        this.segmentSize * 2,
                        bendStiffness
                    );
                    constraint.collideConnected = false;
                    this.world.addConstraint(constraint);
                    this.clothConstraints.push(constraint);
                }
                
                if (row < this.rows - 2) {
                    const constraint = new CANNON.DistanceConstraint(
                        this.clothBodies[index],
                        this.clothBodies[index + this.cols * 2],
                        this.segmentSize * 2,
                        bendStiffness
                    );
                    constraint.collideConnected = false;
                    this.world.addConstraint(constraint);
                    this.clothConstraints.push(constraint);
                }
            }
        }
    }

    _setupCollisionDetection() {
        this.waterBody.addEventListener('collide', (event) => {
            const otherBody = event.body;
            if (otherBody.userData && otherBody.userData.isClothParticle) {
                otherBody.userData.inWater = true;
            }
        });
    }

    _applyBuoyancy() {
        const gravityMag = Math.abs(this.world.gravity.y);
        
        this.clothBodies.forEach(particle => {
            const pos = particle.position;
            const waveOffset = this._getWaveHeight(pos.x, pos.z);
            const effectiveWaterLevel = this.waterLevel + waveOffset;
            
            if (pos.y < effectiveWaterLevel) {
                const submergedDepth = effectiveWaterLevel - pos.y;
                const particleRadius = 0.15;
                const maxDepth = particleRadius * 2;
                const submergedRatio = Math.min(submergedDepth / maxDepth, 1);
                
                const particleVolume = particleRadius * particleRadius * particleRadius * Math.PI * 4 / 3;
                const displacedWaterMass = this.waterDensity * particleVolume * submergedRatio;
                const buoyancyForce = displacedWaterMass * gravityMag * 3;
                
                particle.applyForce(
                    new CANNON.Vec3(0, buoyancyForce, 0),
                    particle.position
                );
                
                const dragCoefficient = 0.5;
                const velocity = particle.velocity;
                const dragForce = new CANNON.Vec3(
                    -velocity.x * dragCoefficient * submergedRatio,
                    -velocity.y * dragCoefficient * submergedRatio * 0.5,
                    -velocity.z * dragCoefficient * submergedRatio
                );
                particle.applyForce(dragForce, particle.position);
                
                if (particle.userData.waterAbsorbed < 1.0) {
                    const absorbRate = this.absorbCoefficient * 0.008 * submergedRatio;
                    particle.userData.waterAbsorbed = Math.min(
                        particle.userData.waterAbsorbed + absorbRate,
                        1.0
                    );
                    
                    const waterMass = particle.userData.baseMass * particle.userData.waterAbsorbed * 2.5;
                    particle.mass = particle.userData.baseMass + waterMass;
                    particle.updateMassProperties();
                }
                
                particle.userData.inWater = true;
            } else {
                particle.userData.inWater = false;
            }
        });
    }

    _getWaveHeight(x, z) {
        const wave1 = Math.sin(x * 0.8 + this.time * this.waterWaveSpeed) * this.waterWaveAmplitude;
        const wave2 = Math.sin(z * 0.6 + this.time * this.waterWaveSpeed * 0.7) * this.waterWaveAmplitude * 0.7;
        const wave3 = Math.sin((x + z) * 0.5 + this.time * this.waterWaveSpeed * 1.2) * this.waterWaveAmplitude * 0.5;
        return wave1 + wave2 + wave3;
    }

    _applyDragForce() {
        if (this.isDragging && this.dragBody && this.dragForce) {
            const toTarget = new CANNON.Vec3().copy(this.dragForce).vsub(this.dragBody.position);
            const distance = toTarget.length();
            
            if (distance > 0.001) {
                const maxForce = 15;
                const springStrength = Math.min(distance * 8, 12);
                const dampingStrength = 3;
                
                toTarget.normalize();
                toTarget.scale(springStrength, toTarget);
                
                const velocity = new CANNON.Vec3().copy(this.dragBody.velocity);
                velocity.scale(dampingStrength, velocity);
                toTarget.vsub(velocity, toTarget);
                
                const forceMag = toTarget.length();
                if (forceMag > maxForce) {
                    toTarget.scale(maxForce / forceMag, toTarget);
                }
                
                this.dragBody.applyForce(toTarget, this.dragBody.position);
            }
        }
    }
    
    _clampVelocities() {
        const maxVelocity = 6;
        const maxVelocitySq = maxVelocity * maxVelocity;
        const maxFrameDisplacement = 0.5;
        const maxFrameDisplacementSq = maxFrameDisplacement * maxFrameDisplacement;
        
        this.clothBodies.forEach(particle => {
            const vel = particle.velocity;
            const speedSq = vel.x * vel.x + vel.y * vel.y + vel.z * vel.z;
            
            if (speedSq > maxVelocitySq) {
                const scale = maxVelocity / Math.sqrt(speedSq);
                vel.scale(scale, vel);
            }
            
            const prevPos = particle.userData.prevPosition;
            const dx = particle.position.x - prevPos.x;
            const dy = particle.position.y - prevPos.y;
            const dz = particle.position.z - prevPos.z;
            const dispSq = dx * dx + dy * dy + dz * dz;
            
            if (dispSq > maxFrameDisplacementSq) {
                particle.position.copy(prevPos);
                particle.velocity.scale(0.1, particle.velocity);
            }
            
            prevPos.copy(particle.position);
        });
    }

    _relaxConstraints() {
        const maxStretch = this.segmentSize * 1.8;
        const relaxFactor = 0.3;
        
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const i = row * this.cols + col;
                const p1 = this.clothBodies[i];
                
                if (col < this.cols - 1) {
                    const p2 = this.clothBodies[i + 1];
                    this._relaxPair(p1, p2, this.segmentSize, maxStretch, relaxFactor);
                }
                
                if (row < this.rows - 1) {
                    const p2 = this.clothBodies[i + this.cols];
                    this._relaxPair(p1, p2, this.segmentSize, maxStretch, relaxFactor);
                }
            }
        }
    }
    
    _relaxPair(p1, p2, restDist, maxStretch, relaxFactor) {
        const dx = p2.position.x - p1.position.x;
        const dy = p2.position.y - p1.position.y;
        const dz = p2.position.z - p1.position.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        
        if (dist > maxStretch && dist > 0.0001) {
            const diff = (dist - restDist) / dist * relaxFactor;
            
            if (!p1.isDragging && !p2.isDragging) {
                p1.position.x += dx * diff * 0.5;
                p1.position.y += dy * diff * 0.5;
                p1.position.z += dz * diff * 0.5;
                p2.position.x -= dx * diff * 0.5;
                p2.position.y -= dy * diff * 0.5;
                p2.position.z -= dz * diff * 0.5;
            } else if (p1.isDragging) {
                p2.position.x -= dx * diff;
                p2.position.y -= dy * diff;
                p2.position.z -= dz * diff;
            } else {
                p1.position.x += dx * diff;
                p1.position.y += dy * diff;
                p1.position.z += dz * diff;
            }
            
            p1.velocity.scale(0.5, p1.velocity);
            p2.velocity.scale(0.5, p2.velocity);
        }
    }

    update(deltaTime) {
        this.time += deltaTime;
        
        this._updateWaterLevel(deltaTime);
        
        if (this.isDragging && this.dragBody) {
            this.dragBody.isDragging = true;
        }
        
        this._applyBuoyancy();
        this._applyDragForce();
        this._clampVelocities();
        
        const fixedDt = 1 / 120;
        const maxSubSteps = 6;
        this.world.step(fixedDt, deltaTime, maxSubSteps);
        
        this._relaxConstraints();
        this._clampVelocities();
        
        if (this.dragBody) {
            this.dragBody.isDragging = false;
        }
        
        this.totalWaterAbsorbed = this._calculateTotalWaterAbsorbed();
    }

    _calculateTotalWaterAbsorbed() {
        if (this.clothBodies.length === 0) return 0;
        
        let totalAbsorbed = 0;
        this.clothBodies.forEach(particle => {
            totalAbsorbed += particle.userData.waterAbsorbed;
        });
        
        return (totalAbsorbed / this.clothBodies.length) * 100;
    }

    getTotalMass() {
        let totalMass = 0;
        this.clothBodies.forEach(particle => {
            totalMass += particle.mass;
        });
        return totalMass;
    }

    getWaterAbsorbedPercentage() {
        return this.totalWaterAbsorbed;
    }

    startDrag(particleIndex, targetPosition) {
        if (particleIndex >= 0 && particleIndex < this.clothBodies.length) {
            this.isDragging = true;
            this.dragBody = this.clothBodies[particleIndex];
            this.dragForce = new CANNON.Vec3().copy(targetPosition);
        }
    }

    updateDrag(targetPosition) {
        if (this.isDragging && this.dragForce) {
            this.dragForce.copy(targetPosition);
        }
    }

    endDrag() {
        this.isDragging = false;
        this.dragBody = null;
        this.dragForce = null;
    }

    setWaterDensity(density) {
        this.waterDensity = density;
    }

    setAbsorbCoefficient(coeff) {
        this.absorbCoefficient = coeff;
    }

    setInitialMass(mass) {
        this.initialMass = mass;
    }

    getWaterLevel() {
        return this.waterLevel;
    }

    getWaveHeight(x, z) {
        return this._getWaveHeight(x, z);
    }

    getClothCenter() {
        if (this.clothBodies.length === 0) return new CANNON.Vec3(0, 0, 0);
        
        const center = new CANNON.Vec3(0, 0, 0);
        this.clothBodies.forEach(particle => {
            center.vadd(particle.position, center);
        });
        center.scale(1 / this.clothBodies.length, center);
        
        return center;
    }

    getClothStatus() {
        const center = this.getClothCenter();
        const waveOffset = this._getWaveHeight(center.x, center.z);
        const effectiveWaterLevel = this.waterLevel + waveOffset;
        
        if (center.y > effectiveWaterLevel + 1) {
            return '空中';
        } else if (center.y > effectiveWaterLevel - 0.5) {
            return '接触水面';
        } else if (center.y > this.waterLevel - 2) {
            return '水中漂浮';
        } else {
            return '沉入水中';
        }
    }

    getContainerDimensions() {
        return {
            width: 8,
            depth: 8,
            height: 6,
            bottomY: -4
        };
    }
}
