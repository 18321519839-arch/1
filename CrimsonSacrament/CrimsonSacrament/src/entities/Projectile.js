class Projectile extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y, texture) {
        super(scene, x, y, 'bullet_dark');
        
        scene.add.existing(this);
        scene.physics.add.existing(this);
        
        this.speed = 300;
        this.damage = 10;
        this.lifespan = 2000;
        this.isReflected = false;
    }

    fire(x, y, targetX, targetY) {
        this.body.reset(x, y);
        this.setActive(true);
        this.setVisible(true);
        this.enableBody();

        this.isReflected = false;
        this.setTint(0xffffff); 
        this.setScale(1);

        const angle = Phaser.Math.Angle.Between(x, y, targetX, targetY);
        this.setRotation(angle);
        this.scene.physics.velocityFromRotation(angle, this.speed, this.body.velocity);
        
        this.lifeTimer = 0;
    }

    // 【核心修复】更稳健的反弹逻辑
    reflect(player) {
        if (this.isReflected) return; 
        
        this.isReflected = true;
        this.lifeTimer = 0; 
        
        // 变身特效
        this.setTint(0xffff00); 
        this.setScale(1.5);     
        
        // 获取鼠标位置 (确保 scene 存在)
        if (this.scene && this.scene.input) {
            const mouse = this.scene.input.activePointer;
            // 计算从玩家到鼠标的角度
            const angle = Phaser.Math.Angle.Between(player.x, player.y, mouse.worldX, mouse.worldY);
            
            this.setRotation(angle);
            // 极速反弹
            this.scene.physics.velocityFromRotation(angle, 800, this.body.velocity);
        }
    }

    update(time, delta) {
        if (!this.active) return;

        this.lifeTimer += delta;
        if (this.lifeTimer > this.lifespan) {
            this.despawn();
        }
    }

    despawn() {
        this.setActive(false);
        this.setVisible(false);
        this.disableBody(true, true);
    }
}