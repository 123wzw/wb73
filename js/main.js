import { PhysicsEngine } from './physics/PhysicsEngine.js';
import { SceneRenderer } from './render/SceneRenderer.js';
import { Controller } from './ui/Controller.js';

class App {
    constructor() {
        this.physics = null;
        this.renderer = null;
        this.controller = null;
        this.animationId = null;
    }

    async init() {
        const canvas = document.getElementById('scene-canvas');
        
        this.physics = new PhysicsEngine();
        this.physics.init();
        
        this.physics.createCloth(0, 6, 0);
        
        this.renderer = new SceneRenderer(canvas);
        this.renderer.init(this.physics);
        
        this.renderer.rebuildClothGeometry();
        
        this.controller = new Controller(this.physics, this.renderer);
        
        this._startAnimation();
        
        console.log('3D 布料入水物理模拟已启动');
    }

    _startAnimation() {
        const animate = () => {
            this.animationId = requestAnimationFrame(animate);
            
            const deltaTime = this.renderer.render(this.physics.clothBodies);
            
            this.physics.update(deltaTime);
            
            this.renderer.updateClothGeometry(this.physics.clothBodies);
            
            this.controller.updateUI();
        };
        
        animate();
    }

    destroy() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }
}

const app = new App();

window.addEventListener('DOMContentLoaded', () => {
    app.init().catch(error => {
        console.error('应用初始化失败:', error);
        alert('应用初始化失败，请检查控制台获取详细信息。');
    });
});

window.addEventListener('beforeunload', () => {
    app.destroy();
});
