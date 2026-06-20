import * as CANNON from 'cannon-es';

export class Controller {
    constructor(physicsEngine, sceneRenderer) {
        this.physics = physicsEngine;
        this.renderer = sceneRenderer;
        this.canvas = sceneRenderer.renderer.domElement;
        
        this.isDragging = false;
        this.dragParticleIndex = -1;
        this.dragPlaneY = 0;
        this.smoothedTarget = new CANNON.Vec3();
        this.targetLerpFactor = 0.25;
        
        this._bindEvents();
        this._setupUI();
    }

    _bindEvents() {
        this.canvas.addEventListener('mousedown', (e) => this._onMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this._onMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this._onMouseUp(e));
        this.canvas.addEventListener('mouseleave', (e) => this._onMouseUp(e));
        
        this.canvas.addEventListener('touchstart', (e) => this._onTouchStart(e), { passive: false });
        this.canvas.addEventListener('touchmove', (e) => this._onTouchMove(e), { passive: false });
        this.canvas.addEventListener('touchend', (e) => this._onTouchEnd(e));
    }

    _setupUI() {
        const massSlider = document.getElementById('mass-slider');
        const massValue = document.getElementById('mass-value');
        
        massSlider.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            massValue.textContent = value.toFixed(1);
            this.physics.setInitialMass(value);
        });
        
        const absorbSlider = document.getElementById('absorb-slider');
        const absorbValue = document.getElementById('absorb-value');
        
        absorbSlider.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            absorbValue.textContent = value.toFixed(1);
            this.physics.setAbsorbCoefficient(value);
        });
        
        const densitySlider = document.getElementById('density-slider');
        const densityValue = document.getElementById('density-value');
        
        densitySlider.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            densityValue.textContent = value.toFixed(1);
            this.physics.setWaterDensity(value);
        });
        
        const resetBtn = document.getElementById('reset-btn');
        resetBtn.addEventListener('click', () => {
            this._resetCloth();
        });
        
        const dropBtn = document.getElementById('drop-btn');
        dropBtn.addEventListener('click', () => {
            this._dropCloth();
        });
        
        const drainBtn = document.getElementById('drain-btn');
        drainBtn.addEventListener('click', () => {
            this._toggleDrain();
        });
    }
    
    _toggleDrain() {
        this.physics.toggleDrain();
        
        const drainBtn = document.getElementById('drain-btn');
        const waterRatio = this.physics.getWaterRatio();
        
        if (waterRatio > 0.5) {
            drainBtn.textContent = '一键排水';
            drainBtn.classList.remove('filling');
        } else {
            drainBtn.textContent = '一键蓄水';
            drainBtn.classList.add('filling');
        }
    }

    _onMouseDown(event) {
        if (event.button !== 0) return;
        
        const intersection = this.renderer.getIntersectedClothParticle(
            event.clientX,
            event.clientY
        );
        
        if (intersection) {
            this.isDragging = true;
            this.dragParticleIndex = intersection.index;
            this.dragPlaneY = intersection.point.y;
            
            this.renderer.controls.enabled = false;
            
            this.canvas.style.cursor = 'grabbing';
            
            this.smoothedTarget.set(
                intersection.point.x,
                intersection.point.y,
                intersection.point.z
            );
            this.physics.startDrag(this.dragParticleIndex, this.smoothedTarget);
        }
    }

    _onMouseMove(event) {
        if (!this.isDragging || this.dragParticleIndex < 0) {
            const intersection = this.renderer.getIntersectedClothParticle(
                event.clientX,
                event.clientY
            );
            this.canvas.style.cursor = intersection ? 'grab' : 'default';
            return;
        }
        
        const intersection = this.renderer.getPlaneIntersection(
            event.clientX,
            event.clientY,
            this.dragPlaneY
        );
        
        if (intersection) {
            const t = this.targetLerpFactor;
            this.smoothedTarget.x += (intersection.x - this.smoothedTarget.x) * t;
            this.smoothedTarget.y += (intersection.y - this.smoothedTarget.y) * t;
            this.smoothedTarget.z += (intersection.z - this.smoothedTarget.z) * t;
            
            this.physics.updateDrag(this.smoothedTarget);
        }
    }

    _onMouseUp(event) {
        if (this.isDragging) {
            this.isDragging = false;
            this.dragParticleIndex = -1;
            
            this.physics.endDrag();
            
            this.renderer.controls.enabled = true;
            
            this.canvas.style.cursor = 'default';
        }
    }

    _onTouchStart(event) {
        event.preventDefault();
        
        if (event.touches.length === 1) {
            const touch = event.touches[0];
            const intersection = this.renderer.getIntersectedClothParticle(
                touch.clientX,
                touch.clientY
            );
            
            if (intersection) {
                this.isDragging = true;
                this.dragParticleIndex = intersection.index;
                this.dragPlaneY = intersection.point.y;
                
                this.renderer.controls.enabled = false;
                
                this.smoothedTarget.set(
                    intersection.point.x,
                    intersection.point.y,
                    intersection.point.z
                );
                this.physics.startDrag(this.dragParticleIndex, this.smoothedTarget);
            }
        }
    }

    _onTouchMove(event) {
        event.preventDefault();
        
        if (!this.isDragging || this.dragParticleIndex < 0) return;
        
        if (event.touches.length === 1) {
            const touch = event.touches[0];
            const intersection = this.renderer.getPlaneIntersection(
                touch.clientX,
                touch.clientY,
                this.dragPlaneY
            );
            
            if (intersection) {
                const t = this.targetLerpFactor;
                this.smoothedTarget.x += (intersection.x - this.smoothedTarget.x) * t;
                this.smoothedTarget.y += (intersection.y - this.smoothedTarget.y) * t;
                this.smoothedTarget.z += (intersection.z - this.smoothedTarget.z) * t;
                
                this.physics.updateDrag(this.smoothedTarget);
            }
        }
    }

    _onTouchEnd(event) {
        if (this.isDragging) {
            this.isDragging = false;
            this.dragParticleIndex = -1;
            
            this.physics.endDrag();
            
            this.renderer.controls.enabled = true;
        }
    }

    _resetCloth() {
        this.renderer.resetCloth();
        this.updateUI();
    }

    _dropCloth() {
        this.physics.clothBodies.forEach(body => {
            body.velocity.set(0, -2, 0);
        });
    }

    updateUI() {
        const totalMass = this.physics.getTotalMass();
        const waterAbsorbed = this.physics.getWaterAbsorbedPercentage();
        const status = this.physics.getClothStatus();
        const waterRatio = this.physics.getWaterRatio();
        
        const currentMassEl = document.getElementById('current-mass');
        if (currentMassEl) {
            currentMassEl.textContent = totalMass.toFixed(2);
        }
        
        const waterAbsorbedEl = document.getElementById('water-absorbed');
        if (waterAbsorbedEl) {
            waterAbsorbedEl.textContent = waterAbsorbed.toFixed(1);
        }
        
        const statusEl = document.getElementById('cloth-status');
        if (statusEl) {
            statusEl.textContent = status;
            
            let color = '#fbbf24';
            if (status === '空中') color = '#fbbf24';
            else if (status === '接触水面') color = '#60a5fa';
            else if (status === '水中漂浮') color = '#34d399';
            else if (status === '沉入水中') color = '#f87171';
            
            statusEl.style.color = color;
        }
        
        const waterLevelEl = document.getElementById('water-level');
        if (waterLevelEl) {
            waterLevelEl.textContent = (waterRatio * 100).toFixed(0);
        }
        
        const drainBtn = document.getElementById('drain-btn');
        if (drainBtn) {
            if (waterRatio < 0.05) {
                drainBtn.textContent = '一键蓄水';
                drainBtn.classList.add('filling');
            } else if (waterRatio > 0.95) {
                drainBtn.textContent = '一键排水';
                drainBtn.classList.remove('filling');
            }
        }
    }

    animate() {
        this.updateUI();
    }
}
