class Soul extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y, texture) {
        super(scene, x, y, 'pickup_soul');
        
        this.scene = scene;
        // 初始值 (以后不同颜色的魂可以有不同经验值)
        this.value = 1; 
        
        // 状态
        this.isCollected = false;
        this.magnetMode = false; // 是否被磁铁吸住了

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.setScale(0.8);
    }

    spawn(x, y, value) {
        this.body.reset(x, y);
        this.setActive(true);
        this.setVisible(true);
        
        this.value = value || 1;
        this.isCollected = false;
        this.magnetMode = false;
        
        // 给它一个轻微的随机弹跳效果，感觉像真的掉落物
        this.setVelocity(Phaser.Math.Between(-50, 50), Phaser.Math.Between(-50, 50));
        this.setDrag(100); // 慢慢停下来
    }

    collect() {
        if (this.isCollected) return;
        this.isCollected = true;

        // 简单的消失动画
        this.scene.tweens.add({
            targets: this,
            scale: 1.5,
            alpha: 0,
            duration: 100,
            onComplete: () => {
                this.disableBody(true, true); // 归还对象池
                this.alpha = 1;
                this.setScale(0.8);
            }
        });
    }

    update() {
        if (!this.active || this.isCollected) return;

        // 【磁铁逻辑】
        // 计算与玩家的距离
        const player = this.scene.player;
        const distance = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
        
        // 1. 吸附范围 (例如 150 像素内自动吸附)
        if (distance < 150) {
            this.magnetMode = true;
        }

        // 2. 如果触发了磁铁，就飞向玩家
        if (this.magnetMode) {
            // 距离越近飞得越快 (插值移动)
            this.scene.physics.moveToObject(this, player, 400); // 400 是飞行速度
            
            // 如果非常近了，就视为拾取
            if (distance < 30) {
                // 这里调用场景的加分逻辑，稍后在 GameScene 实现
                this.scene.gainSoul(this.value); 
                this.collect();
            }
        }
    }
}